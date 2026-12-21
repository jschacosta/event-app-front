// Perfil como un pase: la foto es el afiche, debajo la estadía en Rio, las cifras, los planes y los viajes.
// En el computador, dos columnas: el pase fijo a la izquierda y las pestañas Perfil | Ajustes a la derecha.
import { Cargando } from '@/components/cargando';
import { COLUMN_WIDTH, useLayoutMode } from '@/lib/desktop';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, ZoomIn, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bandera, Banderas } from '@/components/bandera';
import { LineupNoche, useEstaNoche, type ColoresLineup } from '@/components/esta-noche';
import { IconoBora } from '@/components/iconos-bora';
import { Logo } from '@/components/logo';
import { MisPlanes } from '@/components/mis-planes';
import { HablaConNosotros } from '@/components/contacto-bora';
import { GrupoCuenta, GrupoLegal, GrupoNotificaciones, GrupoPrivacidad } from '@/components/ajustes';
import { Grupo, Icono, Texto } from '@/components/ui';
import { BottomTabInset, FuenteTitulo } from '@/constants/theme';
import { useSesion } from '@/context/sesion';
import { useTheme } from '@/hooks/use-theme';
import type { Usuario } from '@/lib/api';
import { cambiarApariencia, useApariencia, type Apariencia } from '@/lib/apariencia';
import { cambiarIdioma, IDIOMAS_APP } from '@/lib/i18n';
import { nombreInteres } from '@/lib/intereses';
import { nombreIdioma, nombrePais } from '@/lib/paises';
import { CIUDADES, useCiudad } from '@/lib/ciudades';
import { CHAT_ACTIVO } from '@/lib/funciones';
import { diaCorto, fechaSinAnio, hora } from '@/lib/fechas';
import { usePlanes } from '@/lib/planes';
import { otaActual, versionApp } from '@/lib/version';

const entrada = (i: number) => FadeInDown.duration(420).delay(60 * i).easing(Easing.out(Easing.cubic));

// Botón que se hunde un poco al tocarlo, como en iOS.
// `ancho`: el botón ocupa su parte de la fila (flex: 1), como Editar perfil o las fotos de viaje.
function Tocable({ onPress, children, style, etiqueta, ancho }: { onPress: () => void; children: ReactNode; style?: object; etiqueta?: string; ancho?: boolean }) {
  const escala = useSharedValue(1);
  const animado = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      style={ancho ? { flex: 1 } : undefined}
      onPressIn={() => { escala.set(withTiming(0.96, { duration: 220, easing: Easing.out(Easing.cubic) })); }}
      onPressOut={() => { escala.set(withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) })); }}>
      <Animated.View style={[style, animado]}>{children}</Animated.View>
    </Pressable>
  );
}

// ---------- Apariencia: tres mini pantallas como en Ajustes del iPhone ----------
function MiniPantalla({ oscura }: { oscura: boolean }) {
  const fondo = oscura ? '#000000' : '#FFFFFF';
  const barra = oscura ? '#2C2C2E' : '#E5E5EA';
  const tarjeta = oscura ? '#1C1C1E' : '#F2F2F7';
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: fondo, padding: 8, gap: 5 }]}>
      <View style={{ width: '55%', height: 6, borderRadius: 3, backgroundColor: oscura ? '#FFFFFF' : '#000000', opacity: 0.85, marginTop: 6 }} />
      <View style={{ height: 34, borderRadius: 6, backgroundColor: tarjeta, marginTop: 4 }} />
      <View style={{ width: '80%', height: 4, borderRadius: 2, backgroundColor: barra }} />
      <View style={{ width: '60%', height: 4, borderRadius: 2, backgroundColor: barra }} />
      <View style={{ height: 22, borderRadius: 6, backgroundColor: tarjeta, marginTop: 2 }} />
    </View>
  );
}

function OpcionApariencia({ id, texto, activa }: { id: Apariencia; texto: string; activa: boolean }) {
  const t = useTheme();
  const progreso = useSharedValue(activa ? 1 : 0);
  useEffect(() => {
    progreso.set(withTiming(activa ? 1 : 0, { duration: 220, easing: Easing.out(Easing.cubic) }));
  }, [activa, progreso]);
  const telefono = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(progreso.value, [0, 1], [0.94, 1]) }],
    borderColor: t.text,
    borderWidth: 2,
  }));
  const aro = useAnimatedStyle(() => ({ opacity: progreso.value, transform: [{ scale: interpolate(progreso.value, [0, 1], [0.4, 1]) }] }));

  return (
    <Pressable onPress={() => cambiarApariencia(id)} accessibilityRole="radio" accessibilityState={{ checked: activa }} style={styles.opcionApariencia}>
      <Animated.View style={[styles.telefono, telefono, !activa && { borderColor: t.separator }]}>
        {id === 'sistema' ? (
          <>
            <MiniPantalla oscura={false} />
            <View style={[StyleSheet.absoluteFill, { left: '50%', overflow: 'hidden' }]}>
              <View style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: '200%' }}>
                <MiniPantalla oscura />
              </View>
            </View>
          </>
        ) : (
          <MiniPantalla oscura={id === 'oscuro'} />
        )}
      </Animated.View>
      <Texto v="detalle" style={{ fontWeight: activa ? '600' : '400' }}>{texto}</Texto>
      <View style={[styles.circulo, { borderColor: activa ? t.accent : t.chevron }]}>
        <Animated.View style={[styles.circuloRelleno, { backgroundColor: t.accent }, aro]}>
          <Icono nombre="checkmark" tamano={11} color={t.background} peso="bold" />
        </Animated.View>
      </View>
    </Pressable>
  );
}

