// Lo que se ve en el cuadrito de un evento cuando no hay foto: el color del género con la inicial
// del evento. Va siempre debajo de la foto, así también se ve mientras carga o si la foto no llega.
import { StyleSheet, View } from 'react-native';

import { Texto } from '@/components/ui';
import { FuenteTitulo } from '@/constants/theme';
import { colorEtiquetaGenero } from '@/lib/generos';

export function RespaldoEvento({ evento, letra = 28 }: { evento: { titulo: string; generos?: string[] | null }; letra?: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, styles.fondo, { backgroundColor: colorEtiquetaGenero(evento.generos?.[0] ?? 'otro') }]}>
      <Texto style={[styles.inicial, { fontSize: letra, lineHeight: letra + 4 }]}>{evento.titulo.trim().charAt(0).toUpperCase()}</Texto>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { alignItems: 'center', justifyContent: 'center' },
  inicial: { color: '#FFFFFF', fontFamily: FuenteTitulo.cursiva, paddingRight: 2 },
});
