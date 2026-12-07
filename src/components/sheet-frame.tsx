// Marco de las hojas de Bora (HojaBora y los avisos de dialogo.tsx).
// - En el teléfono sube desde abajo, sin rebote, con el asa arriba.
// - En el computador y la tablet es una ventana centrada sobre un fondo oscurecido y difuminado, con
//   borde, sombra y una X para cerrar (Esc también cierra).
import type { ReactNode } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, Keyframe, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icono } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { useLayoutMode } from '@/lib/desktop';
import { useTranslation } from 'react-i18next';

const APARECER = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 10 }, { scale: 0.98 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }], easing: Easing.out(Easing.cubic) },
}).duration(200);

export function SheetFrame({ visible, onClose, height, width = 480, children }: {
  visible: boolean; onClose: () => void; children: ReactNode;
  height?: number | `${number}%`; // listas largas: la hoja crece hasta aquí y la lista se desplaza
  width?: number; // ancho de la ventana centrada
}) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const insets = useSafeAreaInsets();
  const centered = useLayoutMode() !== 'phone';
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {visible ? (
        <View style={[styles.contenedor, centered && styles.centrado]}>
          <Animated.View entering={FadeIn.duration(centered ? 160 : 180)} style={StyleSheet.absoluteFill}>
            <Pressable
              style={[StyleSheet.absoluteFill, centered ? styles.veloFuerte : styles.velo]}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={tr('comun.cerrar')}
            />
          </Animated.View>
          {centered ? (
            <Animated.View
              entering={APARECER}
              accessibilityViewIsModal
              style={[styles.ventana, { width, backgroundColor: t.card, borderColor: t.outline }, height ? { height: '78%' } : null]}>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel={tr('comun.cerrar')}
                style={({ hovered }: { hovered?: boolean }) => [styles.cerrar, { backgroundColor: hovered ? t.backgroundElement : 'transparent' }]}>
                <Icono nombre="xmark" tamano={13} color={t.textSecondary} peso="bold" />
              </Pressable>
              {children}
            </Animated.View>
          ) : (
            <Animated.View
              entering={SlideInDown.duration(260).easing(Easing.out(Easing.cubic))}
              accessibilityViewIsModal
              style={[styles.hoja, { backgroundColor: t.card, paddingBottom: Math.max(insets.bottom, 14) + 8, maxHeight: height ?? '88%' }, height ? { height } : null]}>
              <View style={[styles.asa, { backgroundColor: t.outline }]} />
              {children}
            </Animated.View>
          )}
        </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  contenedor: { flex: 1, justifyContent: 'flex-end' },
  centrado: { justifyContent: 'center', alignItems: 'center', padding: 24 },
  velo: { backgroundColor: 'rgba(18,10,23,0.5)' },
  veloFuerte: {
    backgroundColor: 'rgba(10,5,14,0.72)',
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' } as object) : null),
  },
  hoja: { borderTopLeftRadius: 12, borderTopRightRadius: 12, paddingHorizontal: 20, paddingTop: 8, width: '100%', maxWidth: 560, alignSelf: 'center' },
  asa: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginBottom: 18 },
  ventana: {
    maxWidth: '100%', maxHeight: '86%', borderRadius: 12, borderWidth: 1, padding: 24, paddingTop: 26,
    boxShadow: '0 24px 64px rgba(0,0,0,0.55), 0 2px 8px rgba(0,0,0,0.3)',
  },
  cerrar: { position: 'absolute', top: 14, right: 14, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
});
