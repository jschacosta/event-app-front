// Mapa de eventos en la web: la misma idea que el del teléfono (mapa-eventos.tsx), con maplibre-gl.
// Comparte con él el estilo teñido con la paleta de Bora y el encuadre (mapa-estilo.ts): pines açaí
// (amarillos si el evento está en vivo) que se agrupan al alejar; al tocar un grupo se acerca y, si
// todos están en el mismo lugar, se eligen todos de una vez.
import 'maplibre-gl/dist/maplibre-gl.css';

import maplibregl, { type ExpressionSpecification, type GeoJSONSource, type LngLatBoundsLike, type MapMouseEvent } from 'maplibre-gl';
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import type { Evento } from '@/lib/api';
import type { Posicion } from '@/lib/ubicacion';

import { encuadre, useEstilo } from './mapa-estilo';

import type { MapaEventosRef, ResumenPin, Zona } from './mapa-eventos';

export type { MapaEventosRef, ResumenPin, Zona };

type Props = {
  eventos: Evento[];
  ahora: number;
  elegidos: string[];
  posicion: Posicion | null;
  // Espacio que tapan los controles de arriba y la tarjeta de abajo (para encuadrar sin esconder pines).
  margen: { top: number; bottom: number };
  onElegir: (ids: string[]) => void;
  // Escritorio: pin señalado (desde la lista o con el mouse), con un resumen flotante; el mapa movido a mano.
  resaltado?: string | null;
  onResaltar?: (id: string | null) => void;
  onMover?: () => void;
  resumen?: (id: string) => ResumenPin | null;
  // Mapa dentro de una página que se desplaza: la rueda del mouse mueve la página, no el zoom.
  sinZoomConRueda?: boolean;
  // Encuadre fijo [oeste, sur, este, norte] en vez de ajustarse a todos los pines.
  vista?: [number, number, number, number] | null;
};

const filtroElegidos = (ids: string[]): ExpressionSpecification => ['in', ['get', 'id'], ['literal', ids]];

