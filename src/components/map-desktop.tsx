// Mapa en el computador. A la izquierda la lista de eventos y en el centro el mapa entero.
// - La lista y el mapa van conectados: al pasar el mouse por una fila se destaca su pin, y al
//   pasarlo por un pin se marca su fila y aparece un resumen sobre él.
// - Al hacer clic se abre la misma ficha de la agenda a la derecha, sin salir del mapa.
// - Si se mueve el mapa aparece «Buscar en esta zona», que deja en la lista solo lo que se ve.
import { router } from 'expo-router';
import { memo, type ReactNode, type RefObject, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { EventDetail } from '@/app/evento/[id]/index';
import { Cargando } from '@/components/cargando';
import { FotoEvento } from '@/components/foto-evento';
import { IconoBora } from '@/components/iconos-bora';
import { MapaEventos, type MapaEventosRef, type Zona } from '@/components/mapa-eventos';
import { Icono, Texto } from '@/components/ui';
import { FuenteTitulo } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Evento } from '@/lib/api';
import { FADE_MS, MOVE_MS, PANEL_WIDTH, selectEvent, transition, useSelectedEvent } from '@/lib/desktop';
import { claveDia, claveHoy, diaCorto, hora } from '@/lib/fechas';
import { colorEtiquetaGenero, nombreGenero } from '@/lib/generos';
import { precargarEvento } from '@/lib/precarga';
import { distancia, type Posicion, textoDistancia } from '@/lib/ubicacion';

const ANCHO_LISTA = 400;

export const enVivo = (e: Evento, ahora: number) => new Date(e.inicio).getTime() <= ahora && ahora < new Date(e.fin).getTime();

export function useCuando() {
  const { t: tr } = useTranslation();
  return useCallback((e: Evento, ahora: number) => (enVivo(e, ahora)
    ? tr('agenda.hastaCorto', { hora: hora(e.fin) })
    : claveDia(e.inicio) === claveHoy() ? hora(e.inicio) : `${diaCorto(e.inicio)} ${hora(e.inicio)}`), [tr]);
}

const FilaMapa = memo(function FilaMapa({ e, ahora, posicion, elegida, resaltada, onAbrir, onResaltar }: {
  e: Evento; ahora: number; posicion: Posicion | null; elegida: boolean; resaltada: boolean;
  onAbrir: (id: string) => void; onResaltar: (id: string | null) => void;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const cuando = useCuando();
  const vivo = enVivo(e, ahora);
  const genero = e.generos[0];
  const metros = posicion ? distancia(posicion, e) : null;
  return (
    <Pressable
      nativeID={`fila-mapa-${e.id}`}
      onPress={() => onAbrir(e.id)}
      onPressIn={() => precargarEvento(e)}
      onHoverIn={() => { onResaltar(e.id); precargarEvento(e); }}
      onHoverOut={() => onResaltar(null)}
      accessibilityRole="button"
      accessibilityState={{ selected: elegida }}
      style={[
        styles.fila,
        styles.colorSuave,
        { borderBottomColor: t.separator },
        elegida ? { backgroundColor: t.accentSoft } : resaltada ? { backgroundColor: t.backgroundElement } : null,
      ]}>
      <View style={[styles.marca, { backgroundColor: elegida ? t.accent : 'transparent' }]} />
      <View style={[styles.foto, { backgroundColor: e.imagen ? t.backgroundElement : colorEtiquetaGenero(genero ?? 'otro') }]}>
        {e.imagen
          ? <FotoEvento url={e.imagen} style={StyleSheet.absoluteFill} recyclingKey={e.id} transition={150} />
          : <Texto style={styles.inicial}>{e.titulo.trim().charAt(0).toUpperCase()}</Texto>}
      </View>
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <View style={styles.linea}>
          {vivo ? (
            <View style={[styles.etiqueta, { backgroundColor: t.sun }]}>
              <Texto v="mini" style={{ color: t.onSun, fontWeight: '800' }}>{tr('agenda.enVivo')}</Texto>
            </View>
          ) : null}
          <Texto style={[styles.hora, { color: t.accentText }]}>{cuando(e, ahora)}</Texto>
          {genero ? <Texto v="mini" secundario style={{ fontWeight: '700' }} numberOfLines={1}>{nombreGenero(genero)}</Texto> : null}
        </View>
        <Texto v="cuerpoFuerte" numberOfLines={2} style={{ fontSize: 15, lineHeight: 19 }}>{e.titulo}</Texto>
        <View style={styles.linea}>
          <Texto v="pie" secundario numberOfLines={1} style={{ flexShrink: 1 }}>{e.lugar ?? e.barrio ?? ''}</Texto>
          {metros != null ? <Texto v="pie" style={{ fontWeight: '700', marginLeft: 'auto' }}>{tr('cerca.distancia', { d: textoDistancia(metros) })}</Texto> : null}
        </View>
      </View>
    </Pressable>
  );
});

export function BotonControlMapa({ icono, etiqueta, onPress, apagado }: { icono: 'mas' | 'menos' | 'cerca'; etiqueta: string; onPress: () => void; apagado?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      // @ts-expect-error: title solo existe en la web (muestra la etiqueta al pasar el mouse).
      title={etiqueta}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.control, styles.colorSuave,
        { backgroundColor: hovered ? t.backgroundElement : t.card, borderColor: t.outline },
        pressed && { opacity: 0.7 },
      ]}>
      <View style={{ opacity: apagado ? 0.4 : 1 }}>
        <IconoBora nombre={icono} tamano={icono === 'cerca' ? 19 : 18} color={t.text} />
      </View>
    </Pressable>
  );
}

