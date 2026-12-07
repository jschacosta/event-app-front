import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

// Solo enlaces http(s): un "javascript:" o "data:" (por ejemplo, desde un recolector) no se abre.
export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

// Abre un enlace externo. En la web va con noopener: la página abierta no puede cambiar la pestaña de Bora.
export async function openExternalLink(url: string | null | undefined): Promise<void> {
  const seguro = safeExternalUrl(url);
  if (!seguro) return;
  if (Platform.OS === 'web') {
    window.open(seguro, '_blank', 'noopener,noreferrer');
    return;
  }
  await WebBrowser.openBrowserAsync(seguro);
}
