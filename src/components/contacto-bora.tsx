// "¿Hablamos?" de la pantalla Perfil: escribirle al equipo, sugerir un evento que falta y el
// Instagram de Rio Diferente (Bora es un proyecto suyo). Los formularios van al servidor
// (/api/contacto), que valida, limita los envíos y escapa todo antes de mandarlo a bora@riodiferente.com.
// Aquí se valida lo básico para avisar antes de enviar; la protección de verdad está en el servidor.
import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { BotonPrincipal, fuenteWeb, Grupo, Icono, Pildora, Texto } from '@/components/ui';
import { useSesion } from '@/context/sesion';
import { useTheme } from '@/hooks/use-theme';
import { api, ApiError } from '@/lib/api';
import { useCiudad } from '@/lib/ciudades';
import { openExternalLink } from '@/lib/open-link';

export const INSTAGRAM_RD = 'https://www.instagram.com/riodiferente/';
export const CORREO_BORA = 'bora@riodiferente.com';
export const LOGO_RD = require('@/assets/images/riodiferente.png');

const MOTIVOS = ['duda', 'idea', 'problema', 'alianza', 'otro'] as const;
export type Motivo = (typeof MOTIVOS)[number];
type Formulario = 'mensaje' | 'evento';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ENLACE = /^https?:\/\/[^\s]+\.[^\s]+$/i;
const sinBorde = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

// El tucán de Rio Diferente, del color del texto (se ve en tema claro y oscuro).
export function LogoRioDiferente({ alto = 28, color }: { alto?: number; color?: string }) {
  const t = useTheme();
  return <Image source={LOGO_RD} style={{ width: alto * 0.93, height: alto }} contentFit="contain" tintColor={color ?? t.text} accessibilityLabel="Rio Diferente" />;
}

function FilaContacto({ icono, titulo, detalle, onPress, enlace }: {
  icono: React.ReactNode; titulo: string; detalle: string; onPress: () => void; enlace?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole={enlace ? 'link' : 'button'}
      style={({ pressed }) => [styles.fila, pressed && { backgroundColor: t.backgroundSelected }]}>
      <View style={[styles.filaIcono, { backgroundColor: t.accentSoft }]}>{icono}</View>
      <View style={{ flex: 1, gap: 1 }}>
        <Texto v="cuerpoFuerte">{titulo}</Texto>
        <Texto v="pie" secundario numberOfLines={2}>{detalle}</Texto>
      </View>
      <Icono nombre={enlace ? 'arrow.up.right' : 'chevron.right'} tamano={13} color={t.chevron} peso="semibold" />
    </Pressable>
  );
}

export function HablaConNosotros() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const [abierto, setAbierto] = useState<Formulario | null>(null);
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 2 }}>
        <Texto v="seccion">{tr('contacto.titulo')}</Texto>
        <Texto v="detalle" secundario>{tr('contacto.subtitulo')}</Texto>
      </View>
      <Grupo>
        <FilaContacto icono={<Icono nombre="bubble.left.and.bubble.right" tamano={18} color={t.accentSoftText} />}
          titulo={tr('contacto.escribenos')} detalle={tr('contacto.escribenosDetalle')} onPress={() => setAbierto('mensaje')} />
        <FilaContacto icono={<Icono nombre="calendar" tamano={18} color={t.accentSoftText} />}
          titulo={tr('contacto.sugerir')} detalle={tr('contacto.sugerirDetalle')} onPress={() => setAbierto('evento')} />
        <FilaContacto icono={<LogoRioDiferente alto={20} color={t.accentSoftText} />} enlace
          titulo={tr('contacto.instagram')} detalle="@riodiferente" onPress={() => openExternalLink(INSTAGRAM_RD)} />
      </Grupo>
      <View style={styles.firma}>
        <Texto v="pie" secundario style={{ flex: 1 }}>
          {tr('contacto.firma')}{' '}
          <Texto v="pie" style={{ color: t.accentText, fontWeight: '600' }} onPress={() => openExternalLink(`mailto:${CORREO_BORA}`)}>{CORREO_BORA}</Texto>
        </Texto>
      </View>
      <HojaContacto tipo={abierto} onCerrar={() => setAbierto(null)} />
    </View>
  );
}

