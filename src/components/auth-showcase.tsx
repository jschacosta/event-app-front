// Fotos del acceso (entrar, crear cuenta, olvidé la contraseña…).
// - En el teléfono: las dos fotos se alternan a pantalla completa con un fundido lento.
// - En el computador: pantalla dividida. A la izquierda las fotos, el logo y lo que hay esta noche en la
//   ciudad (eventos reales); a la derecha el formulario, en su propia columna.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { type ImageStyle, Platform, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { LineupNoche, useEstaNoche, type ColoresLineup } from '@/components/esta-noche';
import { BotonVolver, TextoAuth } from '@/components/formulario';
import { IconoBora } from '@/components/iconos-bora';
import { Logo } from '@/components/logo';
import { useCiudad } from '@/lib/ciudades';
import { CHAT_ACTIVO } from '@/lib/funciones';

const quieto = Platform.OS === 'web' && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Cada foto dice dónde están las caras: en el teléfono la foto sube para que queden sobre los botones,
// y en el computador se elige qué franja se ve (la columna es más ancha que alta).
const FOTOS = [
  { fuente: require('@/assets/images/login-confeti.webp'), subir: '-28%', foco: '50% 62%' },
  { fuente: require('@/assets/images/login-noche.webp'), subir: '-8%', foco: '50% 42%' },
] as const;

const CADA_MS = 7000;
const FUNDIDO_MS = 1400;

function Capa({ foto, activa, escritorio }: { foto: (typeof FOTOS)[number]; activa: boolean; escritorio: boolean }) {
  const opacidad = useSharedValue(activa ? 1 : 0);
  useEffect(() => {
    opacidad.set(withTiming(activa ? 1 : 0, { duration: quieto ? 0 : FUNDIDO_MS, easing: Easing.inOut(Easing.quad) }));
  }, [activa, opacidad]);
  const estilo = useAnimatedStyle(() => ({ opacity: opacidad.value }));
  const caja: ImageStyle = { position: 'absolute', left: 0, right: 0, bottom: 0, top: escritorio ? 0 : (foto.subir as `${number}%`) };
  return (
    <Animated.View style={[StyleSheet.absoluteFill, estilo]} pointerEvents="none">
      <Image
        source={foto.fuente}
        style={caja}
        contentFit="cover"
        contentPosition={escritorio ? (foto.foco as never) : 'top'}
        transition={0}
      />
    </Animated.View>
  );
}

// Las dos fotos, alternándose, con un acercamiento muy lento.
export function FotosAcceso({ escritorio = false }: { escritorio?: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % FOTOS.length), CADA_MS);
    return () => clearInterval(id);
  }, []);
  const zoom = useSharedValue(1);
  useEffect(() => {
    if (quieto) return;
    zoom.value = withRepeat(withTiming(1.08, { duration: 16000, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [zoom]);
  const estiloZoom = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, estiloZoom]} pointerEvents="none">
      {FOTOS.map((f, n) => <Capa key={n} foto={f} activa={n === i} escritorio={escritorio} />)}
    </Animated.View>
  );
}

const COLORES: ColoresLineup = {
  texto: '#FFFFFF', secundario: 'rgba(255,255,255,0.62)', acento: '#D4B5FF', vivo: '#FFC83D', onVivo: '#1A1020',
  separador: 'rgba(255,255,255,0.14)', miniatura: 'rgba(255,255,255,0.1)',
};

const PUNTOS = [
  { icono: 'entrada', clave: 'p1' },
  CHAT_ACTIVO ? { icono: 'canal' as const, clave: 'p2' as const } : { icono: 'mapa' as const, clave: 'p2Web' as const },
  { icono: 'grupo', clave: 'p3' },
] as const;

// La mitad izquierda en el computador: fotos, logo, lema y la noche de hoy en la ciudad.
function Vitrina() {
  const { t } = useTranslation('auth');
  const ciudad = useCiudad();
  const { destacados, total, ahora } = useEstaNoche(ciudad.id, 3);
  return (
    <View style={s.vitrina}>
      <FotosAcceso escritorio />
      <LinearGradient
        colors={['rgba(10,5,14,0.35)', 'rgba(10,5,14,0.05)', 'rgba(10,5,14,0.7)', 'rgba(10,5,14,0.96)']}
        locations={[0, 0.3, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={s.vitrinaContenido}>
        <View style={{ gap: 10 }}>
          <Logo alto={64} variante="sobreFoto" />
          <TextoAuth style={s.lema}>{t('metodo.lema')}</TextoAuth>
        </View>

        <View style={s.filaInferior}>
          {destacados?.length ? (
            <Animated.View entering={FadeIn.duration(400)} style={s.noche}>
              <View style={s.nocheCabeza}>
                <TextoAuth style={s.nocheTitulo}>{t('bienvenida.estaNoche')} {ciudad.nombre}</TextoAuth>
                {total > destacados.length ? <TextoAuth style={s.nocheCuenta}>{t('bienvenida.verAgenda', { count: total })}</TextoAuth> : null}
              </View>
              <LineupNoche eventos={destacados} ahora={ahora} colores={COLORES} retraso={80} />
            </Animated.View>
          ) : <View style={{ flex: 1 }} />}

          <View style={s.puntos}>
            {PUNTOS.map((p) => (
              <View key={p.clave} style={s.punto}>
                <View style={s.puntoIcono}><IconoBora nombre={p.icono} tamano={18} color="#FFFFFF" /></View>
                <TextoAuth style={s.puntoTexto}>{t(`bienvenida.${p.clave}`)}</TextoAuth>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

// Pantalla dividida del computador. El formulario (children) va a la derecha, centrado en alto.
export function AccesoEscritorio({ children }: { children: ReactNode }) {
  return (
    <View style={s.pantalla}>
      <Vitrina />
      <View style={s.lado}>
        <ScrollView contentContainerStyle={s.ladoScroll} keyboardShouldPersistTaps="handled">
          <View style={s.formulario}>{children}</View>
        </ScrollView>
      </View>
      <BotonVolver />
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, flexDirection: 'row', backgroundColor: '#0A050E' },
  vitrina: { flex: 1, overflow: 'hidden', backgroundColor: '#000' },
  vitrinaContenido: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 56, paddingTop: 88, paddingBottom: 48 },
  lema: { fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.6, color: '#FFFFFF', maxWidth: 420 },
  filaInferior: { flexDirection: 'row', alignItems: 'flex-end', gap: 40 },
  noche: {
    flex: 1, maxWidth: 520, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 4, borderRadius: 8,
    backgroundColor: 'rgba(14,8,20,0.62)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.16)',
    backdropFilter: 'blur(14px)',
  } as ViewStyle,
  nocheCabeza: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 4 },
  nocheTitulo: { fontSize: 13, fontWeight: '800', color: '#FFC83D' },
  nocheCuenta: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.6)' },
  puntos: { width: 260, gap: 14, paddingBottom: 6 },
  punto: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  puntoIcono: { width: 36, height: 36, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  puntoTexto: { flex: 1, fontSize: 14, lineHeight: 19, fontWeight: '600', color: 'rgba(255,255,255,0.9)' },
  lado: { width: 520, flexShrink: 0, backgroundColor: '#0A050E', borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: 'rgba(255,255,255,0.1)' },
  ladoScroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 56 },
  formulario: { width: '100%', maxWidth: 400, alignSelf: 'center', paddingHorizontal: 24, gap: 28 },
});
