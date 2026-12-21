import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccesoEscritorio, FotosAcceso } from '@/components/auth-showcase';
import { BotonAuth, BotonVolver, Enlace, MensajeError, TextoAuth } from '@/components/formulario';
import { Logo } from '@/components/logo';
import { fuenteWeb } from '@/components/ui';
import { useSesion } from '@/context/sesion';
import { useLayoutMode } from '@/lib/desktop';
import { appleDisponible, esCancelacion, googleDisponible } from '@/lib/login';
import { avisar as avisarConHoja } from '@/lib/avisos';

// Acceso rápido con un alias (solo contra un servidor de desarrollo): en Expo y en el APK de prueba.
const ACCESO_PRUEBA = __DEV__ || process.env.EXPO_PUBLIC_ACCESO_PRUEBA === '1';

function avisar(texto: string) {
  avisarConHoja('Bora', texto);
}

// Elegir cómo entrar: Apple (solo en la app), Google o correo.
export default function MetodoScreen() {
  const { t } = useTranslation('auth');
  const insets = useSafeAreaInsets();
  const { entrarConApple, entrarConGoogle, entrarDev } = useSesion();
  const [hayApple, setHayApple] = useState(false);
  const [ocupado, setOcupado] = useState<'apple' | 'google' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [alias, setAlias] = useState('');
  const escritorio = useLayoutMode() === 'desktop';

  useEffect(() => { appleDisponible().then(setHayApple); }, []);

  const conCarga = (cual: 'apple' | 'google', fn: () => Promise<void>) => async () => {
    setError(null);
    setOcupado(cual);
    try { await fn(); } catch (e) { if (!esCancelacion(e)) setError(e instanceof Error ? e.message : String(e)); } finally { setOcupado(null); }
  };

  const apple = hayApple ? conCarga('apple', entrarConApple) : () => avisar(t('metodo.appleNoDisponible'));
  const google = googleDisponible ? conCarga('google', entrarConGoogle) : () => avisar(t('metodo.googleNoDisponible'));

  // Botones para entrar, enlace a «ya tienes cuenta», términos y el acceso de prueba (lo mismo en teléfono y computador).
  const opciones = (
    <>
      <Animated.View entering={FadeInDown.delay(150).duration(500)} style={{ gap: 12 }}>
        {/* En la web no se ofrece Apple: solo Google y correo. */}
        {Platform.OS !== 'web' ? <BotonAuth variante="apple" texto={t('metodo.apple')} onPress={apple} ocupado={ocupado === 'apple'} /> : null}
        <BotonAuth variante="google" texto={t('metodo.google')} onPress={google} ocupado={ocupado === 'google'} />
        <BotonAuth variante="correo" texto={t('metodo.email')} onPress={() => router.push('/auth/registro')} />
        <MensajeError texto={error} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(300).duration(500)} style={{ gap: 14, marginTop: 18 }}>
        <Enlace pregunta={t('registro.yaTienes')} accion={t('registro.entra')} onPress={() => router.push('/auth/entrar')} />
        <TextoAuth style={s.terminos}>{t('metodo.terminos')}</TextoAuth>
        {ACCESO_PRUEBA && (
          <View style={s.dev}>
            <TextInput
              value={alias}
              onChangeText={setAlias}
              placeholder={t('perfil.loginPrueba')}
              placeholderTextColor="rgba(255,255,255,0.35)"
              autoCapitalize="words"
              keyboardAppearance="dark"
              style={[s.inputDev, { fontFamily: fuenteWeb }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
              onSubmitEditing={() => alias.trim() && entrarDev(alias.trim()).catch((e) => setError(String(e?.message ?? e)))}
            />
            <Pressable onPress={() => alias.trim() && entrarDev(alias.trim()).catch((e) => setError(String(e?.message ?? e)))} hitSlop={8}>
              <TextoAuth style={{ color: '#fff', fontWeight: '600', fontSize: 13 }}>DEV</TextoAuth>
            </Pressable>
          </View>
        )}
      </Animated.View>
    </>
  );

  if (escritorio) {
    return (
      <AccesoEscritorio>
        <StatusBar style="light" />
        <View style={{ gap: 8 }}>
          <TextoAuth style={s.tituloEscritorio}>{t('metodo.titulo')}</TextoAuth>
          <TextoAuth suave style={{ fontSize: 17, lineHeight: 23 }}>{t('metodo.texto')}</TextoAuth>
        </View>
        <View>{opciones}</View>
      </AccesoEscritorio>
    );
  }

  return (
    <View style={s.pantalla}>
      <StatusBar style="light" />
      <FotosAcceso />
      <LinearGradient colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0.1)', 'rgba(0,0,0,0.88)', '#000']} locations={[0, 0.4, 0.68, 0.84]} style={StyleSheet.absoluteFill} />

      <View style={[s.contenido, { paddingTop: insets.top + 70, paddingBottom: insets.bottom + 20 }]}>
        <Animated.View entering={FadeIn.duration(700)} style={{ gap: 6 }}>
          <Logo alto={58} variante="sobreFoto" />
          <TextoAuth style={s.lema}>{t('metodo.lema')}</TextoAuth>
        </Animated.View>

        <View style={{ flex: 1 }} />

        {opciones}
      </View>
      <BotonVolver />
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: '#000', overflow: 'hidden' },
  tituloEscritorio: { fontSize: 40, lineHeight: 46, fontWeight: '800', letterSpacing: -0.9 },
  contenido: { flex: 1, paddingHorizontal: 24, width: '100%', maxWidth: 480, alignSelf: 'center' },
  lema: { fontSize: 22, lineHeight: 28, fontWeight: '600', letterSpacing: -0.4, color: 'rgba(255,255,255,0.88)', maxWidth: 280 },
  terminos: { fontSize: 12, lineHeight: 16, color: 'rgba(255,255,255,0.45)', textAlign: 'center', paddingHorizontal: 12 },
  dev: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.15)', borderStyle: 'dashed', paddingHorizontal: 14, height: 40 },
  inputDev: { flex: 1, color: '#fff', fontSize: 14 },
});