function Campo({ etiqueta, valor, onCambio, placeholder, max, largo, teclado, opcional }: {
  etiqueta: string; valor: string; onCambio: (v: string) => void; placeholder?: string; max: number;
  largo?: boolean; teclado?: 'email-address' | 'url'; opcional?: boolean;
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  return (
    <View style={{ gap: 6 }}>
      <Texto v="grupo" secundario>{etiqueta}{opcional ? <Texto v="grupo" secundario style={{ fontWeight: '400' }}>{`  ${tr('contacto.opcional')}`}</Texto> : null}</Texto>
      <TextInput
        value={valor}
        onChangeText={onCambio}
        placeholder={placeholder}
        placeholderTextColor={t.textSecondary}
        maxLength={max}
        multiline={largo}
        keyboardType={teclado ?? 'default'}
        autoCapitalize={teclado ? 'none' : 'sentences'}
        autoCorrect={!teclado}
        style={[styles.campo, largo && styles.campoLargo, { color: t.text, backgroundColor: t.backgroundElement, fontFamily: fuenteWeb }, sinBorde]}
      />
    </View>
  );
}

export function HojaContacto({ tipo, onCerrar, motivoInicial = 'duda' }: { tipo: Formulario | null; onCerrar: () => void; motivoInicial?: Motivo }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const { token, usuario } = useSesion();
  const ciudad = useCiudad();
  // Desde «Escribir a soporte» parte con el motivo «Problema».
  const [motivo, setMotivo] = useState<Motivo>(motivoInicial);
  const [mensaje, setMensaje] = useState('');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState('');
  const [lugar, setLugar] = useState('');
  const [enlace, setEnlace] = useState('');
  const [detalle, setDetalle] = useState('');
  const [sitio, setSitio] = useState(''); // campo trampa para bots: invisible para las personas
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);

  const cerrar = () => {
    onCerrar();
    if (listo) {
      setListo(false); setMensaje(''); setTitulo(''); setFecha(''); setLugar(''); setEnlace(''); setDetalle('');
    }
    setError(null);
  };

  const validar = (): string | null => {
    if (!usuario && email.trim() && !EMAIL.test(email.trim())) return tr('contacto.errores.email');
    if (tipo === 'mensaje' && mensaje.trim().length < 10) return tr('contacto.errores.mensaje');
    if (tipo === 'evento' && titulo.trim().length < 2) return tr('contacto.errores.titulo');
    if (tipo === 'evento' && enlace.trim() && !ENLACE.test(enlace.trim())) return tr('contacto.errores.enlace');
    return null;
  };

  const enviar = async () => {
    const problema = validar();
    if (problema) return setError(problema);
    setError(null);
    setEnviando(true);
    const quien = usuario ? {} : { nombre: nombre.trim(), email: email.trim() };
    const body = tipo === 'mensaje'
      ? { ...quien, sitio, motivo, mensaje: mensaje.trim() }
      : { ...quien, sitio, titulo: titulo.trim(), fecha: fecha.trim(), lugar: lugar.trim(), ciudad: ciudad.nombre, enlace: enlace.trim(), detalle: detalle.trim() };
    try {
      await api(`/contacto/${tipo}`, { metodo: 'POST', body, token });
      setListo(true);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429 ? tr('contacto.errores.muchos') : e instanceof Error ? e.message : tr('contacto.errores.general'));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal visible={tipo !== null} transparent animationType="fade" onRequestClose={cerrar}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fondo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={cerrar} accessibilityLabel={tr('contacto.cerrar')} />
        <View style={[styles.hoja, { backgroundColor: t.background, borderColor: t.separator }]}>
          <View style={styles.cabeza}>
            <Texto v="titulo" style={{ flex: 1 }}>{tipo === 'evento' ? tr('contacto.sugerir') : tr('contacto.escribenos')}</Texto>
            <Pressable onPress={cerrar} accessibilityRole="button" accessibilityLabel={tr('contacto.cerrar')} hitSlop={10}
              style={({ pressed }) => [styles.cerrar, { backgroundColor: t.backgroundElement }, pressed && { opacity: 0.6 }]}>
              <Icono nombre="xmark" tamano={14} color={t.text} peso="bold" />
            </Pressable>
          </View>

          {listo ? (
            <View style={styles.gracias}>
              <View style={[styles.graciasIcono, { backgroundColor: t.accent }]}>
                <Icono nombre="checkmark" tamano={26} color={t.onAccent} peso="bold" />
              </View>
              <Texto v="seccion" style={{ textAlign: 'center' }}>{tr('contacto.gracias')}</Texto>
              <Texto secundario style={{ textAlign: 'center' }}>
                {tipo === 'evento' ? tr('contacto.graciasEvento') : usuario?.email || email.trim() ? tr('contacto.graciasMensaje') : tr('contacto.graciasSinCorreo')}
              </Texto>
              <View style={{ alignSelf: 'stretch', marginTop: 8 }}><BotonPrincipal texto={tr('contacto.listo')} onPress={cerrar} /></View>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.cuerpo} keyboardShouldPersistTaps="handled">
              {tipo === 'mensaje' ? (
                <>
                  <View style={{ gap: 8 }}>
                    <Texto v="grupo" secundario>{tr('contacto.motivo')}</Texto>
                    <View style={styles.motivos}>
                      {MOTIVOS.map((m) => <Pildora key={m} texto={tr(`contacto.motivos.${m}`)} activa={motivo === m} onPress={() => setMotivo(m)} />)}
                    </View>
                  </View>
                  <Campo etiqueta={tr('contacto.mensaje')} valor={mensaje} onCambio={setMensaje} placeholder={tr('contacto.mensajeEjemplo')} max={2000} largo />
                </>
              ) : (
                <>
                  <Campo etiqueta={tr('contacto.evento')} valor={titulo} onCambio={setTitulo} placeholder={tr('contacto.eventoEjemplo')} max={120} />
                  <View style={styles.dosCampos}>
                    <View style={{ flex: 1 }}><Campo etiqueta={tr('contacto.fecha')} valor={fecha} onCambio={setFecha} placeholder={tr('contacto.fechaEjemplo')} max={60} opcional /></View>
                    <View style={{ flex: 1 }}><Campo etiqueta={tr('contacto.lugar')} valor={lugar} onCambio={setLugar} placeholder={tr('contacto.lugarEjemplo')} max={120} opcional /></View>
                  </View>
                  <Campo etiqueta={tr('contacto.enlace')} valor={enlace} onCambio={setEnlace} placeholder="https://instagram.com/…" max={500} teclado="url" opcional />
                  <Campo etiqueta={tr('contacto.detalle')} valor={detalle} onCambio={setDetalle} placeholder={tr('contacto.detalleEjemplo')} max={1000} largo opcional />
                </>
              )}

              {usuario ? (
                <Texto v="pie" secundario>{usuario.email ? tr('contacto.respondemosA', { email: usuario.email }) : tr('contacto.conCuenta')}</Texto>
              ) : (
                <View style={styles.dosCampos}>
                  <View style={{ flex: 1 }}><Campo etiqueta={tr('contacto.nombre')} valor={nombre} onCambio={setNombre} max={80} opcional /></View>
                  <View style={{ flex: 1 }}><Campo etiqueta={tr('contacto.email')} valor={email} onCambio={setEmail} placeholder={tr('contacto.emailEjemplo')} max={254} teclado="email-address" opcional /></View>
                </View>
              )}

              {Platform.OS === 'web' ? (
                <View style={styles.trampa} aria-hidden>
                  <TextInput value={sitio} onChangeText={setSitio} autoComplete="off" tabIndex={-1} />
                </View>
              ) : null}

              {error ? <Texto v="detalle" style={{ color: t.danger }}>{error}</Texto> : null}
              <BotonPrincipal texto={tr('contacto.enviar')} onPress={enviar} ocupado={enviando} />
              <Texto v="mini" secundario style={{ textAlign: 'center' }}>{tr('contacto.privacidad')}</Texto>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 64 },
  filaIcono: { width: 38, height: 38, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  firma: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  fondo: { flex: 1, backgroundColor: 'rgba(8,4,12,0.6)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  hoja: { width: '100%', maxWidth: 520, maxHeight: '92%', borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 6 },
  cerrar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  cuerpo: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 22, gap: 16 },
  motivos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  campo: { minHeight: 46, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16 },
  campoLargo: { minHeight: 120, textAlignVertical: 'top' },
  dosCampos: { flexDirection: 'row', gap: 10 },
  trampa: { position: 'absolute', left: -9999, top: 0, width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  gracias: { alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingTop: 18, paddingBottom: 26 },
  graciasIcono: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
});
