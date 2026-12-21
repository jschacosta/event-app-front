import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BotonAuth, Campo, EMAIL_VALIDO, Enlace, GrupoVidrio, MensajeError, PASSWORD_VALIDA, PantallaFormulario, TextoAuth } from '@/components/formulario';
import { ConGoogle } from '@/components/con-google';
import { FOTOS_INTRO } from '@/components/intro/escenas';
import { useSesion } from '@/context/sesion';
import { ApiError } from '@/lib/api';

export default function RegistroScreen() {
  const { t } = useTranslation('auth');
  const { registrar } = useSesion();
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // El correo ya tiene cuenta: en vez de crear, se ofrece entrar con ese correo.
  const [existe, setExiste] = useState(false);
  const irAEntrar = () => router.replace({ pathname: '/auth/entrar', params: { email: email.trim().toLowerCase() } });

  const crear = async () => {
    if (!nombre.trim() || !apellido.trim() || !email.trim() || !password) return setError(t('errores.faltanDatos'));
    if (!EMAIL_VALIDO.test(email.trim())) return setError(t('errores.emailInvalido'));
    if (!PASSWORD_VALIDA.test(password)) return setError(t('errores.passwordDebil'));
    setError(null);
    setOcupado(true);
    try {
      await registrar({ nombre: nombre.trim(), apellido: apellido.trim(), email, password });
      router.push({ pathname: '/auth/verificar', params: { email: email.trim().toLowerCase() } });
    } catch (e) {
      if (e instanceof ApiError && e.codigo === 'EMAIL_EN_USO') {
        setExiste(true);
        setError(t('registro.cuentaExiste'));
      } else {
        setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      setOcupado(false);
    }
  };

  return (
    <PantallaFormulario foto={FOTOS_INTRO.noche} titulo={t('registro.titulo')}>
      <GrupoVidrio>
        <Campo etiqueta={t('campos.nombre')} value={nombre} onChangeText={setNombre} autoCapitalize="words" textContentType="givenName" autoComplete="given-name" />
        <Campo etiqueta={t('campos.apellido')} value={apellido} onChangeText={setApellido} autoCapitalize="words" textContentType="familyName" autoComplete="family-name" />
      </GrupoVidrio>
      <GrupoVidrio pie={t('campos.passwordAyuda')}>
        <Campo
          etiqueta={t('campos.email')} value={email} onChangeText={(v) => { setEmail(v); setExiste(false); }} placeholder={t('campos.emailPlaceholder')}
          keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" autoComplete="email"
        />
        <Campo
          etiqueta={t('campos.password')} value={password} onChangeText={setPassword} secreto
          autoCapitalize="none" textContentType="newPassword" autoComplete="new-password" onSubmitEditing={crear}
        />
      </GrupoVidrio>
      <MensajeError texto={error} />
      {existe
        ? <BotonAuth variante="principal" texto={t('registro.irAEntrar')} onPress={irAEntrar} />
        : <BotonAuth variante="principal" texto={t('registro.crear')} onPress={crear} ocupado={ocupado} />}
      <ConGoogle />
      <Enlace pregunta={t('registro.yaTienes')} accion={t('registro.entra')} onPress={() => router.replace('/auth/entrar')} />
    </PantallaFormulario>
  );
}
