import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Tabs, TabList, TabSlot, TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconoBora, type NombreIconoBora } from '@/components/iconos-bora';
import { Logo } from '@/components/logo';
import { Texto } from '@/components/ui';
import { BottomTabInset, FuenteTitulo } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CHAT_ACTIVO } from '@/lib/funciones';
import { COLUMN_WIDTH, FADE_MS, SIDEBAR_COLLAPSED, SIDEBAR_WIDTH, toggleSidebar, transition, useLayoutMode, useSidebarCollapsed } from '@/lib/desktop';
import { textoCuenta, useSincronizarNoLeidos } from '@/lib/no-leidos';

// Barra de Bora: solo palabras, en la misma letra condensada del line-up de la agenda.
// La pestaña activa va en tinta con una barra morada arriba que crece al elegirla;
// los no leídos van como un número chico pegado a la palabra.
// Con chat (la app): Canales. Sin chat (la web): Hilos, las guías de la ciudad.
const PESTANAS = ([
  { name: 'index', href: '/', clave: 'tabs.agenda', icono: 'calendario' },
  { name: 'chats', href: '/chats', clave: 'tabs.chats', icono: 'canal' },
  { name: 'hilos', href: '/hilos', clave: 'tabs.hilos', icono: 'canal' },
  { name: 'experiencias', href: '/experiencias', clave: 'tabs.experiencias', icono: 'sol' },
  { name: 'perfil', href: '/perfil', clave: 'tabs.perfil', icono: 'persona' },
] as const satisfies readonly { name: string; href: string; clave: string; icono: NombreIconoBora }[]).filter((p) => (CHAT_ACTIVO ? p.name !== 'hilos' : p.name !== 'chats'));

// En React 19 la ref llega como prop normal, así que no hace falta forwardRef.
function Boton({ isFocused, texto, cuenta, lateral, icono, contraido, onPress, ...props }: TabTriggerSlotProps & {
  texto: string; cuenta?: number; lateral?: boolean; icono?: NombreIconoBora; contraido?: boolean;
}) {
  const t = useTheme();
  const p = useSharedValue(isFocused ? 1 : 0);
  useEffect(() => {
    p.set(withTiming(isFocused ? 1 : 0, { duration: 220, easing: Easing.out(Easing.cubic) }));
  }, [isFocused, p]);
  const barra = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [lateral ? { scaleY: 0.2 + p.value * 0.8 } : { scaleX: 0.2 + p.value * 0.8 }],
  }));
  return (
    <Pressable
      {...(props as object)}
      onPress={(e) => {
        if (!isFocused && Platform.OS !== 'web') Haptics.selectionAsync();
        onPress?.(e);
      }}
      accessibilityLabel={texto}
      {...(contraido ? { title: texto } : null)}
      style={({ hovered }: { hovered?: boolean }) => [lateral ? styles.botonLateral : styles.boton, lateral && hovered && !isFocused && { backgroundColor: t.backgroundElement }]}>
      <View style={lateral ? styles.palabraLateral : styles.palabra}>
        <Animated.View style={[lateral ? styles.marcaLateral : styles.marca, { backgroundColor: t.accent }, barra]} />
        {lateral && icono ? <View style={styles.fijo}><IconoBora nombre={icono} tamano={24} color={isFocused ? t.text : t.textSecondary} grosor={isFocused ? 2.2 : 1.8} /></View> : null}
        {/* En el menú contraído las palabras no se quitan: se desvanecen mientras el menú se angosta. */}
        <Texto numberOfLines={1} style={[lateral ? styles.textoLateral : styles.texto, { color: isFocused ? t.text : t.textSecondary }, lateral && styles.desvanecer, contraido && styles.oculto]}>{texto}</Texto>
        {cuenta ? <Texto style={[styles.cuenta, { color: t.accentText }]}>{textoCuenta(cuenta)}</Texto> : null}
      </View>
    </Pressable>
  );
}