function SelectorApariencia() {
  const { t } = useTranslation('auth');
  const tema = useTheme();
  const actual = useApariencia();
  const opciones: Apariencia[] = ['sistema', 'claro', 'oscuro'];
  return (
    <View style={{ gap: 6 }}>
      <Texto v="grupo" secundario style={{ paddingHorizontal: 16 }}>{t('perfil.apariencia')}</Texto>
      <View style={[styles.apariencia, { backgroundColor: tema.card }]}>
        {opciones.map((id) => <OpcionApariencia key={id} id={id} texto={t(`perfil.tema.${id}`)} activa={actual === id} />)}
      </View>
    </View>
  );
}

// ---------- Idioma: lista con check, como en iOS ----------
function SelectorIdioma() {
  const { t, i18n } = useTranslation('auth');
  const tema = useTheme();
  return (
    <Grupo titulo={t('perfil.idiomaApp')}>
      {IDIOMAS_APP.map((l) => {
        const activo = i18n.language === l.codigo;
        return (
          <Pressable
            key={l.codigo}
            onPress={() => cambiarIdioma(l.codigo)}
            accessibilityRole="radio"
            accessibilityState={{ checked: activo }}
            style={({ pressed }) => [styles.filaIdioma, pressed && { backgroundColor: tema.backgroundSelected }]}>
            <View style={{ flex: 1 }}>
              <Texto>{l.nombre}</Texto>
              {t(`idiomas.${l.codigo}`) !== l.nombre && <Texto v="pie" secundario>{t(`idiomas.${l.codigo}`)}</Texto>}
            </View>
            {activo && (
              <Animated.View key={i18n.language} entering={ZoomIn.duration(200).easing(Easing.out(Easing.cubic))}>
                <Icono nombre="checkmark" tamano={17} color={tema.text} peso="semibold" />
              </Animated.View>
            )}
          </Pressable>
        );
      })}
    </Grupo>
  );
}

function PieApp() {
  const { t } = useTranslation('auth');
  return (
    <View style={{ gap: 6 }}>
      <Texto v="pie" secundario style={{ textAlign: 'center' }}>{t('perfil.pieApp')}</Texto>
      <VersionInstalada />
    </View>
  );
}

// Versión instalada y fecha de la última OTA que llegó a este teléfono; al mantener apretado se ve su código.
function VersionInstalada() {
  const { t } = useTranslation();
  const [verCodigo, setVerCodigo] = useState(false);
  if (Platform.OS === 'web') return null;
  const ota = otaActual();
  const linea = ota
    ? t('version.instaladaOta', { v: versionApp(), dia: diaCorto(ota.fecha), hora: hora(ota.fecha) })
    : t('version.instalada', { v: versionApp() });
  return (
    <Pressable onLongPress={() => ota && setVerCodigo((x) => !x)} hitSlop={8} accessibilityRole="text">
      <Texto v="pie" secundario style={{ textAlign: 'center', fontSize: 11, opacity: 0.7 }}>
        {verCodigo && ota ? t('version.codigo', { id: ota.id }) : linea}
      </Texto>
    </Pressable>
  );
}

// ---------- Sin cuenta ----------
// Lo mismo que la bienvenida, en los colores del tema: qué pasa esta noche en tu ciudad (eventos reales,
// con quién va), lo que se desbloquea con la cuenta y, abajo, los ajustes que no la necesitan.
// En la web no hay chat: en vez del canal se cuenta lo del mapa.
const PUNTOS_SIN_CUENTA = [
  { icono: 'entrada', clave: 'p1' },
  CHAT_ACTIVO ? { icono: 'canal' as const, clave: 'p2' as const } : { icono: 'mapa' as const, clave: 'p2Web' as const },
  { icono: 'grupo', clave: 'p3' },
] as const;

