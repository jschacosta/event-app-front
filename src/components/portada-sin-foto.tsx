import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { coloresGenero, iconoGenero } from '@/lib/generos';

// Portada de un evento sin foto: el degradado de su género con el ícono grande, como las fichas de categorías.
export function PortadaSinFoto({ genero, tamanoIcono = 150 }: { genero?: string; tamanoIcono?: number }) {
  const id = genero ?? 'otro';
  const colores = coloresGenero(id);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={(colores.length > 1 ? colores : [colores[0], colores[0]]) as [string, string, ...string[]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.icono}>
        <MaterialCommunityIcons name={iconoGenero(id)} size={tamanoIcono} color="rgba(255,255,255,0.28)" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  icono: { position: 'absolute', right: -12, top: 8, transform: [{ rotate: '-12deg' }] },
});