export default function AppTabs() {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const insets = useSafeAreaInsets();
  const noLeidos = useSincronizarNoLeidos();
  const oscuro = t.background !== '#FFFFFF';
  const modo = useLayoutMode();
  const { width: ancho } = useWindowDimensions();
  const lateral = modo === 'desktop';
  const contraido = useSidebarCollapsed() && lateral;
  const anchoMenu = contraido ? SIDEBAR_COLLAPSED : SIDEBAR_WIDTH;
  return (
    <Tabs>
      <TabSlot style={[{ height: '100%', marginLeft: lateral ? anchoMenu : 0 }, lateral && styles.mover]} />
      <TabList
        style={lateral
          ? [styles.lateral, styles.mover, { width: anchoMenu, borderRightColor: t.separator, backgroundColor: t.background }]
          : [styles.barra, { height: BottomTabInset + insets.bottom, paddingBottom: insets.bottom, borderTopColor: t.separator },
            modo === 'tablet' && { paddingHorizontal: Math.max(8, (ancho - COLUMN_WIDTH) / 2) }]}>
        {lateral ? (
          <View style={styles.logo}>
            <View style={[styles.logoEscala, contraido && styles.logoChico]}><Logo alto={34} /></View>
          </View>
        ) : Platform.OS === 'web' ? (
          // El vidrio se sale por los lados: Chrome dibuja mal los bordes del desenfoque.
          <View pointerEvents="none" style={[styles.vidrioWeb, { backgroundColor: t.bar }]} />
        ) : (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <BlurView intensity={50} tint={oscuro ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: t.bar }]} />
          </View>
        )}
        {PESTANAS.map((p) => (
          <TabTrigger key={p.name} name={p.name} href={p.href} asChild>
            <Boton texto={tr(p.clave)} cuenta={p.name === 'chats' ? noLeidos : undefined} lateral={lateral} icono={p.icono} contraido={contraido} />
          </TabTrigger>
        ))}
        {lateral ? (
          <Pressable
            onPress={toggleSidebar}
            accessibilityLabel={tr(contraido ? 'escritorio.expandirMenu' : 'escritorio.contraerMenu')}
            {...{ title: tr(contraido ? 'escritorio.expandirMenu' : 'escritorio.contraerMenu') }}
            style={({ hovered }: { hovered?: boolean }) => [styles.alternar, hovered && { backgroundColor: t.backgroundElement }]}>
            <View style={styles.fijo}><IconoBora nombre="menuLateral" tamano={20} color={t.textSecondary} grosor={1.8} /></View>
            <Texto v="detalle" secundario numberOfLines={1} style={[{ fontWeight: '600' }, styles.desvanecer, contraido && styles.oculto]}>{tr('escritorio.contraerMenu')}</Texto>
          </Pressable>
        ) : null}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  barra: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', overflow: 'hidden',
    borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 8,
  },
  vidrioWeb: {
    position: 'absolute', top: 0, left: -48, right: -48, bottom: -48,
    backdropFilter: 'blur(30px) saturate(180%)', WebkitBackdropFilter: 'blur(30px) saturate(180%)',
  } as object,
  boton: { flex: 1, alignItems: 'center', justifyContent: 'flex-start' },
  palabra: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 13 },
  marca: { position: 'absolute', top: 0, left: 0, right: 0, height: 3, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  texto: { fontFamily: FuenteTitulo.negrita, fontSize: 19, lineHeight: 24, letterSpacing: 0.1 },
  // Escritorio: menú a la izquierda, palabras grandes en columna; la barra morada pasa al costado.
  lateral: {
    position: 'absolute', left: 0, top: 0, bottom: 0, width: SIDEBAR_WIDTH, flexDirection: 'column',
    borderRightWidth: StyleSheet.hairlineWidth, paddingTop: 28, paddingHorizontal: 14, gap: 2, justifyContent: 'flex-start', overflow: 'hidden',
  },
  // Los íconos quedan quietos al contraer: con 14 + 14 de margen, su centro cae en el centro de la franja de 80.
  logo: { paddingLeft: 14, height: 62 },
  logoEscala: { alignSelf: 'flex-start', transformOrigin: 'left top', ...transition('transform') } as object,
  logoChico: { transform: [{ translateX: -12 }, { translateY: 8 }, { scale: 0.55 }] },
  alternar: { marginTop: 'auto', marginBottom: 18, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingLeft: 16, borderRadius: 6, ...transition('background-color', FADE_MS) } as object,
  mover: transition('width, margin-left'),
  desvanecer: { flexShrink: 0, ...transition('opacity', FADE_MS) } as object,
  oculto: { opacity: 0 },
  fijo: { flexShrink: 0 },
  botonLateral: { borderRadius: 6, ...transition('background-color', FADE_MS) } as object,
  palabraLateral: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, paddingLeft: 14 },
  marcaLateral: { position: 'absolute', left: 0, top: 10, bottom: 10, width: 3, borderRadius: 2 },
  textoLateral: { fontFamily: FuenteTitulo.negrita, fontSize: 23, lineHeight: 28, letterSpacing: 0.1 },
  cuenta: { fontFamily: FuenteTitulo.extra, fontSize: 12, lineHeight: 14, marginLeft: 2 },
});