// En el computador el logo ya está en el menú lateral: `logo` en false lo omite.
function Invitacion({ titulo = 46, logo = true }: { titulo?: number; logo?: boolean }) {
  const { t } = useTranslation('auth');
  const tema = useTheme();
  const ciudad = useCiudad();
  const { destacados, total, ahora } = useEstaNoche(ciudad.id, 3);
  const colores: ColoresLineup = {
    texto: tema.text, secundario: tema.textSecondary, acento: tema.accentText, vivo: tema.sun, onVivo: tema.onSun,
    separador: tema.separator, miniatura: tema.backgroundSelected,
  };
  return (
    <>
      <Animated.View entering={entrada(0)} style={{ gap: 18 }}>
        {logo ? <Logo alto={30} /> : null}
        <View>
          <Texto v="seccion" acento>{t('bienvenida.estaNoche')}</Texto>
          <Texto v="tituloGrande" numberOfLines={2} style={{ fontSize: titulo, lineHeight: titulo, paddingTop: 2 }}>{ciudad.nombre}</Texto>
        </View>
      </Animated.View>

      {destacados?.length ? (
        <View style={[styles.lineupSinCuenta, { backgroundColor: tema.backgroundElement }]}>
          <LineupNoche eventos={destacados} ahora={ahora} colores={colores} retraso={120} />
          {total > destacados.length ? (
            <Pressable onPress={() => router.navigate('/')} accessibilityRole="button" style={({ pressed }) => [styles.verAgenda, { borderTopColor: tema.separator }, pressed && { opacity: 0.6 }]}>
              <Texto v="detalle" style={{ fontWeight: '700', color: tema.accentText }}>{t('bienvenida.verAgenda', { count: total })}</Texto>
              <IconoBora nombre="flecha" tamano={15} color={tema.accentText} grosor={2.4} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View style={{ gap: 14 }}>
        {PUNTOS_SIN_CUENTA.map((p, i) => (
          <Animated.View key={p.clave} entering={entrada(i + 2)} style={styles.beneficio}>
            <View style={[styles.beneficioIcono, { backgroundColor: tema.accentSoft }]}>
              <IconoBora nombre={p.icono} tamano={20} color={tema.accentSoftText} />
            </View>
            <Texto style={{ flex: 1, fontWeight: '500' }}>{t(`bienvenida.${p.clave}`)}</Texto>
          </Animated.View>
        ))}
      </View>

      <View style={{ gap: 14 }}>
        <Tocable onPress={() => router.push('/auth')} style={[styles.botonCuenta, { backgroundColor: tema.accent }]}>
          <Texto v="cuerpoFuerte" style={{ color: tema.onAccent, fontWeight: '700' }}>{t('intro.crearCuenta')}</Texto>
        </Tocable>
        <Pressable onPress={() => router.push('/auth/entrar')} hitSlop={8} style={{ alignSelf: 'center' }} accessibilityRole="button">
          {({ pressed }) => (
            <Texto v="detalle" secundario style={{ opacity: pressed ? 0.5 : 1 }}>
              {t('registro.yaTienes')} <Texto v="detalle" style={{ fontWeight: '700', color: tema.accentText }}>{t('registro.entra')}</Texto>
            </Texto>
          )}
        </Pressable>
      </View>
    </>
  );
}

function SinCuenta() {
  const { t: tc } = useTranslation();
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ gap: 30, paddingTop: insets.top + 14, paddingHorizontal: 20 }}>
      <Invitacion />
      <View style={[styles.separadorAjustes, { backgroundColor: tema.separator }]} />
      <HablaConNosotros />
      <View style={[styles.separadorAjustes, { backgroundColor: tema.separator }]} />
      <View style={styles.cabezaAjustes}>
        <IconoBora nombre="ajustes" tamano={18} color={tema.textSecondary} />
        <Texto v="grupo" secundario>{tc('ajustes.titulo')}</Texto>
      </View>
      <Animated.View entering={entrada(5)} style={{ marginTop: -18 }}><SelectorApariencia /></Animated.View>
      <Animated.View entering={entrada(6)}><SelectorIdioma /></Animated.View>
      <PieApp />
    </View>
  );
}

// Computador sin cuenta: la invitación a la izquierda y los ajustes que no piden cuenta a la derecha.
function SinCuentaEscritorio() {
  const { t: tc } = useTranslation();
  return (
    <View style={styles.sinCuentaEscritorio}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 30, paddingTop: 40, paddingBottom: 48 }}>
        <Invitacion titulo={64} logo={false} />
        <HablaConNosotros />
      </ScrollView>
      <ScrollView style={{ width: 380, flexGrow: 0 }} contentContainerStyle={{ gap: 24, paddingTop: 40, paddingBottom: 48 }}>
        <Texto v="seccion">{tc('ajustes.titulo')}</Texto>
        <SelectorApariencia />
        <SelectorIdioma />
        <PieApp />
      </ScrollView>
    </View>
  );
}

// ---------- Con cuenta ----------

// Lo que falta para escribir en los canales (y para un perfil completo), como lista de pasos con check.
// Antes eran dos ceros gigantes ("0 países, 0 idiomas") y una barra con porcentaje.
function TarjetaCompletar({ usuario }: { usuario: Usuario }) {
  const t = useTheme();
  const { t: tr } = useTranslation('auth');
  const pasos = [
    { id: 'foto', listo: Boolean(usuario.foto) },
    { id: 'edad', listo: Boolean(usuario.fechaNacimiento) },
    { id: 'pais', listo: Boolean(usuario.pais) },
    { id: 'viajes', listo: usuario.fotos.length > 1 },
    { id: 'paises', listo: usuario.paisesVisitados.length > 0 },
    { id: 'idiomas', listo: usuario.idiomas.length > 0 },
  ];
  const hechos = pasos.filter((p) => p.listo).length;
  const ancho = useSharedValue(0);
  useEffect(() => {
    ancho.set(withTiming((hechos / pasos.length) * 100, { duration: 700 }));
  }, [hechos, pasos.length, ancho]);
  const relleno = useAnimatedStyle(() => ({ width: `${ancho.value}%` }));
  if (hechos === pasos.length) return null;
  // Se ven los hechos (tachados) y los 3 primeros que faltan.
  const faltan = pasos.filter((p) => !p.listo).slice(0, 3);
  const visibles = [...pasos.filter((p) => p.listo).slice(-1), ...faltan];
  return (
    <View style={[styles.completar, { backgroundColor: t.backgroundElement }]}>
      <View style={styles.completarCabeza}>
        <Texto v="cuerpoFuerte" style={{ flex: 1, fontSize: 16 }}>{usuario.perfilCompleto ? tr('perfil.completarTitulo') : tr('perfil.listoTitulo')}</Texto>
        <Texto v="detalle" style={{ fontWeight: '700', color: t.accentText }}>{tr('perfil.pasos', { hechos, total: pasos.length })}</Texto>
      </View>
      <View style={[styles.barra, { backgroundColor: t.backgroundSelected }]}>
        <Animated.View style={[styles.barraRelleno, { backgroundColor: t.accent }, relleno]} />
      </View>
      {visibles.map((p, i) => (
        <Pressable
          key={p.id}
          disabled={p.listo}
          onPress={() => router.push(p.id === 'viajes' ? '/perfil/editar' : '/onboarding')}
          style={({ pressed }) => [styles.paso, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.separator }, pressed && { opacity: 0.6 }]}>
          <View style={[styles.check, p.listo ? { backgroundColor: t.accent } : { borderWidth: 2, borderColor: t.chevron }]}>
            {p.listo ? <Icono nombre="checkmark" tamano={12} color={t.onAccent} peso="bold" /> : null}
          </View>
          <Texto v="detalle" style={[{ flex: 1 }, p.listo && { color: t.textSecondary, textDecorationLine: 'line-through' }]}>{tr(`perfil.paso.${p.id}`)}</Texto>
          {p.listo ? null : <Icono nombre="chevron.right" tamano={13} color={t.chevron} peso="semibold" />}
        </Pressable>
      ))}
    </View>
  );
}

