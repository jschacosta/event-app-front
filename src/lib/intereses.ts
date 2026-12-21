import { idiomaActual } from '@/lib/i18n';

// Debe coincidir con INTERESES del backend (users/model.js). Nombres en los 5 idiomas de la app.
type Fila = { id: string; es: string; en: string; pt: string; fr: string; de: string };
const DATOS: Fila[] = [
  { id: 'samba', es: 'Samba', en: 'Samba', pt: 'Samba', fr: 'Samba', de: 'Samba' },
  { id: 'funk', es: 'Funk', en: 'Funk', pt: 'Funk', fr: 'Funk', de: 'Funk' },
  { id: 'electronica', es: 'Electrónica', en: 'Electronic', pt: 'Eletrônica', fr: 'Électro', de: 'Elektro' },
  { id: 'pagode', es: 'Pagode', en: 'Pagode', pt: 'Pagode', fr: 'Pagode', de: 'Pagode' },
  { id: 'forro', es: 'Forró', en: 'Forró', pt: 'Forró', fr: 'Forró', de: 'Forró' },
  { id: 'hiphop', es: 'Hip hop', en: 'Hip-hop', pt: 'Hip-hop', fr: 'Hip-hop', de: 'Hip-Hop' },
  { id: 'lgbt', es: 'LGBT+', en: 'LGBTQ+', pt: 'LGBTQIA+', fr: 'LGBTQ+', de: 'LGBTQ+' },
  { id: 'playa', es: 'Playa', en: 'Beach', pt: 'Praia', fr: 'Plage', de: 'Strand' },
  { id: 'trekking', es: 'Trekking', en: 'Hiking', pt: 'Trilhas', fr: 'Randonnée', de: 'Wandern' },
  { id: 'futbol', es: 'Fútbol', en: 'Football', pt: 'Futebol', fr: 'Football', de: 'Fußball' },
  { id: 'gastronomia', es: 'Gastronomía', en: 'Food', pt: 'Gastronomia', fr: 'Gastronomie', de: 'Kulinarik' },
  { id: 'fotografia', es: 'Fotografía', en: 'Photography', pt: 'Fotografia', fr: 'Photo', de: 'Fotografie' },
  { id: 'reggaeton', es: 'Reggaetón', en: 'Reggaeton', pt: 'Reggaeton', fr: 'Reggaeton', de: 'Reggaeton' },
  { id: 'salsa', es: 'Salsa', en: 'Salsa', pt: 'Salsa', fr: 'Salsa', de: 'Salsa' },
  { id: 'rock', es: 'Rock', en: 'Rock', pt: 'Rock', fr: 'Rock', de: 'Rock' },
  { id: 'pop', es: 'Pop', en: 'Pop', pt: 'Pop', fr: 'Pop', de: 'Pop' },
  { id: 'jazz', es: 'Jazz', en: 'Jazz', pt: 'Jazz', fr: 'Jazz', de: 'Jazz' },
  { id: 'mpb', es: 'MPB', en: 'MPB', pt: 'MPB', fr: 'MPB', de: 'MPB' },
  { id: 'sertanejo', es: 'Sertanejo', en: 'Sertanejo', pt: 'Sertanejo', fr: 'Sertanejo', de: 'Sertanejo' },
  { id: 'techno', es: 'Techno', en: 'Techno', pt: 'Techno', fr: 'Techno', de: 'Techno' },
  { id: 'karaoke', es: 'Karaoke', en: 'Karaoke', pt: 'Karaokê', fr: 'Karaoké', de: 'Karaoke' },
  { id: 'bares', es: 'Bares', en: 'Bars', pt: 'Bares', fr: 'Bars', de: 'Bars' },
  { id: 'festivales', es: 'Festivales', en: 'Festivals', pt: 'Festivais', fr: 'Festivals', de: 'Festivals' },
  { id: 'conciertos', es: 'Conciertos', en: 'Concerts', pt: 'Shows', fr: 'Concerts', de: 'Konzerte' },
  { id: 'arte', es: 'Arte', en: 'Art', pt: 'Arte', fr: 'Art', de: 'Kunst' },
  { id: 'museos', es: 'Museos', en: 'Museums', pt: 'Museus', fr: 'Musées', de: 'Museen' },
  { id: 'teatro', es: 'Teatro', en: 'Theater', pt: 'Teatro', fr: 'Théâtre', de: 'Theater' },
  { id: 'cine', es: 'Cine', en: 'Movies', pt: 'Cinema', fr: 'Cinéma', de: 'Kino' },
  { id: 'surf', es: 'Surf', en: 'Surfing', pt: 'Surfe', fr: 'Surf', de: 'Surfen' },
  { id: 'yoga', es: 'Yoga', en: 'Yoga', pt: 'Ioga', fr: 'Yoga', de: 'Yoga' },
  { id: 'deportes', es: 'Deportes', en: 'Sports', pt: 'Esportes', fr: 'Sport', de: 'Sport' },
  { id: 'viajes', es: 'Viajar', en: 'Travel', pt: 'Viajar', fr: 'Voyages', de: 'Reisen' },
  { id: 'intercambio', es: 'Intercambio de idiomas', en: 'Language exchange', pt: 'Troca de idiomas', fr: 'Échange linguistique', de: 'Sprachtausch' },
  { id: 'voluntariado', es: 'Voluntariado', en: 'Volunteering', pt: 'Voluntariado', fr: 'Bénévolat', de: 'Ehrenamt' },
];

const idioma = idiomaActual;

// `nombre` se calcula al leerlo, así que siempre sale en el idioma actual.
export const INTERESES: { id: string; readonly nombre: string }[] = DATOS.map((d) => ({
  id: d.id,
  get nombre() { return d[idioma()]; },
}));

export const nombreInteres = (id: string) => INTERESES.find((i) => i.id === id)?.nombre ?? id;
