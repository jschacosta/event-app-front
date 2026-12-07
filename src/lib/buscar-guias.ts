// Buscador de Hilos (guías de Bora) con Fuse.js, igual que el de eventos: tolera errores de tipeo
// ("segurida", "ipanma"), no le importan las tildes y lo literal va antes que lo aproximado.
// Busca en el título, el tema, el barrio, los géneros, el resumen y el texto completo de la guía.
// Con varias palabras, la guía tiene que calzar con todas ("metro noche").
import Fuse, { type FuseResultMatch } from 'fuse.js';

import type { GuiaResumen } from '@/lib/guias';

export type Tramo = [number, number]; // desde, hasta (sin incluir), en el texto original
export type ResultadoGuia = {
  guia: GuiaResumen;
  titulo: Tramo[];
  resumen: Tramo[];
  // Trozo del texto completo donde aparece lo buscado, si no se ve ya en el título o el resumen.
  trozo: { texto: string; tramos: Tramo[] } | null;
  // Ninguna guía tenía todas las palabras y esta tiene solo algunas.
  parcial: boolean;
};

const SIN_TILDES = /[̀-ͯ]/g;
const normalizar = (s: string) => s.normalize('NFD').replace(SIN_TILDES, '').toLowerCase();

// Texto normalizado con, para cada letra, su posición en el original (las tildes cambian el largo).
function mapa(original: string) {
  let plano = '';
  const pos: number[] = [];
  for (let i = 0; i < original.length; i++) {
    const n = normalizar(original[i]);
    plano += n;
    for (let k = 0; k < n.length; k++) pos.push(i);
  }
  return { plano, pos };
}

// Dónde aparecen las palabras buscadas, tal cual (sin tildes ni mayúsculas).
function literales(original: string, palabras: string[]): Tramo[] {
  if (!original) return [];
  const { plano, pos } = mapa(original);
  const tramos: Tramo[] = [];
  for (const p of palabras) {
    let i = plano.indexOf(p);
    while (i !== -1) {
      tramos.push([pos[i], pos[i + p.length - 1] + 1]);
      i = plano.indexOf(p, i + p.length);
    }
  }
  return unir(tramos);
}

function unir(tramos: Tramo[]): Tramo[] {
  const orden = [...tramos].sort((a, b) => a[0] - b[0]);
  const fuera: Tramo[] = [];
  for (const t of orden) {
    const ultimo = fuera[fuera.length - 1];
    if (ultimo && t[0] <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], t[1]);
    else fuera.push([t[0], t[1]]);
  }
  return fuera;
}

// Tramos que encontró Fuse en un campo (para lo aproximado), sin los pedacitos de una o dos letras.
function deFuse(matches: readonly FuseResultMatch[] | undefined, campo: string): Tramo[] {
  return unir((matches ?? []).filter((m) => m.key === campo)
    .flatMap((m) => m.indices.filter(([a, b]) => b - a >= 2).map(([a, b]) => [a, b + 1] as Tramo)));
}

// Un pedazo de unas 30 palabras alrededor de lo encontrado, cortado en palabras enteras.
function recortar(texto: string, tramos: Tramo[]): ResultadoGuia['trozo'] {
  const [a] = tramos[0];
  let desde = Math.max(0, a - 70);
  let hasta = Math.min(texto.length, a + 130);
  if (desde > 0) desde = texto.indexOf(' ', desde) + 1 || desde;
  if (hasta < texto.length) hasta = texto.lastIndexOf(' ', hasta) || hasta;
  const prefijo = desde > 0 ? '…' : '';
  const corrimiento = prefijo.length - desde;
  return {
    texto: prefijo + texto.slice(desde, hasta) + (hasta < texto.length ? '…' : ''),
    tramos: tramos.filter(([x, y]) => x >= desde && y <= hasta).map(([x, y]) => [x + corrimiento, y + corrimiento]),
  };
}

type Indexada = GuiaResumen & { _tema: string; _generos: string };
const CAMPOS = ['titulo', '_tema', 'barrio', '_generos', 'resumen', 'texto'] as const;
const PESO_EXACTO = [6, 4, 4, 3, 2, 1];