// Ajustes en su propia hoja (antes estaban mezclados con el perfil en una sola pantalla larga).
function HojaAjustes({ visible, usuario, onCerrar }: { visible: boolean; usuario: Usuario | null; onCerrar: () => void }) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCerrar}>
      <SafeAreaProvider>
        <ContenidoAjustes usuario={usuario} onCerrar={onCerrar} />
      </SafeAreaProvider>
    </Modal>
  );
}

function ContenidoAjustes({ usuario, onCerrar }: { usuario: Usuario | null; onCerrar: () => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation('auth');
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.grouped }}>
      <View style={[styles.cabezaHoja, { paddingTop: Platform.OS === 'ios' ? 18 : insets.top + 12 }]}>
        <Texto v="titulo">{tr('perfil.ajustes')}</Texto>
        <Pressable onPress={onCerrar} accessibilityRole="button" accessibilityLabel={tr('perfil.cerrar')} hitSlop={10}
          style={({ pressed }) => [styles.redondo, { backgroundColor: t.backgroundElement }, pressed && { opacity: 0.6 }]}>
          <Icono nombre="xmark" tamano={15} color={t.text} peso="bold" />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 32 }}>
        <ListaAjustes usuario={usuario} onIr={(ruta) => { onCerrar(); router.push(ruta); }} onCerrar={onCerrar} />
      </ScrollView>
    </View>
  );
}

// Los ajustes en sí: en el teléfono van en la hoja; en el computador, en la pestaña Ajustes.
// En el computador van en dos columnas para que quepan casi sin hacer scroll.
function ListaAjustes({ usuario, onIr, onCerrar = () => {}, columnas = false }: {
  usuario: Usuario | null; onIr: (ruta: Parameters<typeof router.push>[0]) => void; onCerrar?: () => void; columnas?: boolean;
}) {
  if (columnas) {
    return (
      <View style={styles.ajustesColumnas}>
        <View style={styles.ajustesColumna}>
          {usuario ? <GrupoNotificaciones usuario={usuario} onIr={onIr} /> : null}
          {usuario ? <GrupoPrivacidad usuario={usuario} onIr={onIr} /> : null}
          <GrupoLegal />
          {usuario ? <GrupoCuenta usuario={usuario} onCerrar={onCerrar} /> : null}
        </View>
        <View style={styles.ajustesColumna}>
          <SelectorApariencia />
          <SelectorIdioma />
          <PieApp />
        </View>
      </View>
    );
  }
  return (
    <View style={{ gap: 24 }}>
      {usuario ? <GrupoNotificaciones usuario={usuario} onIr={onIr} /> : null}
      {usuario ? <GrupoPrivacidad usuario={usuario} onIr={onIr} /> : null}
      <SelectorApariencia />
      <SelectorIdioma />
      <GrupoLegal />
      {usuario ? <GrupoCuenta usuario={usuario} onCerrar={onCerrar} /> : null}
      <PieApp />
    </View>
  );
}

function Etiqueta({ texto }: { texto: string }) {
  const t = useTheme();
  return (
    <View style={[styles.etiqueta, { backgroundColor: t.backgroundElement }]}>
      <Texto v="detalle">{texto}</Texto>
    </View>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Texto v="pie" secundario style={{ fontWeight: '600' }}>{titulo}</Texto>
      {children}
    </View>
  );
}

// ---------- El perfil como un pase: la foto es el afiche ----------

