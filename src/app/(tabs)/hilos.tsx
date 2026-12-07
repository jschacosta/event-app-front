// Pestaña Hilos (en la web, en vez de Canales): las guías de Bora de la ciudad, como un foro denso
// ordenado por votos. Arriba el buscador y los temas; cada fila lleva sus votos, el tema, la pregunta
// y el resumen. Al buscar se resalta lo encontrado y, si está dentro de la guía, se muestra ese trozo.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, Fragment, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, StyleSheet, type TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cargando } from '@/components/cargando';
import { BarraBusqueda, Pildora } from '@/components/filtros';
import { nuevoPuntaje, pedirSesion, votarEn, Votos } from '@/components/opiniones';
import { BotonPrincipal, Icono, Texto } from '@/components/ui';
import { BottomTabInset } from '@/constants/theme';
import { useSesion } from '@/context/sesion';
import { useTheme } from '@/hooks/use-theme';
import { useCiudad } from '@/lib/ciudades';
import { FADE_MS, transition } from '@/lib/desktop';
import { crearBuscadorGuias, type ResultadoGuia, type Tramo } from '@/lib/buscar-guias';
import { cargarGuias, type GuiaResumen, type TemaGuia } from '@/lib/guias';

const ANCHO_MAX = 720;

// Texto con lo encontrado marcado: en tinta, más grueso y con un fondo morado tenue.
function Resaltado({ texto, tramos }: { texto: string; tramos: Tramo[] }) {
  const t = useTheme();
  if (!tramos.length) return texto;
  return (
    <>
      {tramos.map(([a, b], i) => {
        const antes = texto.slice(i ? tramos[i - 1][1] : 0, a);
        return (
          <Fragment key={i}>
            {antes}
            <Texto style={{ color: t.text, fontWeight: '800', backgroundColor: t.accent + '38', borderRadius: 2 }}>{texto.slice(a, b)}</Texto>
          </Fragment>
        );
      })}
      {texto.slice(tramos[tramos.length - 1][1])}
    </>
  );
}

function FilaGuia({ g, r, onAbrir, onVotar }: { g: GuiaResumen; r?: ResultadoGuia; onAbrir: () => void; onVotar: (v: number) => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  return (
    <Pressable
      onPress={onAbrir}
      accessibilityRole="link"
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.fila, styles.colorSuave, { borderBottomColor: t.separator }, (pressed || hovered) && { backgroundColor: t.backgroundElement }]}>
      <Votos puntaje={g.puntaje} miVoto={g.miVoto} onVotar={onVotar} />
      <View style={{ flex: 1, gap: 3 }}>
        <Texto v="mini" style={{ color: t.accentText, fontWeight: '800' }}>{tr(`hilos.temas.${g.tema}`)}</Texto>
        <Texto v="cuerpoFuerte" style={{ fontSize: 16, lineHeight: 20 }} numberOfLines={2}><Resaltado texto={g.titulo} tramos={r?.titulo ?? []} /></Texto>
        <Texto v="pie" secundario numberOfLines={2} style={{ lineHeight: 18 }}><Resaltado texto={g.resumen} tramos={r?.resumen ?? []} /></Texto>
        {r?.trozo ? (
          <View style={[styles.trozo, { borderLeftColor: t.accent }]}>
            <Texto v="pie" secundario numberOfLines={3} style={{ lineHeight: 18 }}><Resaltado texto={r.trozo.texto} tramos={r.trozo.tramos} /></Texto>
          </View>
        ) : null}
        <View style={styles.pie}>
          <Icono nombre="bubble.left" tamano={12} color={t.textSecondary} />
          <Texto v="pie" secundario style={{ fontWeight: '600' }}>{tr('opiniones.respuestas', { count: g.respuestas })}</Texto>
        </View>
      </View>
    </Pressable>
  );
}

