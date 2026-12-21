import '@/lib/error-arranque';
import '@/lib/i18n';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, usePathname, useSegments } from 'expo-router';
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold, BarlowCondensed_900Black_Italic, useFonts } from '@expo-google-fonts/barlow-condensed';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useColorScheme } from '@/hooks/use-color-scheme';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { SesionProvider, useSesion } from '@/context/sesion';
import { useNotificaciones } from '@/lib/notificaciones';
import { DialogoGlobal } from '@/components/dialogo';
import { ControlVersion } from '@/components/version';
import { COLUMN_WIDTH, useLayoutMode } from '@/lib/desktop';
import { Colors } from '@/constants/theme';
import { registrarVisita } from '@/lib/visitas';

SplashScreen.preventAutoHideAsync();

// El fondo de la navegación es el de Bora: en pantallas anchas se ve a los lados de la columna.
const TemaOscuro = { ...DarkTheme, colors: { ...DarkTheme.colors, background: Colors.dark.background } };
const TemaClaro = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: Colors.light.background } };

// La primera vez que se abre la app (sin sesión) se muestra la bienvenida.
// En la web no: quien llega por un link o un buscador va directo a la agenda (o a lo que abrió).
// Cada página que se abre, para las estadísticas anónimas del admin (ver lib/visitas.ts).
// Espera a saber si hay sesión para contar el país del perfil cuando lo hay.
function RegistroVisitas() {
  const ruta = usePathname();
  const { token, cargando } = useSesion();
  useEffect(() => {
    if (!cargando) registrarVisita(ruta, token);
  }, [ruta, token, cargando]);
  return null;
}

function Guardia() {
  const { cargando, usuario, introVista } = useSesion();
  const segmentos = useSegments();
  useEffect(() => {
    if (Platform.OS === 'web' || cargando || introVista === null) return;
    // Desde la bienvenida se puede elegir la ciudad sin que vuelva a saltar a la bienvenida.
    if (!introVista && !usuario && segmentos[0] !== 'bienvenida' && segmentos[0] !== 'ciudad') router.replace('/bienvenida');
  }, [cargando, introVista, usuario, segmentos]);
  return null;
}

// Registra el teléfono para las notificaciones y abre lo que corresponde al tocar una.
function Notificaciones() {
  const { token, cargando } = useSesion();
  useNotificaciones(token, cargando);
  return null;
}

// En el navegador: la barra de scroll y los controles nativos siguen el tema de la app
// (sin esto, Chrome de escritorio dibuja una barra blanca en modo oscuro).
function TemaNavegador({ oscuro }: { oscuro: boolean }) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const raiz = document.documentElement;
    raiz.style.colorScheme = oscuro ? 'dark' : 'light';
    // scrollbar-width no se hereda: se aplica a todos los elementos (las listas de la app son divs con scroll).
    let estilo = document.getElementById('barras-scroll');
    if (!estilo) {
      estilo = document.createElement('style');
      estilo.id = 'barras-scroll';
      document.head.appendChild(estilo);
    }
    // overscroll-behavior-x: el gesto lateral no navega hacia atrás. El vertical queda libre para que deslizar hacia abajo recargue la página en el teléfono; el fondo pintado evita el blanco del rebote.
    const fondo = Colors[oscuro ? 'dark' : 'light'].background;
    estilo.textContent = `html, body { overflow-x: hidden; overscroll-behavior-x: none; background-color: ${fondo}; } * { scrollbar-width: thin; scrollbar-color: ${oscuro ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.22)'} transparent; }`;
  }, [oscuro]);
  return null;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const modo = useLayoutMode();
  const columna = modo !== 'phone';
  // La letra de los títulos viene con la app; se espera a que cargue (la pantalla de inicio sigue visible).
  const [fuentesListas, errorFuentes] = useFonts({ BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold, BarlowCondensed_900Black_Italic });
  if (!fuentesListas && !errorFuentes) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* El chat mueve la barra de escribir junto con el teclado, cuadro a cuadro (como Telegram). */}
      <KeyboardProvider>
      <ThemeProvider value={colorScheme === 'dark' ? TemaOscuro : TemaClaro}>
        <SesionProvider>
          <TemaNavegador oscuro={colorScheme === 'dark'} />
          <AnimatedSplashOverlay />
          <Guardia />
          <RegistroVisitas />
          <Notificaciones />
          <Stack screenOptions={({ route }) => ({
            headerShown: false,
            // En el computador y la tablet, las pantallas sueltas (un evento abierto por enlace, una guía, editar el perfil)
            // van en una columna centrada en vez de estirarse de lado a lado. El mapa y las pestañas usan todo el ancho.
            // El acceso en el computador tiene su propia pantalla dividida, también a todo el ancho.
            contentStyle: columna && route.name !== '(tabs)' && route.name !== 'mapa' && !(route.name === 'auth' && modo === 'desktop')
              ? { width: '100%', maxWidth: COLUMN_WIDTH + 80, alignSelf: 'center' } : undefined,
          })}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="bienvenida" options={{ animation: 'fade' }} />
            <Stack.Screen name="auth" />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="evento/[id]/index" />
            {/* El chat entra con la misma animación rápida que las demás pantallas. */}
            <Stack.Screen name="evento/[id]/chat" />
            <Stack.Screen name="evento/[id]/nuevo-canal" options={{ presentation: 'modal' }} />
            <Stack.Screen name="canal/[codigo]" options={{ animation: 'fade' }} />
            <Stack.Screen name="dia/[clave]" />
            <Stack.Screen name="mapa" />
            <Stack.Screen name="verificacion" options={{ presentation: 'modal' }} />
            <Stack.Screen name="perfil/editar" options={{ presentation: 'modal' }} />
            <Stack.Screen name="perfil/bloqueados" options={{ presentation: 'modal' }} />
            <Stack.Screen name="perfil/eliminar" options={{ presentation: 'modal' }} />
            <Stack.Screen name="perfil/notificaciones" options={{ presentation: 'modal' }} />
            <Stack.Screen name="perfil/correo" />
            <Stack.Screen name="ciudad" options={{ presentation: 'modal' }} />
          </Stack>
          <ControlVersion />
          <DialogoGlobal />
        </SesionProvider>
      </ThemeProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
