// Cargando de Bora: la «b» del logo, apenas visible, con un trazo morado que recorre su contorno
// sin detenerse. Reemplaza la rueda del sistema en toda la app. En los botones va en chico y del
// color del texto del botón.
import { useEffect, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { type StyleProp, type ViewStyle, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedProps, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';
import { LETRA_B, LETRA_B_CONTORNO } from '@/components/logo';

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Largo del contorno exterior de la «b» (medido en el navegador) y la parte que se ve encendida.
const LARGO = 2214;
const TRAMO = LARGO * 0.32;
const VUELTA_MS = 1100;
// La letra mide 455 × 708 (el trazo queda dentro, así que basta un margen chico).
const CAJA = { x: -8, y: -16, ancho: 470, alto: 732 };

export function Cargando({ chico, color, style }: { chico?: boolean; color?: string; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const { t: tr } = useTranslation();
  const quieto = useReducedMotion();
  const avance = useSharedValue(0);
  useEffect(() => {
    if (quieto) return;
    avance.set(withRepeat(withTiming(1, { duration: VUELTA_MS, easing: Easing.linear }), -1, false));
    return () => cancelAnimation(avance);
  }, [avance, quieto]);
  const trazo = useAnimatedProps(() => ({ strokeDashoffset: -avance.value * LARGO }));

  const recorte = `b${useId().replace(/:/g, '')}`;
  const alto = chico ? 20 : 40;
  const tinta = color ?? t.accent;
  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center' }, style]} accessibilityRole="progressbar" accessibilityLabel={tr('comun.cargando')}>
      <Svg width={(alto * CAJA.ancho) / CAJA.alto} height={alto} viewBox={`${CAJA.x} ${CAJA.y} ${CAJA.ancho} ${CAJA.alto}`}>
        <G transform="translate(-4 700) scale(1 -1)">
          {/* El trazo va recortado a la letra: se ve como el borde de la «b» que se enciende por partes. */}
          <Defs>
            <ClipPath id={recorte}><Path d={LETRA_B} /></ClipPath>
          </Defs>
          <Path d={LETRA_B} fill={color ?? t.text} opacity={color ? 0.28 : 0.1} />
          <AnimatedPath
            clipPath={`url(#${recorte})`}
            d={LETRA_B_CONTORNO}
            fill="none"
            stroke={tinta}
            strokeWidth={chico ? 150 : 110}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[TRAMO, LARGO - TRAMO]}
            animatedProps={trazo}
          />
        </G>
      </Svg>
    </View>
  );
}
