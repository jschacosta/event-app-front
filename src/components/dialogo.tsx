// La hoja de los avisos y preguntas de Bora (ver lib/dialogo.ts): en el teléfono sube desde abajo y en el
// computador es una ventana centrada (marco en sheet-frame.tsx), con el ícono de la
// acción, el título en la letra del logo y los botones a lo ancho (el principal en açaí). Igual en
// Android, iPhone y web. Sin rebote: entra con una curva suave.
import { Pressable, StyleSheet, View } from 'react-native';

import { IconoBora } from '@/components/iconos-bora';
import { SheetFrame } from '@/components/sheet-frame';
import { Texto } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { cerrarDialogo, useDialogo, type BotonDialogo } from '@/lib/dialogo';

export function DialogoGlobal() {
  const d = useDialogo();
  const t = useTheme();
  // Tocar fuera o el botón atrás de Android equivale al botón que no hace nada (Cancelar / Ahora no).
  const cancelar = () => {
    const neutro = d?.botones.find((b) => !b.onPress);
    cerrarDialogo();
    neutro?.onPress?.();
  };
  const tocar = (b: BotonDialogo) => {
    cerrarDialogo();
    b.onPress?.();
  };
  return (
    <SheetFrame visible={Boolean(d)} onClose={cancelar} width={420}>
      {d ? (
        <>
          <View style={styles.cabeza}>
            {d.icono ? (
              <View style={[styles.circulo, { backgroundColor: t.accentSoft }]}>
                <IconoBora nombre={d.icono} tamano={24} color={t.accentSoftText} />
              </View>
            ) : null}
            <Texto v="titulo" accessibilityRole="header">{d.titulo}</Texto>
            {d.texto ? <Texto v="detalle" secundario>{d.texto}</Texto> : null}
          </View>
          <View style={styles.botones}>
            {d.botones.map((b) => {
              const principal = b.tipo === 'principal';
              const destructivo = b.tipo === 'destructivo';
              return (
                <Pressable
                  key={b.texto}
                  onPress={() => tocar(b)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.boton,
                    { backgroundColor: principal ? t.accent : destructivo ? t.backgroundElement : 'transparent' },
                    pressed && { opacity: 0.75 },
                  ]}>
                  <Texto v="cuerpoFuerte" style={{ color: principal ? t.onAccent : destructivo ? t.danger : t.text, fontWeight: principal || destructivo ? '700' : '600' }}>
                    {b.texto}
                  </Texto>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  cabeza: { gap: 8 },
  circulo: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  botones: { gap: 8, marginTop: 22 },
  boton: { height: 48, borderRadius: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
});
