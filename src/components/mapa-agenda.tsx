// Mapa al inicio de la agenda en el computador. Muestra lo mismo que la lista de abajo (categoría,
// barrio y día elegidos): si no hay un día elegido, lo de hoy; si hoy no queda nada con ubicación,
// los próximos 7 días. Al hacer clic en un pin se abre la ficha a la derecha, igual que desde la lista.
// Parte encuadrado de Copacabana al Centro (donde está casi todo); con un barrio elegido o si ahí
// no hay nada, se ajusta a los pines. «Dónde estoy» lleva el mapa a la ubicación de la persona.
// La rueda del mouse sigue bajando la página; para acercar están los botones + y −.
import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { BotonControlMapa, enVivo, useCuando } from '@/components/map-desktop';
import { IconoBora } from '@/components/iconos-bora';
import { MapaEventos, type MapaEventosRef } from '@/components/mapa-eventos';
import { encuadre } from '@/components/mapa-estilo';
import { Texto } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import type { Evento } from '@/lib/api';
import { FADE_MS, selectEvent, transition, useSelectedEvent } from '@/lib/desktop';
import { claveDia, claveHoy, encabezadoDia } from '@/lib/fechas';
import { pedirPosicion, type Posicion } from '@/lib/ubicacion';

const ALTO = 380;
const SEMANA_MS = 7 * 24 * 60 * 60 * 1000;
// [oeste, sur, este, norte]: de Copacabana (Forte) al Centro.
const COPA_CENTRO: [number, number, number, number] = [-43.205, -22.986, -43.172, -22.905];
const dentro = (e: Evento, [w, s, e2, n]: [number, number, number, number]) => e.lng! >= w && e.lng! <= e2 && e.lat! >= s && e.lat! <= n;
const conUbicacion = (e: Evento) => e.lat != null && e.lng != null;

// Un pin por evento: las fechas de una misma serie (o el mismo evento publicado en dos
// ticketeras, en el mismo lugar) se cuentan una vez, en su fecha más próxima, como en la lista.
const sitio = (e: Evento) => `${e.lat!.toFixed(4)},${e.lng!.toFixed(4)}`;

function unaVez(lista: Evento[]) {
  const vistos = new Set<string>();
  return lista.filter((e) => {
    const lugar = `${e.titulo.trim().toLowerCase()}|${e.lat!.toFixed(3)},${e.lng!.toFixed(3)}`;
    const claves = e.serie ? [e.serie, lugar] : [lugar];
    if (claves.some((c) => vistos.has(c))) return false;
    claves.forEach((c) => vistos.add(c));
    return true;
  });
}

