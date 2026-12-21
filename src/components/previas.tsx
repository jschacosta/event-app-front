// La previa de un evento: quien marca "Previa" cuenta dónde la hace (texto libre) y, si quiere, a qué hora.
// En la ficha se ven las previas de los demás para que cualquiera pueda llegar, aunque no haya chat.
import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Bandera } from '@/components/bandera';
import { BotonPrincipal, Icono, Pildora, Texto, fuenteWeb } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import type { Previa, PreviaDeEvento } from '@/lib/api';

// Horas para elegir: de 5 horas antes del inicio hasta el inicio, cada media hora.
function horasAntes(inicio: string) {
  const [h] = inicio.split(':').map(Number);
  if (!Number.isFinite(h)) return [];
  return Array.from({ length: 11 }, (_, i) => {
    const min = (h - 5) * 60 + i * 30;
    const m = ((min % 1440) + 1440) % 1440;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  });
}

// Formulario: aparece al marcar "Previa" (o al tocar Editar en la previa ya publicada).
export function FormPrevia({ previa, horaInicio, guardando, onGuardar }: {
  previa: Previa | null; horaInicio: string; guardando: boolean; onGuardar: (p: Previa) => void;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const [lugar, setLugar] = useState(previa?.lugar ?? '');
  const [hora, setHora] = useState<string | null>(previa?.hora ?? null);
  const horas = horasAntes(horaInicio);
  const valido = lugar.trim().length >= 2;
  return (
    <View style={[styles.form, { backgroundColor: t.backgroundElement }]}>
      <Texto v="cuerpoFuerte">{tr('evento.previaDonde')}</Texto>
      <TextInput
        value={lugar}
        onChangeText={setLugar}
        placeholder={tr('evento.previaEjemplo')}
        placeholderTextColor={t.textSecondary}
        maxLength={80}
        returnKeyType="done"
        style={[styles.input, { color: t.text, backgroundColor: t.background, borderColor: t.separator, fontFamily: fuenteWeb }]}
      />
      <Texto v="pie" secundario style={{ fontWeight: '600' }}>{tr('evento.previaHora')}</Texto>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        <Pildora texto={tr('evento.sinHora')} activa={hora === null} onPress={() => setHora(null)} />
        {horas.map((h) => <Pildora key={h} texto={h} activa={hora === h} onPress={() => setHora(h)} />)}
      </ScrollView>
      <BotonPrincipal
        texto={tr('evento.publicarPrevia')}
        ocupado={guardando}
        onPress={() => valido && onGuardar({ lugar: lugar.trim(), hora })}
      />
      <Texto v="pie" secundario>{tr('evento.previaPie')}</Texto>
    </View>
  );
}

// Mi previa ya publicada, en una línea, con Editar.
export function MiPrevia({ previa, onEditar }: { previa: Previa; onEditar: () => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  return (
    <View style={[styles.mia, { borderColor: t.outline }]}>
      <Icono nombre="wineglass" tamano={14} color={t.accentText} peso="bold" />
      <Texto v="detalle" style={{ flex: 1 }} numberOfLines={2}>
        <Texto v="detalle" style={{ fontWeight: '700' }}>{tr('evento.tuPrevia')}: </Texto>
        {previa.hora ? `${previa.lugar} · ${previa.hora}` : previa.lugar}
      </Texto>
      <Pressable onPress={onEditar} hitSlop={8} accessibilityRole="button">
        <Texto v="detalle" style={{ fontWeight: '700', color: t.accentText }}>{tr('evento.editarPrevia')}</Texto>
      </Pressable>
    </View>
  );
}

// Las previas de los demás (sin la mía, que ya se ve arriba). Se ven 4 y el resto con "Ver más".
export function ListaPrevias({ previas }: { previas: PreviaDeEvento[] }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const [todas, setTodas] = useState(false);
  const otras = previas.filter((p) => !p.mia);
  if (!otras.length) return null;
  const visibles = todas ? otras : otras.slice(0, 4);
  return (
    <View style={{ gap: 4, paddingTop: 6 }}>
      <Texto v="seccion">{tr('evento.previas')}</Texto>
      {visibles.map((p, i) => (
        <View key={p.autor.id} style={[styles.fila, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }]}>
          <View style={[styles.cara, { backgroundColor: t.backgroundSelected }]}>
            {p.autor.foto
              ? <Image source={{ uri: p.autor.foto }} style={StyleSheet.absoluteFill} contentFit="cover" />
              : <Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>{p.autor.nombreVisible.charAt(0)}</Text>}
          </View>
          <View style={{ flex: 1, gap: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Texto v="cuerpoFuerte" numberOfLines={1} style={{ flexShrink: 1 }}>{p.lugar}</Texto>
              {p.hora ? <Texto v="detalle" style={{ fontWeight: '700', color: t.accentText }}>{p.hora}</Texto> : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Texto v="pie" secundario numberOfLines={1}>{p.autor.nombreVisible}</Texto>
              {p.autor.pais ? <Bandera codigo={p.autor.pais} alto={10} /> : null}
            </View>
          </View>
        </View>
      ))}
      {otras.length > 4 ? (
        <Pressable onPress={() => setTodas((v) => !v)} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'flex-start', paddingVertical: 4 }}>
          <Texto v="detalle" style={{ fontWeight: '700', color: t.accentText }}>
            {todas ? tr('planes.verMenos') : tr('planes.verMas', { count: otras.length - 4 })}
          </Texto>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { borderRadius: 8, padding: 14, gap: 10, marginTop: 10 },
  input: { height: 44, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, fontSize: 16 },
  mia: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 10, marginTop: 10 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  cara: { width: 36, height: 36, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
