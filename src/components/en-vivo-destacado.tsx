// Bloque "En vivo ahora" al inicio de la agenda en el computador, a la izquierda del mapa.
// Arriba, en grande y con foto, lo que más vale la pena de lo que está pasando; debajo, el resto
// de lo que está en vivo (se desplaza dentro del bloque si son muchos). Reemplaza a la tira "Ahora".
import { LinearGradient } from 'expo-linear-gradient';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { FotoEvento, precargarFoto } from '@/components/foto-evento';
import { RespaldoEvento } from '@/components/respaldo-evento';
import { Texto } from '@/components/ui';
import { FuenteTitulo } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Evento } from '@/lib/api';
import { FADE_MS, openEvent, transition } from '@/lib/desktop';
import { hora } from '@/lib/fechas';
import { precargarEvento } from '@/lib/precarga';

export const ANCHO_EN_VIVO = 400;

function Punto({ color }: { color: string }) {
  return <View style={[styles.punto, { backgroundColor: color }, styles.latido]} />;
}

const Fila = memo(function Fila({ evento }: { evento: Evento }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  return (
    <Pressable
      onHoverIn={() => precargarFoto(evento.imagen)}
      onPressIn={() => precargarEvento(evento)}
      onPress={() => openEvent(evento.id)}
      accessibilityRole="link"
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [
        styles.fila, styles.colorSuave,
        hovered && { backgroundColor: t.backgroundSelected },
        pressed && { opacity: 0.8 },
      ]}>
      <View style={[styles.miniatura, { backgroundColor: t.backgroundSelected }]}>
        <RespaldoEvento evento={evento} />{evento.imagen ? <FotoEvento url={evento.imagen} style={StyleSheet.absoluteFill} recyclingKey={evento.id} transition={150} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Texto v="detalle" numberOfLines={1} style={{ fontWeight: '700' }}>{evento.titulo}</Texto>
        <Texto v="pie" secundario numberOfLines={1}>{evento.lugar ?? evento.barrio ?? ''}</Texto>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Texto v="mini" secundario style={{ fontWeight: '700', textTransform: 'uppercase' }}>{tr('agenda.hastaSolo')}</Texto>
        <Texto style={[styles.horaFila, { color: t.sun }]}>{hora(evento.fin)}</Texto>
      </View>
    </Pressable>
  );
});

export const EnVivoDestacado = memo(function EnVivoDestacado({ eventos, alto }: { eventos: Evento[]; alto: number }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  // El grande es el primero con foto (la lista ya viene ordenada por lo que más vale la pena).
  const grande = eventos.find((e) => e.imagen) ?? eventos[0];
  const resto = eventos.filter((e) => e !== grande);

  return (
    <View style={[styles.caja, { height: alto, backgroundColor: t.card, borderColor: t.outline }]}>
      <Pressable
        onHoverIn={() => precargarFoto(grande.imagen)}
        onPressIn={() => precargarEvento(grande)}
        onPress={() => openEvent(grande.id)}
        accessibilityRole="link"
        accessibilityLabel={grande.titulo}
        style={({ pressed }: { pressed: boolean }) => [styles.grande, { backgroundColor: t.backgroundSelected }, pressed && { opacity: 0.9 }]}>
        <RespaldoEvento evento={grande} letra={64} />{grande.imagen ? <FotoEvento url={grande.imagen} style={StyleSheet.absoluteFill} recyclingKey={grande.id} transition={150} /> : null}
        <LinearGradient
          colors={['rgba(18,10,23,0.6)', 'rgba(18,10,23,0)', 'rgba(18,10,23,0.94)']}
          locations={[0, 0.35, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.cabeza}>
          <View style={styles.titulo}>
            <Punto color={t.sun} />
            <Texto style={styles.tituloTexto}>{tr('agenda.enVivoAhora')}</Texto>
          </View>
          <Texto v="detalle" style={styles.blanco}>{tr('agenda.enVivoN', { count: eventos.length })}</Texto>
        </View>
        <View style={styles.pie}>
          <View style={[styles.hasta, { backgroundColor: t.sun }]}>
            <Texto v="mini" style={{ color: t.onSun, fontWeight: '800' }}>{tr('agenda.hasta', { hora: hora(grande.fin) })}</Texto>
          </View>
          <Texto numberOfLines={2} style={styles.nombre}>{grande.titulo}</Texto>
          {grande.lugar || grande.barrio ? (
            <Texto v="pie" numberOfLines={1} style={styles.lugar}>{[grande.lugar, grande.barrio].filter(Boolean).join(' · ')}</Texto>
          ) : null}
        </View>
      </Pressable>
      {resto.length ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.lista} showsVerticalScrollIndicator={false}>
          {resto.map((e) => <Fila key={e.id} evento={e} />)}
        </ScrollView>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  caja: { flexBasis: ANCHO_EN_VIVO, flexShrink: 1, minWidth: 300, borderRadius: 10, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  grande: { height: 210, flexShrink: 0, justifyContent: 'space-between', overflow: 'hidden' },
  cabeza: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 14 },
  titulo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tituloTexto: { color: '#FFFFFF', fontFamily: FuenteTitulo.cursiva, fontSize: 26, lineHeight: 28, paddingRight: 2, textTransform: 'uppercase' },
  punto: { width: 11, height: 11, borderRadius: 6 },
  latido: Platform.OS !== 'web' ? {} : { animationKeyframes: [{ '0%': { opacity: 1 }, '50%': { opacity: 0.3 }, '100%': { opacity: 1 } }], animationDuration: '1.6s', animationIterationCount: 'infinite' } as object,
  blanco: { color: '#FFFFFF', fontWeight: '700' },
  pie: { paddingHorizontal: 16, paddingBottom: 14, gap: 6 },
  hasta: { alignSelf: 'flex-start', height: 20, paddingHorizontal: 7, borderRadius: 3, justifyContent: 'center' },
  nombre: { color: '#FFFFFF', fontFamily: FuenteTitulo.cursiva, fontSize: 30, lineHeight: 31, paddingRight: 2 },
  lugar: { color: '#D8CDE0' },
  lista: { padding: 6 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 6 },
  miniatura: { width: 52, height: 52, borderRadius: 6, overflow: 'hidden' },
  horaFila: { fontFamily: FuenteTitulo.cursiva, fontSize: 22, lineHeight: 23, paddingRight: 1 },
  colorSuave: transition('background-color, opacity', FADE_MS),
});
