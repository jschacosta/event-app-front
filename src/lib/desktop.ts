import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

// Bora en el computador (solo web): desde 1024 px el menú va a la izquierda y la agenda
// se ve como lista + ficha. Entre 700 y 1024 px, una columna centrada con la barra abajo.
export const DESKTOP_MIN = 1024;
export const TABLET_MIN = 700;
export const SIDEBAR_WIDTH = 232;
export const SIDEBAR_COLLAPSED = 80;
export const PANEL_WIDTH = 560;
// Con una ficha abierta y menos de este ancho, el menú se contrae solo para dejar espacio a la lista.
const AUTO_COLLAPSE_BELOW = 1500;
export const COLUMN_WIDTH = 720;

// Movimiento del escritorio: rápido al partir y suave al llegar. Lo que se mueve o cambia de tamaño
// tarda MOVE_MS; colores y fundidos, FADE_MS. Con «reducir movimiento» del sistema, todo es instantáneo.
const reduceMotion = Platform.OS === 'web' && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const MOVE_MS = reduceMotion ? 0 : 240;
export const FADE_MS = reduceMotion ? 0 : 150;
export function transition(props: string, ms = MOVE_MS) {
  return { transitionProperty: props, transitionDuration: `${ms}ms`, transitionTimingFunction: EASE } as object;
}

export function useLayoutMode(): 'phone' | 'tablet' | 'desktop' {
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web') return 'phone';
  return width >= DESKTOP_MIN ? 'desktop' : width >= TABLET_MIN ? 'tablet' : 'phone';
}

// Evento abierto en la ficha de la derecha de la agenda (solo escritorio).
let selected: string | null = null;
let agendaVisible = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function useSelectedEvent() {
  return useSyncExternalStore(subscribe, () => selected, () => null);
}

export function selectEvent(id: string | null) {
  if (selected === id) return;
  selected = id;
  if (id && typeof window !== 'undefined' && window.innerWidth < AUTO_COLLAPSE_BELOW) tempCollapsed = true;
  if (!id) tempCollapsed = null;
  emit();
}

// Menú lateral contraído o expandido. La elección de la persona se guarda en el navegador;
// al abrir una ficha en pantallas no tan anchas se contrae solo y vuelve como estaba al cerrarla.
const SIDEBAR_KEY = 'bora.sidebarCollapsed';
let prefCollapsed = Platform.OS === 'web' && typeof localStorage !== 'undefined' && localStorage.getItem(SIDEBAR_KEY) === '1';
let tempCollapsed: boolean | null = null;

export function useSidebarCollapsed() {
  return useSyncExternalStore(subscribe, () => tempCollapsed ?? prefCollapsed, () => false);
}

export function toggleSidebar() {
  prefCollapsed = !(tempCollapsed ?? prefCollapsed);
  tempCollapsed = null;
  try { localStorage.setItem(SIDEBAR_KEY, prefCollapsed ? '1' : '0'); } catch { /* sin almacenamiento: solo esta visita */ }
  emit();
}

// La agenda avisa cuando está a la vista en modo escritorio, para abrir ahí la ficha.
export function setAgendaPanel(visible: boolean) {
  agendaVisible = visible;
}

// Abre un evento: en la agenda de escritorio, en la ficha de la derecha; en lo demás, como pantalla.
export function openEvent(id: string) {
  if (agendaVisible) selectEvent(id);
  else router.push({ pathname: '/evento/[id]', params: { id } });
}
