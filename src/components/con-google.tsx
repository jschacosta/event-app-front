import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { BotonAuth, MensajeError, TextoAuth } from '@/components/formulario';
import { useSesion } from '@/context/sesion';
import { avisar } from '@/lib/avisos';
import { esCancelacion, googleDisponible } from '@/lib/login';

// «o» + Continuar con Google, para las pantallas de crear cuenta y entrar con correo.
// Google crea la cuenta si no existe, así que sirve para las dos.
export function ConGoogle() {
  const { t } = useTranslation('auth');
  const { entrarConGoogle } = useSesion();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const google = async () => {
    if (!googleDisponible) return avisar('Bora', t('metodo.googleNoDisponible'));
    setError(null);
    setOcupado(true);
    try { await entrarConGoogle(); } catch (e) { if (!esCancelacion(e)) setError(e instanceof Error ? e.message : String(e)); } finally { setOcupado(false); }
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={s.separador}>
        <View style={s.linea} />
        <TextoAuth suave style={{ fontSize: 13 }}>{t('metodo.o')}</TextoAuth>
        <View style={s.linea} />
      </View>
      <BotonAuth variante="google" texto={t('metodo.google')} onPress={google} ocupado={ocupado} />
      <MensajeError texto={error} />
    </View>
  );
}

const s = StyleSheet.create({
  separador: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linea: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.25)' },
});