export const MapaEventos = forwardRef<MapaEventosRef, Props>(function MapaEventos({ eventos, ahora, elegidos, posicion, margen, onElegir, resaltado = null, onResaltar, onMover, resumen, sinZoomConRueda, vista }, ref) {
  const t = useTheme();
  const modo = useColorScheme() === 'dark' ? 'oscuro' : 'claro';
  const estilo = useEstilo(modo);
  const contenedor = useRef<unknown>(null);
  const mapa = useRef<maplibregl.Map | null>(null);
  const listo = useRef(false);
  // Último encuadre aplicado (eventos + caja), para no volver a encuadrar cuando solo avanza la hora.
  const encuadrado = useRef<string | null>(null);

  const datos = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(() => ({
    type: 'FeatureCollection',
    features: eventos.map((e) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [e.lng!, e.lat!] },
      properties: { id: e.id, vivo: new Date(e.inicio).getTime() <= ahora && ahora < new Date(e.fin).getTime() ? 1 : 0 },
    })),
  }), [eventos, ahora]);
  const caja = useMemo(() => vista ?? encuadre(eventos), [vista, eventos]);
  // Se reencuadra solo si cambian los eventos o el encuadre (no cuando avanza la hora).
  const claveEncuadre = `${caja?.join(',')}|${eventos.map((e) => e.id).join(',')}`;
  const relleno = { top: margen.top + 24, bottom: margen.bottom + 24, left: 36, right: 36 };

  // Lo último de cada prop, para los manejadores del mapa (que se registran una sola vez).
  const ultimo = useRef({ datos, elegidos, posicion, onElegir, caja, relleno, margen, onResaltar, onMover, claveEncuadre: '' });
  useEffect(() => { ultimo.current = { datos, elegidos, posicion, onElegir, caja, relleno, margen, onResaltar, onMover, claveEncuadre }; });

  const pin = t.accent;
  const borde = modo === 'oscuro' ? '#3A3046' : '#FFFFFF';
  const colores = { pin, borde, sol: t.sun, textoGrupo: t.onAccent };
  const coloresRef = useRef(colores);
  useEffect(() => { coloresRef.current = colores; });

  useImperativeHandle(ref, () => ({
    irA: (p, zoom = 14) => mapa.current?.flyTo({ center: [p.lng, p.lat], zoom, duration: 900 }),
    encuadrar: () => { if (caja) mapa.current?.fitBounds(caja as LngLatBoundsLike, { padding: relleno, duration: 700 }); },
    acercar: (delta) => { const m = mapa.current; if (m) m.easeTo({ zoom: m.getZoom() + delta, duration: 240 }, { aMano: true }); },
    zona: () => {
      const b = mapa.current?.getBounds();
      return b ? { norte: b.getNorth(), sur: b.getSouth(), este: b.getEast(), oeste: b.getWest() } : null;
    },
  }));

  // El mapa se crea una vez por estilo (claro u oscuro).
  useEffect(() => {
    const div = contenedor.current as unknown as HTMLElement | null;
    const inicial = ultimo.current.caja;
    if (!estilo || !div || !inicial) return;
    const m = new maplibregl.Map({
      container: div,
      style: estilo as maplibregl.StyleSpecification | string,
      bounds: inicial as LngLatBoundsLike,
      fitBoundsOptions: { padding: ultimo.current.relleno },
      minZoom: 9,
      maxZoom: 18,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
    });
    m.touchZoomRotate.disableRotation();
    if (sinZoomConRueda) m.scrollZoom.disable();
    mapa.current = m;

    m.on('load', () => {
      const c = coloresRef.current;
      const { datos: d, elegidos: el } = ultimo.current;
      m.addSource('eventos', { type: 'geojson', data: d, cluster: true, clusterRadius: 46, clusterMaxZoom: 16 });
      m.addSource('yo', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      m.addLayer({ id: 'grupo-halo', type: 'circle', source: 'eventos', filter: ['has', 'point_count'],
        paint: { 'circle-color': c.pin, 'circle-opacity': 0.18, 'circle-radius': ['step', ['get', 'point_count'], 24, 10, 29, 40, 35] } });
      m.addLayer({ id: 'grupo', type: 'circle', source: 'eventos', filter: ['has', 'point_count'],
        paint: { 'circle-color': c.pin, 'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 40, 25], 'circle-stroke-color': c.borde, 'circle-stroke-width': 2 } });
      m.addLayer({ id: 'grupo-cuenta', type: 'symbol', source: 'eventos', filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true },
        paint: { 'text-color': c.textoGrupo } });
      m.addLayer({ id: 'pin-halo', type: 'circle', source: 'eventos', filter: ['all', ['!', ['has', 'point_count']], filtroElegidos(el)],
        paint: { 'circle-color': c.pin, 'circle-opacity': 0.22, 'circle-radius': 20 } });
      m.addLayer({ id: 'pin', type: 'circle', source: 'eventos', filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': ['case', ['==', ['get', 'vivo'], 1], c.sol, c.pin],
          'circle-radius': ['case', filtroElegidos(el), 11, 7.5],
          'circle-stroke-color': c.borde,
          'circle-stroke-width': ['case', filtroElegidos(el), 3, 2],
        } });
      // El evento señalado desde la lista o con el mouse: por encima de todo, aunque esté dentro de un grupo.
      m.addSource('resaltado', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      m.addLayer({ id: 'resaltado-halo', type: 'circle', source: 'resaltado', paint: { 'circle-color': c.pin, 'circle-opacity': 0.28, 'circle-radius': 22 } });
      m.addLayer({ id: 'resaltado', type: 'circle', source: 'resaltado',
        paint: { 'circle-color': ['case', ['==', ['get', 'vivo'], 1], c.sol, c.pin], 'circle-radius': 11, 'circle-stroke-color': c.borde, 'circle-stroke-width': 3 } });
      // Dónde estoy: el punto azul de siempre, con un halo.
      m.addLayer({ id: 'yo-halo', type: 'circle', source: 'yo', paint: { 'circle-color': '#2F80ED', 'circle-opacity': 0.18, 'circle-radius': 16 } });
      m.addLayer({ id: 'yo', type: 'circle', source: 'yo', paint: { 'circle-color': '#2F80ED', 'circle-radius': 6, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 2 } });
      listo.current = true;
      encuadrado.current = ultimo.current.claveEncuadre;
      const { caja: c2, relleno: r2, datos: d2 } = ultimo.current;
      (m.getSource('eventos') as GeoJSONSource).setData(d2);
      if (c2 && c2 !== inicial) m.fitBounds(c2 as LngLatBoundsLike, { padding: r2, duration: 0 });
      // Los créditos parten plegados (un botón "i"), como en el teléfono.
      m.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
      subirCreditos(m, ultimo.current.margen.bottom);
      ponerPosicion(m, ultimo.current.posicion);
    });

    // Tocar un pin o un grupo (con un poco de margen alrededor, como en el teléfono).
    m.on('click', async (ev: MapMouseEvent) => {
      if (!listo.current) return;
      const { x, y } = ev.point;
      const fs = m.queryRenderedFeatures([[x - 12, y - 12], [x + 12, y + 12]], { layers: ['grupo', 'pin'] });
      if (!fs.length) { ultimo.current.onElegir([]); return; }
      const fuente = m.getSource('eventos') as GeoJSONSource;
      const grupo = fs.find((f) => f.properties?.cluster);
      if (grupo) {
        const idGrupo = Number(grupo.properties.cluster_id);
        const centro = (grupo.geometry as GeoJSON.Point).coordinates as [number, number];
        const zoom = await fuente.getClusterExpansionZoom(idGrupo).catch(() => null);
        // Todos en el mismo lugar (el grupo no se separa ni con el máximo acercamiento): se eligen todos.
        if (zoom == null || zoom > 17) {
          const hojas = await fuente.getClusterLeaves(idGrupo, 50, 0).catch(() => []);
          ultimo.current.onElegir(hojas.map((h) => String(h.properties?.id)).filter(Boolean));
          m.easeTo({ center: centro, duration: 400 });
          return;
        }
        m.easeTo({ center: centro, zoom: zoom + 0.3, duration: 500 });
        return;
      }
      ultimo.current.onElegir([...new Set(fs.map((f) => String(f.properties?.id)).filter((x) => x && x !== 'undefined'))]);
    });
    const mano = () => { m.getCanvas().style.cursor = 'pointer'; };
    const flecha = () => { m.getCanvas().style.cursor = ''; };
    for (const capa of ['grupo', 'pin']) { m.on('mouseenter', capa, mano); m.on('mouseleave', capa, flecha); }
    // Pasar el mouse por un pin lo señala (y se marca su fila en la lista).
    m.on('mousemove', 'pin', (ev) => {
      const id = ev.features?.[0]?.properties?.id;
      if (id != null) ultimo.current.onResaltar?.(String(id));
    });
    m.on('mouseleave', 'pin', () => ultimo.current.onResaltar?.(null));
    // Movido a mano (arrastre, rueda, botones): la lista puede pasar a "buscar en esta zona".
    m.on('moveend', (ev) => { if ((ev as { originalEvent?: unknown }).originalEvent || (ev as { aMano?: boolean }).aMano) ultimo.current.onMover?.(); });
    // La ficha de la derecha achica el mapa: se vuelve a medir.
    const medir = new ResizeObserver(() => m.resize());
    medir.observe(div);

    return () => { medir.disconnect(); listo.current = false; mapa.current = null; m.remove(); };
  }, [estilo, Boolean(caja)]); // eslint-disable-line react-hooks/exhaustive-deps

  // Otros eventos (otro día, otra categoría): se cambian los datos y se vuelve a encuadrar.
  useEffect(() => {
    const m = mapa.current;
    if (!m || !listo.current) return;
    (m.getSource('eventos') as GeoJSONSource | undefined)?.setData(datos);
    if (encuadrado.current === claveEncuadre) return;
    encuadrado.current = claveEncuadre;
    if (caja) m.fitBounds(caja as LngLatBoundsLike, { padding: ultimo.current.relleno, duration: 600 });
  }, [datos, caja, claveEncuadre]);

  // Pines elegidos: más grandes y con halo.
  useEffect(() => {
    const m = mapa.current;
    if (!m || !listo.current) return;
    m.setFilter('pin-halo', ['all', ['!', ['has', 'point_count']], filtroElegidos(elegidos)]);
    m.setPaintProperty('pin', 'circle-radius', ['case', filtroElegidos(elegidos), 11, 7.5]);
    m.setPaintProperty('pin', 'circle-stroke-width', ['case', filtroElegidos(elegidos), 3, 2]);
    if (elegidos.length !== 1) return;
    const f = ultimo.current.datos.features.find((x) => x.properties?.id === elegidos[0]);
    if (!f) return;
    const punto = f.geometry.coordinates as [number, number];
    // La ficha que se abre achica el mapa: se mira después de que se acomode.
    const plan = setTimeout(() => {
      const mm = mapa.current;
      if (!mm) return;
      const { x, y } = mm.project(punto);
      const { width, height } = mm.getContainer().getBoundingClientRect();
      const r = ultimo.current.relleno;
      const visible = x >= r.left && x <= width - r.right && y >= r.top && y <= height - r.bottom;
      if (!visible) mm.easeTo({ center: punto, zoom: Math.max(mm.getZoom(), 13), duration: 600 });
    }, 350);
    return () => clearTimeout(plan);
  }, [elegidos]);

  useEffect(() => {
    if (mapa.current && listo.current) ponerPosicion(mapa.current, posicion);
  }, [posicion]);

  // Pin señalado: se dibuja encima y, si hay resumen, aparece flotando sobre él.
  const resumenRef = useRef(resumen);
  useEffect(() => { resumenRef.current = resumen; });
  const globo = useRef<maplibregl.Popup | null>(null);
  useEffect(() => {
    const m = mapa.current;
    if (!m || !listo.current) return;
    const f = resaltado ? datos.features.find((x) => x.properties?.id === resaltado) : undefined;
    (m.getSource('resaltado') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: f ? [f] : [] });
    globo.current?.remove();
    globo.current = null;
    const r = f && resaltado ? resumenRef.current?.(resaltado) : null;
    if (!f || !r) return;
    globo.current = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 16, className: 'bora-globo', maxWidth: '260px' })
      .setLngLat(f.geometry.coordinates as [number, number])
      .setDOMContent(contenidoGlobo(r))
      .addTo(m);
  }, [resaltado, datos]);

  // Los créditos del mapa van sobre la tarjeta de abajo, no debajo de ella.
  useEffect(() => {
    if (mapa.current) subirCreditos(mapa.current, margen.bottom);
  }, [margen.bottom]);

  useEstiloGlobo({ fondo: t.card, texto: t.text, secundario: t.textSecondary, acento: t.accentText, borde: t.outline });

  const fondo = modo === 'oscuro' ? '#3A3046' : '#F6F4F8';
  // maplibre-gl pone "position: relative" en su contenedor: por eso va dentro de una capa que ocupa todo.
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: fondo }]}>
      <View ref={contenedor as never} style={{ width: '100%', height: '100%' }} />
    </View>
  );
});