export function MapaEscritorio({ mapa, eventos, ahora, posicion, cargando, ciudad, firma, filtros, vacio, buscando, onDondeEstoy }: {
  mapa: RefObject<MapaEventosRef | null>;
  eventos: Evento[]; // con ubicación, en el rango y los filtros elegidos
  ahora: number;
  posicion: Posicion | null;
  cargando: boolean;
  ciudad: string;
  firma: string; // cambia con las fechas y los filtros: la zona elegida deja de valer
  filtros: ReactNode;
  vacio: { texto: string; verSemana?: () => void } | null;
  buscando: boolean;
  onDondeEstoy: () => void;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const cuando = useCuando();

  // Ficha de la derecha (la misma de la agenda). Al cerrarla se sigue viendo mientras se va.
  const id = useSelectedEvent();
  const [ultimo, setUltimo] = useState(id);
  if (id && id !== ultimo) setUltimo(id);
  useEffect(() => {
    if (id) return;
    const fin = setTimeout(() => setUltimo(null), MOVE_MS);
    return () => clearTimeout(fin);
  }, [id]);
  const mostrado = id ?? ultimo;
  // Al salir del mapa, la ficha no queda abierta en la agenda.
  useEffect(() => () => selectEvent(null), []);
  useEffect(() => {
    if (!id) return;
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') selectEvent(null); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [id]);
  // La fila de la ficha abierta se trae a la vista (por ejemplo, al hacer clic en un pin).
  useEffect(() => {
    if (id) document.getElementById(`fila-mapa-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [id]);

  const [resaltado, setResaltado] = useState<string | null>(null);
  const [movido, setMovido] = useState(false);
  const [zona, setZona] = useState<{ firma: string; caja: Zona } | null>(null);
  const zonaActiva = zona?.firma === firma ? zona.caja : null;

  const lista = useMemo(() => {
    const dentro = (e: Evento) => !zonaActiva || (e.lat! <= zonaActiva.norte && e.lat! >= zonaActiva.sur && e.lng! <= zonaActiva.este && e.lng! >= zonaActiva.oeste);
    return eventos.filter(dentro).sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime());
  }, [eventos, zonaActiva]);
  const porId = useMemo(() => new Map(eventos.map((e) => [e.id, e])), [eventos]);

  const abrir = useCallback((x: string) => selectEvent(x), []);
  const resaltar = useCallback((x: string | null) => setResaltado(x), []);
  const resumen = useCallback((x: string) => {
    const e = porId.get(x);
    return e ? { arriba: cuando(e, ahora), titulo: e.titulo, abajo: e.lugar ?? e.barrio ?? '' } : null;
  }, [porId, cuando, ahora]);

  const buscarAqui = () => {
    const caja = mapa.current?.zona?.();
    if (caja) setZona({ firma, caja });
    setMovido(false);
  };
  const todaLaCiudad = () => {
    setZona(null);
    setMovido(false);
    mapa.current?.encuadrar();
  };

  return (
    <View style={[styles.pantalla, { backgroundColor: t.background }]}>
      <View style={[styles.lateral, { borderRightColor: t.separator }]}>
        <View style={styles.cabeza}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            accessibilityRole="button"
            accessibilityLabel={tr('comun.volver')}
            style={({ hovered }: { hovered?: boolean }) => [styles.volver, styles.colorSuave, { backgroundColor: hovered ? t.backgroundElement : 'transparent' }]}>
            <Icono nombre="chevron.left" tamano={17} color={t.text} peso="semibold" />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Texto numberOfLines={1} style={styles.ciudad} accessibilityRole="header">{ciudad}</Texto>
            <Texto v="pie" secundario numberOfLines={1} style={{ fontWeight: '600' }} accessibilityLiveRegion="polite">
              {cargando ? tr('comun.cargando') : zonaActiva ? tr('mapa.enZona', { count: lista.length }) : tr('mapa.eventos', { count: lista.length })}
            </Texto>
          </View>
          {zonaActiva ? (
            <Pressable onPress={todaLaCiudad} accessibilityRole="button" hitSlop={6}>
              <Texto v="detalle" style={{ fontWeight: '700', color: t.accentText }}>{tr('mapa.todaCiudad')}</Texto>
            </Pressable>
          ) : null}
        </View>
        <View style={styles.filtros}>{filtros}</View>

        <ScrollView style={[styles.lista, { borderTopColor: t.separator }]} contentContainerStyle={{ paddingBottom: 24 }}>
          {cargando ? (
            <View style={styles.aviso}><Cargando /></View>
          ) : vacio ? (
            <View style={styles.aviso}>
              <Texto v="detalle" style={{ fontWeight: '600', textAlign: 'center' }}>{vacio.texto}</Texto>
              {vacio.verSemana ? (
                <Pressable onPress={vacio.verSemana} hitSlop={6}>
                  <Texto v="detalle" style={{ fontWeight: '700', color: t.accentText }}>{tr('mapa.verSemana')}</Texto>
                </Pressable>
              ) : null}
            </View>
          ) : lista.length === 0 ? (
            <View style={styles.aviso}>
              <Texto v="detalle" secundario style={{ textAlign: 'center' }}>{tr('mapa.zonaVacia')}</Texto>
              <Pressable onPress={todaLaCiudad} hitSlop={6}>
                <Texto v="detalle" style={{ fontWeight: '700', color: t.accentText }}>{tr('mapa.todaCiudad')}</Texto>
              </Pressable>
            </View>
          ) : (
            lista.map((e) => (
              <FilaMapa
                key={e.id}
                e={e}
                ahora={ahora}
                posicion={posicion}
                elegida={e.id === id}
                resaltada={e.id === resaltado}
                onAbrir={abrir}
                onResaltar={resaltar}
              />
            ))
          )}
        </ScrollView>
      </View>

      <View style={styles.zonaMapa}>
        <MapaEventos
          ref={mapa}
          eventos={eventos}
          ahora={ahora}
          elegidos={id && porId.has(id) ? [id] : []}
          posicion={posicion}
          margen={{ top: 32, bottom: 8 }}
          onElegir={(ids) => selectEvent(ids[0] ?? null)}
          resaltado={resaltado}
          onResaltar={resaltar}
          onMover={() => setMovido(true)}
          resumen={resumen}
        />
        {movido ? (
          <Animated.View entering={FadeIn.duration(FADE_MS)} style={styles.buscarZona} pointerEvents="box-none">
            <Pressable
              onPress={buscarAqui}
              accessibilityRole="button"
              style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
                styles.botonZona, styles.colorSuave,
                { backgroundColor: hovered ? t.accentText : t.accent },
                pressed && { opacity: 0.85 },
              ]}>
              <IconoBora nombre="buscar" tamano={16} color={t.onAccent} grosor={2.4} />
              <Texto v="detalle" style={{ fontWeight: '800', color: t.onAccent }}>{tr('mapa.buscarZona')}</Texto>
            </Pressable>
          </Animated.View>
        ) : null}
        <View style={styles.controles}>
          <View style={[styles.grupoControles, { borderColor: t.outline }]}>
            <BotonControlMapa icono="mas" etiqueta={tr('mapa.acercar')} onPress={() => mapa.current?.acercar?.(1)} />
            <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.outline }} />
            <BotonControlMapa icono="menos" etiqueta={tr('mapa.alejar')} onPress={() => mapa.current?.acercar?.(-1)} />
          </View>
          <View style={[styles.grupoControles, { borderColor: t.outline }]}>
            <BotonControlMapa icono="cerca" etiqueta={tr('mapa.dondeEstoy')} onPress={onDondeEstoy} apagado={buscando} />
          </View>
        </View>
      </View>

      <View style={[styles.panel, { width: id ? PANEL_WIDTH : 0, borderLeftColor: t.separator }, mostrado && styles.panelBorde]}>
        {mostrado ? (
          <View style={styles.panelFicha}>
            <Animated.View key={mostrado} entering={FadeIn.duration(FADE_MS)} style={{ flex: 1 }}>
              <EventDetail id={mostrado} panel />
            </Animated.View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, flexDirection: 'row' },
  lateral: { width: ANCHO_LISTA, flexShrink: 0, borderRightWidth: StyleSheet.hairlineWidth },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 12 },
  volver: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  ciudad: { fontFamily: FuenteTitulo.cursiva, fontSize: 24, lineHeight: 27, paddingRight: 2 },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 16, paddingBottom: 14 },
  lista: { flex: 1, borderTopWidth: StyleSheet.hairlineWidth },
  aviso: { alignItems: 'center', gap: 10, paddingHorizontal: 32, paddingTop: 40 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingRight: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  marca: { width: 3, alignSelf: 'stretch', borderRadius: 2, marginRight: 1 },
  foto: { width: 64, height: 64, borderRadius: 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  inicial: { color: '#FFFFFF', fontFamily: FuenteTitulo.cursiva, fontSize: 26, lineHeight: 30, paddingRight: 2 },
  linea: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  etiqueta: { height: 17, paddingHorizontal: 5, borderRadius: 3, justifyContent: 'center' },
  hora: { fontFamily: FuenteTitulo.cursiva, fontSize: 15, lineHeight: 17, paddingRight: 1 },
  zonaMapa: { flex: 1, minWidth: 0 },
  buscarZona: { position: 'absolute', top: 20, left: 0, right: 0, alignItems: 'center' },
  botonZona: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 18, borderRadius: 20,
    boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
  },
  controles: { position: 'absolute', right: 16, bottom: 40, gap: 10 },
  grupoControles: { borderRadius: 8, borderWidth: 1, overflow: 'hidden', boxShadow: '0 6px 18px rgba(0,0,0,0.3)' },
  control: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  colorSuave: transition('background-color, opacity', FADE_MS),
  panel: { flexShrink: 0, overflow: 'hidden', ...transition('width') } as object,
  panelBorde: { borderLeftWidth: StyleSheet.hairlineWidth },
  panelFicha: { position: 'absolute', top: 0, bottom: 0, right: 0, width: PANEL_WIDTH },
});