export const MapaAgenda = memo(function MapaAgenda({ eventos, ahora, dia, genero, barrio, posicion, onVerMapa, style }: {
  eventos: Evento[] | null;
  ahora: number;
  dia: string | null;
  genero: string | null;
  barrio: string | null;
  posicion: Posicion | null;
  onVerMapa: () => void;
  // Al lado del bloque "En vivo ahora" el mapa ocupa lo que queda y toma la altura de la fila.
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const cuando = useCuando();
  const mapa = useRef<MapaEventosRef>(null);
  const id = useSelectedEvent();
  const [resaltado, setResaltado] = useState<string | null>(null);

  const { visibles, rango } = useMemo(() => {
    const base = (eventos ?? []).filter((e) => conUbicacion(e)
      && (!genero || e.generos.includes(genero)) && (!barrio || e.barrio === barrio)
      && new Date(e.fin).getTime() > ahora);
    if (dia) return { visibles: unaVez(base.filter((e) => claveDia(e.inicio) === dia || (dia === claveHoy() && enVivo(e, ahora)))), rango: encabezadoDia(dia) };
    // Pasada la medianoche, "hoy" junta la fiesta que sigue en vivo con la de la noche siguiente
    // en el mismo local: se muestra solo la que está pasando.
    const enVivoAhora = base.filter((e) => enVivo(e, ahora));
    const ocupados = new Set(enVivoAhora.map(sitio));
    const hoy = unaVez([...enVivoAhora, ...base.filter((e) => !enVivo(e, ahora) && claveDia(e.inicio) === claveHoy() && !ocupados.has(sitio(e)))]);
    if (hoy.length) return { visibles: hoy, rango: tr('mapa.rangoHoy') };
    return { visibles: unaVez(base.filter((e) => new Date(e.inicio).getTime() < ahora + SEMANA_MS)), rango: tr('mapa.rangoSemana') };
  }, [eventos, dia, genero, barrio, ahora, tr]);

  // Copacabana–Centro, ampliado para que entren también los pines de fuera (Ipanema, Barra…).
  const vista = useMemo<[number, number, number, number] | null>(() => {
    if (barrio || !visibles.some((e) => dentro(e, COPA_CENTRO))) return null;
    const c = encuadre(visibles);
    if (!c) return COPA_CENTRO;
    return [Math.min(c[0], COPA_CENTRO[0]), Math.min(c[1], COPA_CENTRO[1]), Math.max(c[2], COPA_CENTRO[2]), Math.max(c[3], COPA_CENTRO[3])];
  }, [barrio, visibles]);
  const [buscando, setBuscando] = useState(false);
  const dondeEstoy = async () => {
    if (posicion) mapa.current?.irA(posicion);
    setBuscando(true);
    const p = await pedirPosicion();
    setBuscando(false);
    if (p) mapa.current?.irA(p);
  };

  const porId = useMemo(() => new Map(visibles.map((e) => [e.id, e])), [visibles]);
  const resumen = useCallback((x: string) => {
    const e = porId.get(x);
    return e ? { arriba: cuando(e, ahora), titulo: e.titulo, abajo: e.lugar ?? e.barrio ?? '' } : null;
  }, [porId, cuando, ahora]);

  if (!eventos) return <View style={[styles.caja, { backgroundColor: t.backgroundElement }, style]} />;

  return (
    <View style={[styles.caja, { backgroundColor: t.backgroundElement, borderColor: t.outline }, style]}>
      {visibles.length ? (
        <MapaEventos
          ref={mapa}
          eventos={visibles}
          ahora={ahora}
          elegidos={id && porId.has(id) ? [id] : []}
          posicion={posicion}
          margen={{ top: 48, bottom: 8 }}
          onElegir={(ids) => selectEvent(ids[0] ?? null)}
          resaltado={resaltado}
          onResaltar={setResaltado}
          resumen={resumen}
          sinZoomConRueda
          vista={vista}
        />
      ) : (
        <View style={styles.vacio}>
          <IconoBora nombre="mapa" tamano={28} color={t.textSecondary} />
          <Texto v="detalle" secundario style={{ textAlign: 'center' }}>{tr('mapa.vacio')}</Texto>
        </View>
      )}

      <View style={styles.arriba} pointerEvents="box-none">
        <View style={[styles.etiqueta, { backgroundColor: t.card, borderColor: t.outline }]}>
          <Texto v="detalle" numberOfLines={1} style={{ fontWeight: '800', flexShrink: 0 }}>{tr('mapa.eventos', { count: visibles.length })}</Texto>
          <Texto v="detalle" secundario numberOfLines={1} style={{ flexShrink: 1 }}>· {rango}</Texto>
        </View>
        <Pressable
          onPress={onVerMapa}
          accessibilityRole="button"
          style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
            styles.completo, styles.colorSuave,
            { backgroundColor: hovered ? t.accentText : t.accent },
            pressed && { opacity: 0.85 },
          ]}>
          <IconoBora nombre="mapa" tamano={16} color={t.onAccent} />
          <Texto v="detalle" style={{ fontWeight: '800', color: t.onAccent }}>{tr('mapa.completo')}</Texto>
        </Pressable>
      </View>

      {visibles.length ? (
        <View style={[styles.controles, { borderColor: t.outline }]}>
          <BotonControlMapa icono="mas" etiqueta={tr('mapa.acercar')} onPress={() => mapa.current?.acercar?.(1)} />
          <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.outline }} />
          <BotonControlMapa icono="menos" etiqueta={tr('mapa.alejar')} onPress={() => mapa.current?.acercar?.(-1)} />
          <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.outline }} />
          <BotonControlMapa icono="cerca" etiqueta={tr('mapa.dondeEstoy')} onPress={dondeEstoy} apagado={buscando} />
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  caja: { height: ALTO, marginHorizontal: 16, marginTop: 14, borderRadius: 16, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  vacio: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32 },
  arriba: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  etiqueta: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, flexShrink: 1, minWidth: 0,
    boxShadow: '0 6px 18px rgba(0,0,0,0.3)',
  },
  completo: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 34, paddingHorizontal: 14, borderRadius: 17, flexShrink: 0,
    boxShadow: '0 6px 18px rgba(0,0,0,0.3)',
  },
  controles: { position: 'absolute', right: 12, bottom: 44, borderRadius: 8, borderWidth: 1, overflow: 'hidden', boxShadow: '0 6px 18px rgba(0,0,0,0.3)' },
  colorSuave: transition('background-color, opacity', FADE_MS),
});