export default function HilosScreen() {
  const t = useTheme();
  const { t: tr, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { token } = useSesion();
  const ciudad = useCiudad();
  const [guias, setGuias] = useState<GuiaResumen[] | null>(null);
  const [temas, setTemas] = useState<TemaGuia[]>([]);
  const [tema, setTema] = useState<TemaGuia | null>(null);
  const [error, setError] = useState(false);
  // La búsqueda queda en la dirección (?q=metro), así un enlace abre la misma búsqueda.
  const params = useLocalSearchParams<{ q?: string }>();
  const [consulta, setConsulta] = useState(typeof params.q === 'string' ? params.q : '');
  const buscada = useDeferredValue(consulta.trim());
  const campo = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    const fin = setTimeout(() => router.setParams({ q: buscada || undefined }), 300);
    return () => clearTimeout(fin);
  }, [buscada]);
  // En el computador, «/» lleva al buscador (si no se está escribiendo en otro lado).
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'web') return;
    const alTeclear = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== '/' || e.metaKey || e.ctrlKey || el?.closest('input, textarea, [contenteditable="true"]')) return;
      e.preventDefault();
      campo.current?.focus();
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, []));

  const cargar = useCallback(() => {
    setError(false);
    cargarGuias(ciudad.id, i18n.language, token ?? null)
      .then((r) => { setGuias(r.guias); setTemas(r.temas); })
      .catch(() => setError(true));
  }, [ciudad.id, i18n.language, token]);
  useFocusEffect(cargar);

  const votar = async (g: GuiaResumen, valor: number) => {
    if (!token) return pedirSesion(tr, 'opinar', '/hilos');
    const cambiar = (x: Partial<GuiaResumen>) => setGuias((l) => l?.map((y) => (y.id === g.id ? { ...y, ...x } : y)) ?? l);
    cambiar({ miVoto: valor, puntaje: nuevoPuntaje(g.puntaje, g.miVoto, valor) });
    try {
      cambiar(await votarEn(`/hilos/${g.id}/voto`, token, valor));
    } catch {
      cambiar(g);
    }
  };

  const buscar = useMemo(() => crearBuscadorGuias(guias ?? [], (x) => tr(`hilos.temas.${x}`)), [guias, tr]);
  const deTema = (g: GuiaResumen) => !tema || g.tema === tema;
  const resultados = buscada ? buscar(buscada).filter((r) => deTema(r.guia)) : null;
  const lista = resultados ? resultados.map((r) => r.guia) : guias?.filter(deTema) ?? [];
  const porId = new Map(resultados?.map((r) => [r.guia.id, r]));
  // Sin resultados: los temas con más movimiento, para probar por ahí.
  const sugeridos = useMemo(() => {
    const peso = new Map<TemaGuia, number>();
    for (const g of guias ?? []) peso.set(g.tema, (peso.get(g.tema) ?? 0) + g.respuestas + g.puntaje + 1);
    return [...peso.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([x]) => x);
  }, [guias]);

  return (
    <View style={[styles.pantalla, { backgroundColor: t.background }]}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + BottomTabInset + 24 }}>
        <View style={styles.centro}>
          <View style={styles.cabeza}>
            <Texto v="tituloGrande">{tr('hilos.titulo', { ciudad: ciudad.nombre })}</Texto>
            <Texto v="detalle" secundario style={{ marginTop: 4, lineHeight: 20 }}>{tr('hilos.subtitulo')}</Texto>
          </View>
          <View style={styles.buscador}>
            <BarraBusqueda ref={campo} valor={consulta} onCambio={setConsulta} placeholder={tr('hilos.buscar')} />
          </View>
          {temas.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.temas}>
              <Pildora texto={tr('hilos.todo')} elegida={tema === null} onPress={() => setTema(null)} />
              {temas.map((x) => (
                <Pildora key={x} texto={tr(`hilos.temas.${x}`)} elegida={tema === x} onPress={() => setTema(tema === x ? null : x)} />
              ))}
            </ScrollView>
          ) : null}

          {guias === null ? (
            error ? (
              <View style={styles.vacio}>
                <Texto v="detalle" secundario style={{ textAlign: 'center' }}>{tr('comun.noSePudo')}</Texto>
                <BotonPrincipal texto={tr('comun.reintentar')} onPress={cargar} />
              </View>
            ) : <Cargando style={{ marginTop: 40 }} />
          ) : lista.length === 0 && buscada ? (
            <View style={styles.vacio}>
              <Texto v="cuerpoFuerte" style={{ textAlign: 'center' }}>{tr('hilos.sinResultados', { consulta: buscada })}</Texto>
              <Texto v="detalle" secundario style={{ textAlign: 'center' }}>{tr('hilos.pruebaCon')}</Texto>
              <View style={styles.sugeridos}>
                {sugeridos.map((x) => (
                  <Pildora key={x} texto={tr(`hilos.temas.${x}`)} elegida={false} onPress={() => { setConsulta(''); setTema(x); }} />
                ))}
              </View>
              <BotonPrincipal texto={tr('hilos.verAgenda')} secundario onPress={() => router.navigate('/')} />
            </View>
          ) : lista.length === 0 ? (
            <View style={styles.vacio}>
              <Texto v="detalle" secundario style={{ textAlign: 'center' }}>{tr('hilos.vacio')}</Texto>
              <BotonPrincipal texto={tr('hilos.verAgenda')} onPress={() => router.navigate('/')} />
            </View>
          ) : (
            <View style={[styles.lista, { borderTopColor: t.separator }]}>
              {buscada ? (
                <Texto v="pie" secundario style={styles.cuenta} accessibilityLiveRegion="polite">
                  {resultados?.[0]?.parcial
                    ? tr('hilos.parciales', { count: lista.length, consulta: buscada })
                    : tr('hilos.resultados', { count: lista.length, consulta: buscada })}
                </Texto>
              ) : null}
              {lista.map((g) => (
                <FilaGuia
                  key={g.id}
                  g={g}
                  r={porId.get(g.id)}
                  onVotar={(v) => votar(g, v)}
                  onAbrir={() => router.push({ pathname: '/[ciudad]/hilos/[slug]', params: { ciudad: ciudad.id, slug: g.slug } })}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1 },
  centro: { width: '100%', maxWidth: ANCHO_MAX, alignSelf: 'center' },
  cabeza: { paddingHorizontal: 20 },
  buscador: { paddingHorizontal: 20, paddingTop: 16 },
  temas: { paddingHorizontal: 20, gap: 8, paddingTop: 12, paddingBottom: 4 },
  cuenta: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  trozo: { borderLeftWidth: 2, paddingLeft: 8, marginTop: 4 },
  sugeridos: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  colorSuave: transition('background-color', FADE_MS),
  lista: { marginTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  fila: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  pie: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  vacio: { alignItems: 'center', gap: 14, paddingHorizontal: 32, paddingTop: 48 },
});