// Foto grande con el nombre encima. Sin foto, la inicial sobre un degradado açaí.
function Afiche({ usuario, alto, redondeo = 0, onAjustes, arriba = 0 }: {
  usuario: Usuario; alto: number; redondeo?: number; onAjustes?: () => void; arriba?: number;
}) {
  const { t: tr } = useTranslation('auth');
  const nombre = usuario.nombreVisible || tr('perfil.sinNombre');
  const [hoy] = useState(() => Math.floor(Date.now() / 864e5));
  return (
    <View style={[styles.afiche, { height: alto, borderRadius: redondeo }]}>
      {usuario.foto ? (
        <Image source={{ uri: usuario.foto }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={250} />
      ) : (
        <LinearGradient colors={['#7A2DB8', '#3A1060', '#160822']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.sinFoto]}>
          <Text style={styles.inicial}>{nombre.charAt(0).toUpperCase()}</Text>
        </LinearGradient>
      )}
      <LinearGradient colors={['rgba(0,0,0,0.42)', 'rgba(0,0,0,0)']} style={[styles.sombraArriba, { height: arriba + 90 }]} pointerEvents="none" />
      <LinearGradient colors={['rgba(12,6,18,0)', 'rgba(12,6,18,0.55)', 'rgba(12,6,18,0.92)']} locations={[0, 0.5, 1]} style={styles.sombraAbajo} pointerEvents="none" />

      {onAjustes ? (
        <Pressable onPress={onAjustes} accessibilityRole="button" accessibilityLabel={tr('perfil.ajustes')} hitSlop={6}
          style={({ pressed }) => [styles.botonVidrio, { top: arriba + 10 }, pressed && { opacity: 0.6 }]}>
          <IconoBora nombre="ajustes" tamano={20} color="#FFFFFF" />
        </Pressable>
      ) : null}

      <View style={styles.aficheTexto}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={styles.nombre} numberOfLines={2}>{nombre}</Text>
          {usuario.pais ? <Bandera codigo={usuario.pais} alto={22} /> : null}
        </View>
        <View style={styles.lineaAfiche}>
          {usuario.pais ? <Text style={styles.datoAfiche}>{nombrePais(usuario.pais)}</Text> : null}
          {usuario.edad ? <Text style={styles.datoAfiche}>{tr('perfil.edad', { count: usuario.edad })}</Text> : null}
          {/* La verificación de edad queda en pausa: solo se ve el sello de quien ya la hizo. */}
          {usuario.edadVerificada ? (
            <View style={styles.sello}>
              <Text style={styles.selloTexto}>{tr('verificacion.verificada', { ns: 'comun' })}</Text>
            </View>
          ) : null}
        </View>
        {/* Se deja de ver cuando pasó la fecha de salida */}
        {usuario.visitando && !(usuario.salida && dia(usuario.salida) < hoy) ? (
          <View style={styles.lineaAfiche}>
            <IconoBora nombre="pin" tamano={15} color="rgba(255,255,255,0.85)" />
            <Text style={styles.datoAfiche}>{tr('perfil.deVisita', { ciudad: nombreCiudad(usuario.visitando) })}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

// Teléfono: cabecera compacta, foto redonda chica junto al nombre; lo importante (planes, gustos) queda a la vista.
function Cabecera({ usuario, arriba = 0, onAjustes }: { usuario: Usuario; arriba?: number; onAjustes: () => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation('auth');
  const nombre = usuario.nombreVisible || tr('perfil.sinNombre');
  const [hoy] = useState(() => Math.floor(Date.now() / 864e5));
  const datos = [usuario.pais ? nombrePais(usuario.pais) : null, usuario.edad ? tr('perfil.edad', { count: usuario.edad }) : null].filter(Boolean).join(' · ');
  return (
    <View style={[styles.cabecera, { paddingTop: arriba + 16 }]}>
      <View style={styles.avatar}>
        {usuario.foto ? (
          <Image source={{ uri: usuario.foto }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={250} />
        ) : (
          <LinearGradient colors={['#7A2DB8', '#3A1060']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, styles.sinFoto]}>
            <Text style={styles.inicialChica}>{nombre.charAt(0).toUpperCase()}</Text>
          </LinearGradient>
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[styles.nombreChico, { color: t.text }]} numberOfLines={1}>{nombre}</Text>
          {usuario.pais ? <Bandera codigo={usuario.pais} alto={16} /> : null}
        </View>
        {datos || usuario.edadVerificada ? (
          <View style={[styles.lineaAfiche, { gap: 8 }]}>
            {datos ? <Texto v="detalle" style={{ color: t.textSecondary }}>{datos}</Texto> : null}
            {usuario.edadVerificada ? (
              <View style={[styles.sello, { height: 20 }]}>
                <Text style={[styles.selloTexto, { fontSize: 11 }]}>{tr('verificacion.verificada', { ns: 'comun' })}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
        {usuario.visitando && !(usuario.salida && dia(usuario.salida) < hoy) ? (
          <View style={[styles.lineaAfiche, { gap: 4 }]}>
            <IconoBora nombre="pin" tamano={14} color={t.accentText} />
            <Texto v="detalle" style={{ color: t.accentText, fontWeight: '600' }}>{tr('perfil.deVisita', { ciudad: nombreCiudad(usuario.visitando) })}</Texto>
          </View>
        ) : null}
      </View>
      <Pressable onPress={onAjustes} accessibilityRole="button" accessibilityLabel={tr('perfil.ajustes')} hitSlop={8}
        style={({ pressed }) => [styles.botonAjustes, { borderColor: t.separator }, pressed && { opacity: 0.6 }]}>
        <IconoBora nombre="ajustes" tamano={20} color={t.text} />
      </Pressable>
    </View>
  );
}

const nombreCiudad = (id: string) => {
  const c = CIUDADES.find((x) => x.id === id);
  return c ? c.corto ?? c.nombre : id;
};

// Días entre dos fechas sin hora (las de la estadía vienen en UTC).
const dia = (iso: string) => Math.floor(new Date(iso).getTime() / 864e5);

// La estadía en Rio como una barra: llegada a la izquierda, salida a la derecha y hoy marcado.
function Estadia({ llegada, salida, ciudad }: { llegada: string; salida: string; ciudad?: string | null }) {
  const t = useTheme();
  const { t: tr } = useTranslation('auth');
  const [hoy] = useState(() => Math.floor(Date.now() / 864e5));
  const desde = dia(llegada);
  const hasta = dia(salida);
  if (hasta < hoy || hasta < desde) return null;
  const total = hasta - desde + 1;
  const antes = hoy < desde;
  const avance = antes ? 0 : Math.min(1, (hoy - desde + 0.5) / total);
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.estadiaCabeza}>
        <Texto v="cuerpoFuerte">{tr('perfil.enCiudad', { ciudad: nombreCiudad(ciudad ?? 'rio') })}</Texto>
        <Texto v="detalle" style={{ fontWeight: '700', color: t.accentText }}>
          {antes ? tr('perfil.llegasEn', { count: desde - hoy }) : tr('perfil.diaDe', { n: hoy - desde + 1, total })}
        </Texto>
      </View>
      <View style={[styles.estadiaBarra, { backgroundColor: t.backgroundSelected }]}>
        <View style={[styles.estadiaRelleno, { width: `${avance * 100}%`, backgroundColor: t.accent }]} />
        {antes ? null : <View style={[styles.estadiaHoy, { left: `${avance * 100}%`, backgroundColor: t.sun, borderColor: t.background }]} />}
      </View>
      <View style={styles.estadiaCabeza}>
        <Texto v="pie" secundario>{fechaSinAnio(llegada)}</Texto>
        <Texto v="pie" secundario>{fechaSinAnio(salida)}</Texto>
      </View>
    </View>
  );
}

function Cifra({ valor, etiqueta, primera }: { valor: number; etiqueta: string; primera?: boolean }) {
  const t = useTheme();
  return (
    <View style={[styles.cifra, !primera && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: t.separator }]}>
      <Text style={[styles.cifraValor, { color: t.text }]}>{valor}</Text>
      <Texto v="pie" secundario numberOfLines={1}>{etiqueta}</Texto>
    </View>
  );
}

function Cifras({ usuario }: { usuario: Usuario }) {
  const t = useTheme();
  const { t: tr } = useTranslation('auth');
  const planes = usePlanes();
  return (
    <View style={[styles.cifras, { borderColor: t.separator }]}>
      <Cifra primera valor={planes?.length ?? 0} etiqueta={tr('perfil.cifras.planes')} />
      <Cifra valor={usuario.paisesVisitados.length} etiqueta={tr('perfil.cifras.paises')} />
      <Cifra valor={usuario.idiomas.length} etiqueta={tr('perfil.cifras.idiomas')} />
    </View>
  );
}

// Editar perfil (principal) y el Instagram, si lo tiene.
function Acciones({ usuario }: { usuario: Usuario }) {
  const t = useTheme();
  const { t: tr } = useTranslation('auth');
  return (
    <View style={styles.acciones}>
      <Tocable ancho onPress={() => router.push('/perfil/editar')} style={[styles.accion, { backgroundColor: t.accent }]}>
        <Texto v="detalle" style={{ color: t.onAccent, fontWeight: '700' }}>{tr('perfil.editarPerfil')}</Texto>
      </Tocable>
      {usuario.instagram ? (
        <Tocable ancho onPress={() => Linking.openURL(`https://www.instagram.com/${usuario.instagram}/`)}
          style={[styles.accion, { borderWidth: 1, borderColor: t.outline }]}>
          <Texto v="detalle" numberOfLines={1} style={{ fontWeight: '700' }}>@{usuario.instagram}</Texto>
        </Tocable>
      ) : null}
    </View>
  );
}

// Hasta 3 fotos de viaje en una fila; los huecos invitan a agregar.
function Viajes({ usuario }: { usuario: Usuario }) {
  const t = useTheme();
  const { t: tr } = useTranslation('auth');
  const viajes = usuario.fotos.slice(1, 4);
  const huecos = Math.max(0, 3 - viajes.length);
  return (
    <View style={{ gap: 12 }}>
      <Texto v="seccion">{tr('perfil.viajes')}</Texto>
      <View style={styles.grillaViajes}>
        {viajes.map((url) => (
          <Image key={url} source={{ uri: url }} style={[styles.fotoViaje, { flex: 1, backgroundColor: t.backgroundElement }]} contentFit="cover" transition={200} />
        ))}
        {Array.from({ length: huecos }, (_, i) => i === 0 ? (
          <Tocable key="agregar" ancho onPress={() => router.push('/perfil/editar')} etiqueta={tr('perfil.agregarFoto')}
            style={[styles.fotoViaje, { width: '100%' }, styles.agregarFoto, { borderColor: t.outline }]}>
            <IconoBora nombre="mas" tamano={22} color={t.textSecondary} />
            <Texto v="pie" secundario style={{ fontWeight: '600' }}>{tr('perfil.agregarFoto')}</Texto>
          </Tocable>
        ) : <View key={i} style={[styles.fotoViaje, { flex: 1, backgroundColor: t.backgroundElement, opacity: 0.5 }]} />)}
      </View>
    </View>
  );
}

function SobreMi({ usuario }: { usuario: Usuario }) {
  const { t: tr } = useTranslation('auth');
  if (!usuario.intereses.length && !usuario.paisesVisitados.length && !usuario.idiomas.length) return null;
  return (
    <View style={{ gap: 18 }}>
      <Texto v="seccion">{tr('perfil.sobreMi')}</Texto>
      {usuario.intereses.length > 0 && (
        <Seccion titulo={tr('perfil.intereses')}>
          <View style={styles.etiquetas}>{usuario.intereses.map((i) => <Etiqueta key={i} texto={nombreInteres(i)} />)}</View>
        </Seccion>
      )}
      {usuario.paisesVisitados.length > 0 && (
        <Seccion titulo={tr('perfil.paisesVisitados', { count: usuario.paisesVisitados.length })}>
          <Banderas codigos={usuario.paisesVisitados} alto={22} gap={8} />
        </Seccion>
      )}
      {usuario.idiomas.length > 0 && (
        <Seccion titulo={tr('perfil.idiomas')}>
          <View style={styles.etiquetas}>
            {usuario.idiomas.map((c) => <Etiqueta key={c} texto={nombreIdioma(c)} />)}
          </View>
        </Seccion>
      )}
    </View>
  );
}

// Teléfono: cabecera compacta arriba y debajo todo lo demás.
function ConCuenta({ usuario }: { usuario: Usuario }) {
  const insets = useSafeAreaInsets();
  const [ajustes, setAjustes] = useState(false);

  return (
    <View>
      <Animated.View entering={FadeIn.duration(350)}>
        <Cabecera usuario={usuario} arriba={insets.top} onAjustes={() => setAjustes(true)} />
      </Animated.View>
      {/* Lo que no aplica (sin estadía, perfil completo) no deja huecos: esos componentes devuelven null. */}
      <Animated.View entering={entrada(1)} style={styles.cuerpo}>
        {usuario.llegada && usuario.salida ? <Estadia llegada={usuario.llegada} salida={usuario.salida} ciudad={usuario.visitando} /> : null}
        <Acciones usuario={usuario} />
        <Cifras usuario={usuario} />
        <MisPlanes />
        <TarjetaCompletar usuario={usuario} />
        <Viajes usuario={usuario} />
        <SobreMi usuario={usuario} />
        <HablaConNosotros />
      </Animated.View>
      <HojaAjustes visible={ajustes} usuario={usuario} onCerrar={() => setAjustes(false)} />
    </View>
  );
}

// Pestañas Perfil | Ajustes del computador.
function Pestanas({ activa, onCambiar }: { activa: 'perfil' | 'ajustes'; onCambiar: (p: 'perfil' | 'ajustes') => void }) {
  const t = useTheme();
  const { t: tr } = useTranslation('auth');
  return (
    <View style={[styles.pestanas, { borderBottomColor: t.separator }]}>
      {(['perfil', 'ajustes'] as const).map((p) => {
        const on = p === activa;
        return (
          <Pressable key={p} onPress={() => onCambiar(p)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={styles.pestana}>
            {({ hovered }: { hovered?: boolean }) => (
              <>
                <Texto v="cuerpoFuerte" style={{ color: on || hovered ? t.text : t.textSecondary, fontWeight: on ? '700' : '600' }}>
                  {p === 'perfil' ? tr('perfil.titulo') : tr('perfil.ajustes')}
                </Texto>
                <View style={[styles.pestanaLinea, { backgroundColor: on ? t.accent : 'transparent' }]} />
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

// Computador: a la izquierda el pase fijo (afiche, estadía, cifras, editar) y a la derecha las pestañas.
function ConCuentaEscritorio({ usuario }: { usuario: Usuario }) {
  const [pestana, setPestana] = useState<'perfil' | 'ajustes'>('perfil');
  return (
    <View style={styles.escritorio}>
      <ScrollView style={styles.columnaPase} contentContainerStyle={{ gap: 22, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <Afiche usuario={usuario} alto={440} redondeo={8} />
        {usuario.llegada && usuario.salida ? <Estadia llegada={usuario.llegada} salida={usuario.salida} ciudad={usuario.visitando} /> : null}
        <Cifras usuario={usuario} />
        <Acciones usuario={usuario} />
      </ScrollView>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Pestanas activa={pestana} onCambiar={setPestana} />
        <ScrollView contentContainerStyle={{ paddingTop: 28, paddingBottom: 48 }}>
          {pestana === 'perfil' ? (
            <Animated.View key="perfil" entering={FadeIn.duration(200)} style={{ gap: 32 }}>
              <MisPlanes />
              <TarjetaCompletar usuario={usuario} />
              <Viajes usuario={usuario} />
              <SobreMi usuario={usuario} />
              <HablaConNosotros />
            </Animated.View>
          ) : (
            <Animated.View key="ajustes" entering={FadeIn.duration(200)}>
              <ListaAjustes usuario={usuario} onIr={(ruta) => router.push(ruta)} columnas />
            </Animated.View>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

export default function PerfilScreen() {
  const tema = useTheme();
  const insets = useSafeAreaInsets();
  const { cargando, usuario } = useSesion();
  const escritorio = useLayoutMode() === 'desktop';

  if (escritorio && !cargando) {
    return (
      <View style={[styles.pantalla, { backgroundColor: tema.background }]}>
        {usuario ? <ConCuentaEscritorio usuario={usuario} /> : <SinCuentaEscritorio />}
      </View>
    );
  }

  return (
    <View style={[styles.pantalla, { backgroundColor: tema.background }]}>
      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + BottomTabInset + 28 }}>
        {cargando ? <Cargando style={{ marginTop: insets.top + 64 }} /> : usuario ? <ConCuenta usuario={usuario} /> : <SinCuenta />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, alignItems: 'center' },
  scroll: { width: '100%', maxWidth: COLUMN_WIDTH },

  // sin cuenta
  lineupSinCuenta: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 4 },
  verAgenda: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  beneficio: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  beneficioIcono: { width: 36, height: 36, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  botonCuenta: { height: 52, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  ajustesColumnas: { flexDirection: 'row', flexWrap: 'wrap', gap: 32, alignItems: 'flex-start' },
  ajustesColumna: { flexGrow: 1, flexBasis: 300, gap: 24, minWidth: 0 },
  separadorAjustes: { height: StyleSheet.hairlineWidth },
  cabezaAjustes: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -12 },

  // apariencia
  apariencia: { flexDirection: 'row', justifyContent: 'space-around', borderRadius: 12, paddingVertical: 18, paddingHorizontal: 8 },
  opcionApariencia: { alignItems: 'center', gap: 8, flex: 1 },
  telefono: { width: 72, height: 124, borderRadius: 14, overflow: 'hidden' },
  circulo: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  circuloRelleno: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },

  // idioma
  filaIdioma: { minHeight: 56, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center' },

  // afiche
  afiche: { width: '100%', overflow: 'hidden', backgroundColor: '#160822', justifyContent: 'flex-end' },
  sinFoto: { alignItems: 'center', justifyContent: 'center' },
  inicial: { fontFamily: FuenteTitulo.cursiva, fontSize: 180, lineHeight: 190, color: 'rgba(255,255,255,0.9)', paddingRight: 12 },
  sombraArriba: { position: 'absolute', left: 0, right: 0, top: 0 },
  sombraAbajo: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  botonVidrio: {
    position: 'absolute', right: 16, width: 44, height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.25)',
  },
  aficheTexto: { paddingHorizontal: 20, paddingBottom: 20, gap: 8 },
  nombre: { flexShrink: 1, fontFamily: FuenteTitulo.cursiva, fontSize: 46, lineHeight: 48, color: '#FFFFFF', paddingRight: 4, paddingTop: 4 },
  lineaAfiche: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 },
  datoAfiche: { fontSize: 15, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingBottom: 4 },
  avatar: { width: 76, height: 76, borderRadius: 38, overflow: 'hidden', backgroundColor: '#160822' },
  inicialChica: { fontFamily: FuenteTitulo.cursiva, fontSize: 36, lineHeight: 40, color: 'rgba(255,255,255,0.9)', paddingRight: 4 },
  nombreChico: { flexShrink: 1, fontFamily: FuenteTitulo.cursiva, fontSize: 26, lineHeight: 30, paddingRight: 4, paddingTop: 2 },
  botonAjustes: { width: 40, height: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, alignSelf: 'flex-start' },
  sello: { height: 24, paddingHorizontal: 8, borderRadius: 4, justifyContent: 'center', backgroundColor: '#FFC83D' },
  selloTexto: { fontSize: 12, fontWeight: '800', color: '#1A1020' },

  // estadía, cifras y acciones
  estadiaCabeza: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  estadiaBarra: { height: 6, borderRadius: 3, justifyContent: 'center' },
  estadiaRelleno: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 },
  estadiaHoy: { position: 'absolute', width: 14, height: 14, borderRadius: 7, marginLeft: -7, borderWidth: 2 },
  cifras: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 14 },
  cifra: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 6 },
  cifraValor: { fontFamily: FuenteTitulo.cursiva, fontSize: 34, lineHeight: 36, paddingRight: 2 },
  acciones: { flexDirection: 'row', gap: 10 },
  accion: { height: 44, borderRadius: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },

  // con cuenta
  cuerpo: { paddingHorizontal: 20, paddingTop: 20, gap: 26 },
  redondo: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  cabezaHoja: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 16 },
  paso: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46 },
  check: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  completar: { padding: 16, paddingBottom: 6, borderRadius: 8, gap: 10 },
  completarCabeza: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  barra: { height: 6, borderRadius: 3, overflow: 'hidden', marginBottom: 4 },
  barraRelleno: { height: 6, borderRadius: 3 },
  grillaViajes: { flexDirection: 'row', gap: 8 },
  fotoViaje: { aspectRatio: 4 / 5, borderRadius: 6, overflow: 'hidden' },
  agregarFoto: { alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderStyle: 'dashed' },
  etiquetas: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  etiqueta: { height: 32, paddingHorizontal: 12, borderRadius: 6, justifyContent: 'center' },

  // computador
  escritorio: { flex: 1, width: '100%', maxWidth: 1120, flexDirection: 'row', gap: 48, paddingHorizontal: 40, paddingTop: 36 },
  columnaPase: { width: 340, flexGrow: 0, flexShrink: 0 },
  pestanas: { flexDirection: 'row', gap: 28, borderBottomWidth: StyleSheet.hairlineWidth },
  pestana: { paddingTop: 6, gap: 10 },
  pestanaLinea: { height: 3, borderRadius: 2 },
  sinCuentaEscritorio: { flex: 1, width: '100%', maxWidth: 1120, flexDirection: 'row', gap: 56, paddingHorizontal: 40 },
});