export function crearBuscadorGuias(guias: GuiaResumen[], nombreTema: (tema: string) => string) {
  const datos: Indexada[] = guias.map((g) => ({ ...g, _tema: nombreTema(g.tema), _generos: (g.generos ?? []).join(' ') }));
  const fuse = new Fuse(datos, {
    keys: [
      { name: 'titulo', weight: 2 },
      { name: '_tema', weight: 1.5 },
      { name: 'barrio', weight: 1.2 },
      { name: '_generos', weight: 1.2 },
      { name: 'resumen', weight: 1 },
      { name: 'texto', weight: 0.6 },
    ],
    threshold: 0.3,
    ignoreLocation: true,
    ignoreDiacritics: true,
    includeMatches: true,
    includeScore: true,
    minMatchCharLength: 3,
  });

  return (consulta: string): ResultadoGuia[] => {
    const palabras = normalizar(consulta).split(/\s+/).filter((p) => p.length >= 2);
    if (!palabras.length) return [];

    // 1) Guías que tienen todas las palabras tal cual, en cualquier campo; primero las que las tienen
    //    en el título, después en el tema, el barrio o los géneros, el resumen y al final en el texto.
    const exactas = datos
      .map((g) => {
        const campos = CAMPOS.map((c) => normalizar(g[c] ?? ''));
        const pesos = palabras.map((p) => Math.max(0, ...campos.map((c, i) => (c.includes(p) ? PESO_EXACTO[i] : 0))));
        return { g, peso: pesos.every((x) => x > 0) ? pesos.reduce((a, b) => a + b, 0) : 0 };
      })
      .filter((x) => x.peso > 0)
      .sort((a, b) => b.peso - a.peso)
      .map((x) => x.g);
    const vistas = new Set(exactas.map((g) => g.id));

    // 2) Aproximadas: cada palabra (de 4 letras o más, para no traer cualquier cosa) por separado,
    //    y quedan las que calzan con todas, ordenadas por la suma de sus puntajes.
    const porPalabra = palabras.map((p) => {
      const m = new Map<string, { score: number; matches: readonly FuseResultMatch[] }>();
      if (p.length < 4) {
        for (const g of datos) if (normalizar(CAMPOS.map((c) => g[c] ?? '').join(' ')).includes(p)) m.set(g.id, { score: 0, matches: [] });
      } else {
        // Fuse a veces calza solo un pedazo ("segu" de "segunda" para "segurida"): se exige que lo
        // encontrado cubra al menos el 60 % de la palabra.
        const minimo = Math.max(3, Math.ceil(p.length * 0.6));
        for (const r of fuse.search(p)) {
          const largo = Math.max(0, ...(r.matches ?? []).flatMap((x) => x.indices.map(([a, b]) => b - a + 1)));
          if (largo >= minimo) m.set(r.item.id, { score: r.score ?? 1, matches: r.matches ?? [] });
        }
      }
      return m;
    });
    const aproximadas = datos
      .filter((g) => !vistas.has(g.id) && porPalabra.every((m) => m.has(g.id)))
      .map((g) => ({ g, score: porPalabra.reduce((s, m) => s + m.get(g.id)!.score, 0) }))
      .sort((a, b) => a.score - b.score)
      .map(({ g }) => g);

    // 3) Si ninguna tiene todas las palabras, las que tienen alguna: primero las que tienen más.
    const parcial = !exactas.length && !aproximadas.length && palabras.length > 1;
    const parciales = parcial
      ? datos
          .map((g) => {
            const con = porPalabra.filter((m) => m.has(g.id));
            return { g, n: con.length, score: con.reduce((s, m) => s + m.get(g.id)!.score, 0) };
          })
          .filter((x) => x.n > 0)
          .sort((a, b) => b.n - a.n || a.score - b.score)
          .map(({ g }) => g)
      : [];

    // Lo que se resalta: en las exactas, solo lo literal; en las aproximadas, lo que encontró Fuse.
    return [...exactas, ...aproximadas, ...parciales].map((g) => {
      const exacta = vistas.has(g.id);
      const matches = exacta ? [] : porPalabra.flatMap((m) => m.get(g.id)?.matches ?? []);
      // En las parciales, las palabras cortas (sin Fuse) se marcan tal cual.
      const cortas = palabras.filter((p, i) => p.length < 4 && porPalabra[i].has(g.id));
      const donde = (campo: 'titulo' | 'resumen' | 'texto', texto: string) =>
        exacta ? literales(texto, palabras) : !matches.length && cortas.length ? literales(texto, cortas) : deFuse(matches, campo);
      const titulo = donde('titulo', g.titulo);
      const resumen = donde('resumen', g.resumen);
      let trozo: ResultadoGuia['trozo'] = null;
      if (!titulo.length && !resumen.length && g.texto) {
        const tramos = donde('texto', g.texto);
        if (tramos.length) trozo = recortar(g.texto, tramos);
      }
      return { guia: g, titulo, resumen, trozo, parcial };
    });
  };
}
