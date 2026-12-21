// Estadísticas anónimas para el admin de riodiferente: qué página se abrió, qué evento, el idioma del
// teléfono (de ahí sale el país probable) y, en la primera página, de dónde llegó la persona.
// No se manda nada personal; el servidor no guarda la IP (ver rio-eventos-back/src/apiServices/visitas).
import { getLocales } from 'expo-localization';
import { Platform } from 'react-native';
import { API_URL } from '@/config/api';

type Seccion = 'inicio' | 'evento' | 'mapa' | 'dia' | 'experiencias' | 'hilos' | 'guia' | 'chats' | 'perfil' | 'canal' | 'acceso' | 'otra';
type Origen = 'riodiferente' | 'instagram' | 'google' | 'facebook' | 'whatsapp' | 'tiktok' | 'otro' | 'directo';

const ID = /^[a-f0-9]{24}$/;

// Ruta de expo-router (sin grupos) → sección y evento.
function leerRuta(ruta: string): { seccion: Seccion; evento?: string } | null {
  const partes = ruta.split('/').filter(Boolean);
  const [a, b, c] = partes;
  if (!a) return { seccion: 'inicio' };
  if (a === 'evento' && b && ID.test(b)) return c && c !== 'index' ? null : { seccion: 'evento', evento: b }; // el chat y los hilos de un evento no cuentan como otra vista
  if (a === 'mapa') return { seccion: 'mapa' };
  if (a === 'dia') return { seccion: 'dia' };
  if (a === 'experiencias') return { seccion: 'experiencias' };
  if (a === 'hilos') return { seccion: 'hilos' };
  if (b === 'hilos') return { seccion: 'guia' };
  if (a === 'chats') return { seccion: 'chats' };
  if (a === 'perfil') return b ? null : { seccion: 'perfil' };
  if (a === 'canal') return { seccion: 'canal' };
  if (a === 'auth' || a === 'bienvenida' || a === 'onboarding') return { seccion: 'acceso' };
  return { seccion: 'otra' };
}

// De dónde llegó: ?utm_source=… o la página anterior (solo en la web, y solo en la primera vista).
function leerOrigen(): Origen {
  try {
    const utm = new URLSearchParams(window.location.search).get('utm_source')?.toLowerCase() ?? '';
    let ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : ''; } catch { /* referrer raro */ }
    const fuente = `${utm} ${ref}`;
    if (!fuente.trim() || ref.endsWith('boraparty.com')) return utm ? 'otro' : 'directo';
    if (fuente.includes('riodiferente')) return 'riodiferente';
    if (fuente.includes('instagram')) return 'instagram';
    if (/google\.|\bgoogle\b/.test(fuente)) return 'google';
    if (/facebook|fb\.|\bfb\b/.test(fuente)) return 'facebook';
    if (fuente.includes('whatsapp') || /\bwa\.me\b/.test(fuente)) return 'whatsapp';
    if (fuente.includes('tiktok')) return 'tiktok';
    return 'otro';
  } catch {
    return 'directo';
  }
}

function idiomaYRegion() {
  const l = getLocales()[0];
  const idioma = l?.languageCode?.toLowerCase();
  const region = l?.regionCode?.toUpperCase();
  return {
    idioma: idioma && /^[a-z]{2}$/.test(idioma) ? idioma : undefined,
    region: region && /^[A-Z]{2}$/.test(region) ? region : undefined,
  };
}

function dispositivo() {
  if (Platform.OS !== 'web') return 'app';
  return /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'movil' : 'pc';
}

let primera = true;
let ultima = '';

export function registrarVisita(ruta: string, token: string | null) {
  if (__DEV__ || ruta === ultima) return;
  const leida = leerRuta(ruta);
  if (!leida) return;
  ultima = ruta;
  const cuerpo = {
    ...leida,
    ...idiomaYRegion(),
    dispositivo: dispositivo(),
    ...(primera && Platform.OS === 'web' ? { origen: leerOrigen() } : {}),
  };
  primera = false;
  fetch(`${API_URL}/api/visitas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(cuerpo),
    keepalive: true,
  }).catch(() => { /* sin señal: no importa */ });
}