// Resumen flotante: tres líneas (hora, título, lugar). Se arma con textContent (sin HTML ajeno).
function contenidoGlobo(r: ResumenPin) {
  const caja = document.createElement('div');
  for (const [clase, texto] of [['arriba', r.arriba], ['titulo', r.titulo], ['abajo', r.abajo]] as const) {
    if (!texto) continue;
    const linea = document.createElement('div');
    linea.className = `bora-globo-${clase}`;
    linea.textContent = texto;
    caja.appendChild(linea);
  }
  return caja;
}

// Los colores del globo siguen el tema (claro u oscuro): una hoja de estilo que se reescribe al cambiar.
function useEstiloGlobo(c: { fondo: string; texto: string; secundario: string; acento: string; borde: string }) {
  useEffect(() => {
    let hoja = document.getElementById('bora-globo') as HTMLStyleElement | null;
    if (!hoja) {
      hoja = document.createElement('style');
      hoja.id = 'bora-globo';
      document.head.appendChild(hoja);
    }
    hoja.textContent = `
      .bora-globo { pointer-events: none; animation: bora-globo-entra 140ms cubic-bezier(0.22, 1, 0.36, 1); }
      .bora-globo .maplibregl-popup-content { background: ${c.fondo}; color: ${c.texto}; border: 1px solid ${c.borde}; border-radius: 8px; padding: 9px 12px; box-shadow: 0 10px 28px rgba(0,0,0,.35); font-family: inherit; }
      .bora-globo .maplibregl-popup-tip { border-top-color: ${c.fondo}; border-bottom-color: ${c.fondo}; border-left-color: ${c.fondo}; border-right-color: ${c.fondo}; }
      .bora-globo-arriba { color: ${c.acento}; font-weight: 800; font-size: 12px; }
      .bora-globo-titulo { font-weight: 700; font-size: 14px; line-height: 18px; margin-top: 2px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      .bora-globo-abajo { color: ${c.secundario}; font-size: 12px; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      @keyframes bora-globo-entra { from { opacity: 0; } to { opacity: 1; } }
      @media (prefers-reduced-motion: reduce) { .bora-globo { animation: none; } }
    `;
  }, [c.fondo, c.texto, c.secundario, c.acento, c.borde]);
}

function subirCreditos(m: maplibregl.Map, alto: number) {
  m.getContainer().querySelectorAll<HTMLElement>('.maplibregl-ctrl-bottom-left, .maplibregl-ctrl-bottom-right').forEach((e) => { e.style.bottom = `${alto}px`; });
}

function ponerPosicion(m: maplibregl.Map, p: Posicion | null) {
  (m.getSource('yo') as GeoJSONSource | undefined)?.setData({
    type: 'FeatureCollection',
    features: p ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: {} }] : [],
  });
}
