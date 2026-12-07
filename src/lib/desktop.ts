import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

// Bora en el computador (solo web): desde 1024 px el menú va a la izquierda y la agenda
// se ve como lista + ficha. Entre 700 y 1024 px, una columna centrada con la barra abajo.
export const DESKTOP_MIN = 1024;
export const TABLET_MIN = 700;
export const SIDEBAR_WIDTH = 232;
export const COLUMN_WIDTH = 720;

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
