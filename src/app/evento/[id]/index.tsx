import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cargando } from '@/components/cargando';
import { HojaAsistentes, type EstadoAsistencia } from '@/components/asistentes';
import { Banderas } from '@/components/bandera';
import { BotonPrincipal, Icono, Texto } from '@/components/ui';
import { EnInternet } from '@/components/en-internet';
import { AdelantoCanal } from '@/components/chat/vista-previa';
import { LoQueHayQueSaber } from '@/components/lo-que-hay-que-saber';
import { AvisoSinConexion } from '@/components/aviso-sin-conexion';
import { HojaResponder, ListaHilos, LoQueDicen, pedirSesion, useOpiniones } from '@/components/opiniones';
import { Caras, useYaAqui } from '@/components/ya-aqui';
import { FormPrevia, ListaPrevias, MiPrevia } from '@/components/previas';
import { IconoBora } from '@/components/iconos-bora';
import { FuenteTitulo } from '@/constants/theme';
import { useSesion } from '@/context/sesion';
import { useTheme } from '@/hooks/use-theme';
import { api, quiereAviso, type Evento, type Previa } from '@/lib/api';
import { actualizarEnListas, eventoConocido, guardarDetalle } from '@/lib/eventos-cache';
import { cuandoVuelvaLaConexion } from '@/lib/conexion';
import { cargarPlanes } from '@/lib/planes';
import { fechaGuardado, guardado, pedir } from '@/lib/precarga';
import { compartirEvento } from '@/lib/compartir-evento';
import { activarNotificaciones, programarAvisoLocal } from '@/lib/notificaciones';
import { recordatorioAlMarcar } from '@/lib/recordatorios';
import { HojaComoLlegar } from '@/components/como-llegar';
import { agregarAlCalendario } from '@/lib/agregar-calendario';
import { FilaRecordatorio } from '@/components/recordatorio';
import { diaCorto, diasDesdeHoy, hora, precioTexto, tituloDia } from '@/lib/fechas';
import { colorEtiquetaGenero, nombreGenero } from '@/lib/generos';
import { PortadaSinFoto } from '@/components/portada-sin-foto';
import { FotoEvento } from '@/components/foto-evento';
import { RespaldoEvento } from '@/components/respaldo-evento';
import { avisar } from '@/lib/avisos';
import { CHAT_ACTIVO, GUIAS_ACTIVAS } from '@/lib/funciones';
import { GuiasDeEvento } from '@/components/guias-evento';
import { openExternalLink } from '@/lib/open-link';
import { selectEvent } from '@/lib/desktop';

// Ficha de un evento, como un afiche: el título va sobre la foto. Debajo, los datos en dos columnas
// (cuándo / dónde), "¿Vas?" compacto y quién va. En fiestas que se repiten, además: "Lo que dicen"
// (respuestas rápidas de quienes fueron) y pestañas Hilos / Info, compartidas por todas sus fechas.
// Abajo, fijo: el chat de la previa y "Estoy aquí".
type Estado = 'voy' | 'talvez' | 'previa';
const OPCIONES: { id: Estado; icono: 'checkmark' | 'questionmark' | 'wineglass' }[] = [
  { id: 'voy', icono: 'checkmark' },
  { id: 'talvez', icono: 'questionmark' },
  { id: 'previa', icono: 'wineglass' },
];
type Pestana = 'hilos' | 'info';

function BotonFoto({ icono, etiqueta, onPress }: { icono: 'chevron.left' | 'square.and.arrow.up' | 'xmark'; etiqueta: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={etiqueta} hitSlop={8} style={({ pressed }) => [styles.botonFoto, pressed && { opacity: 0.7 }]}>
      <Icono nombre={icono} tamano={17} color="#FFFFFF" peso="semibold" />
    </Pressable>
  );
}

// Columna de dato: rótulo chico, valor y una línea extra (o un enlace).
function Columna({ rotulo, valor, extra }: { rotulo: string; valor: string; extra?: ReactNode }) {
  return (
    <View style={{ flex: 1, gap: 1 }}>
      <Texto v="mini" secundario style={{ fontWeight: '600' }}>{rotulo}</Texto>
      <Texto v="cuerpoFuerte" style={{ fontSize: 15, lineHeight: 19 }} numberOfLines={2}>{valor}</Texto>
      {extra}
    </View>
  );
}

const NOMBRE_FUENTE: Record<string, string> = { sympla: 'Sympla', eventbrite: 'Eventbrite' };

function cuantoFalta(inicio: string, fin: string, ahora: number, tr: (k: string, o?: Record<string, unknown>) => string) {
  const a = new Date(inicio).getTime();
  if (ahora >= new Date(fin).getTime()) return tr('evento.yaTermino');
  if (ahora >= a) return tr('evento.termina', { hora: hora(fin) });
  const min = Math.round((a - ahora) / 60000);
  if (min >= 24 * 60) return tr('evento.termina', { hora: hora(fin) });
  const tiempo = min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`;
  return tr('evento.empiezaEn', { tiempo });
}

export default function EventoScreen() {
  const { id, responder } = useLocalSearchParams<{ id: string; responder?: string }>();
  return <EventDetail id={id} responder={responder} />;
}

// La ficha en sí. En la agenda de escritorio se muestra a la derecha de la lista (panel):
// sin botón de volver, y las otras fechas se abren en el mismo panel.
export function EventDetail({ id, responder, panel }: { id: string; responder?: string; panel?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { token, usuario } = useSesion();
  const { t: tr } = useTranslation();
  // Al instante con lo que ya trae la lista (o lo que se abrió antes); el detalle completo llega por detrás.
  const [evento, setEvento] = useState<Evento | null>(() => guardado<{ evento: Evento }>(`/events/${id}`, token)?.evento ?? eventoConocido(id));
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [editandoPrevia, setEditandoPrevia] = useState(false);
  const [asistentes, setAsistentes] = useState<EstadoAsistencia | null>(null);
  const [pestana, setPestana] = useState<Pestana>('hilos');
  const [respondiendo, setRespondiendo] = useState(false);
  const [llegar, setLlegar] = useState(false);
  const aqui = useYaAqui(evento);
  const opiniones = useOpiniones(id, token, Boolean(evento?.recurrente));
  // Desde el aviso "¿Cómo estuvo?" de la agenda: se abren las preguntas de esa fecha apenas cargan.
  const [avisoAbierto, setAvisoAbierto] = useState(false);
  if (responder && token && opiniones.datos && !avisoAbierto) {
    setAvisoAbierto(true);
    setRespondiendo(true);
  }
  const [ahora] = useState(() => Date.now());
  const navigation = useNavigation();
  const [montarResto, setMontarResto] = useState(false);
  useEffect(() => {
    const listo = () => setMontarResto(true);
    const quitar = navigation.addListener('transitionEnd' as never, listo);
    const respaldo = setTimeout(listo, 450); // por si la pantalla se abrió sin animación
    return () => { quitar(); clearTimeout(respaldo); };
  }, [navigation]);

  const cargar = useCallback(async () => {
    try {
      // Si se precargó al tocar la fila (precarga.ts), esta es la misma petición: no se repite.
      const r = await pedir<{ evento: Evento }>(`/events/${id}`, token);
      setEvento(r.evento);
      guardarDetalle(r.evento);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr('evento.errorCarga'));
    }
  }, [id, token, tr]);

  useEffect(() => { cargar(); }, [cargar]);
  // Volvió la señal: la ficha (y sus opiniones) se actualizan solas.
  const recargarOpiniones = opiniones.recargar;
  useEffect(() => cuandoVuelvaLaConexion(() => {
    cargar();
    if (evento?.recurrente) recargarOpiniones();
  }), [cargar, recargarOpiniones, evento?.recurrente]);

  // Voy / Tal vez / Previa: el botón cambia al instante y se guarda por detrás.
  // Si el servidor falla, vuelve a como estaba. Solo cuenta la respuesta del último toque.
  const ultimoToque = useRef(0);
  const marcar = async (estado: Estado | null, solo = evento?.miAsistencia?.solo ?? false, previa?: Previa) => {
    if (!token) {
      pedirSesion(tr, 'voy', `/evento/${id}`);
      return;
    }
    const antes = evento ? { asistencia: evento.asistencia, miAsistencia: evento.miAsistencia } : null;
    const toque = ++ultimoToque.current;
    if (evento) {
      const optimista = cambioOptimista(evento, estado, estado ? solo : false, previa);
      setEvento((e) => (e ? { ...e, ...optimista } : e));
    }
    if (previa) setGuardando(true);
    try {
      const r = await api<Pick<Evento, 'asistencia' | 'miAsistencia'>>(`/events/${id}/asistencia`, {
        metodo: 'POST', token, body: { estado, solo: estado ? solo : false, ...(previa ? { previa } : {}) },
      });
      if (toque !== ultimoToque.current) return; // ya hubo otro toque después: manda ese
      setEvento((e) => (e ? { ...e, ...r } : e));
      if (previa) {
        setEditandoPrevia(false);
        cargar(); // la lista de previas de la ficha
      }
      actualizarEnListas(id, r); // el inicio y Canales muestran el cambio al volver, sin recargar
      cargarPlanes(true); // "Mis planes" en Perfil (y su copia sin señal)
      if (estado === 'voy') activarNotificaciones(token, { preguntar: true });
      // Recordatorio con lo que eligió para este evento (2 h antes si no eligió nada).
      if (evento) recordatorioAlMarcar(evento, estado);
    } catch (e) {
      if (toque === ultimoToque.current && antes) setEvento((ev) => (ev ? { ...ev, ...antes } : ev));
      avisar(tr('evento.noSePudoGuardar'), e instanceof Error ? e.message : '');
    } finally {
      if (previa) setGuardando(false);
    }
  };

  const alternarAqui = async () => {
    const { r, error: e } = await aqui.marcar(!aqui.mio);
    if (e) avisar(tr('evento.noSePudoGuardar'), e);
    else if (r) {
      setEvento((ev) => (ev ? { ...ev, ...r } : ev));
      actualizarEnListas(id, r);
      if (!aqui.mio && evento?.recurrente) {
        // Al llegar: push si se puede; si no, el aviso queda programado en el teléfono.
        if (quiereAviso(usuario, 'opinion')) activarNotificaciones(token, { preguntar: true }).then((push) => { if (!push) programarAvisoLocal(evento); });
      }
    }
  };

  if (!evento) {
    return (
      <View style={[styles.centro, { backgroundColor: t.background }]}>
        {error ? <Texto secundario>{error}</Texto> : <Cargando />}
      </View>
    );
  }

  const a = evento.asistencia;
  const mio = evento.miAsistencia ?? null;
  const cuando = diasDesdeHoy(evento.inicio) <= 0 ? tr('fechas.hoy') : tituloDia(evento.inicio);
  const enCurso = ahora >= new Date(evento.inicio).getTime() && ahora < new Date(evento.fin).getTime();
  const precio = precioTexto(evento.precioDesde);
  const lugar = evento.lugar ?? evento.barrio ?? '';
  const hayGente = Boolean(a && a.van + a.talvez + a.previa > 0);
  const repite = Boolean(evento.recurrente);
  const resumen = hayGente
    ? [a!.van ? tr('agenda.van', { count: a!.van }) : null, a!.talvez ? tr('evento.nTalvez', { count: a!.talvez }) : null, a!.previa ? tr('evento.nPrevia', { count: a!.previa }) : null].filter(Boolean).join(', ')
    : tr('evento.nadieTodavia');

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 90 }}>
        {/* Afiche: foto con el título encima. */}
        <View style={[styles.afiche, { backgroundColor: t.backgroundElement, paddingTop: insets.top + 56 }]}>
          <PortadaSinFoto genero={evento.generos[0]} />
          <RespaldoEvento evento={evento} letra={96} />{evento.imagen ? <FotoEvento url={evento.imagen} tamano="grande" style={StyleSheet.absoluteFill} transition={120} /> : null}
          <LinearGradient colors={['rgba(18,10,23,0.35)', 'rgba(18,10,23,0)', 'rgba(18,10,23,0.92)']} locations={[0, 0.3, 1]} style={StyleSheet.absoluteFill} />
          <View style={styles.aficheTexto}>
            <View style={styles.etiquetas}>
              {enCurso ? (
                <View style={[styles.etiqueta, { backgroundColor: t.sun }]}>
                  <Texto v="mini" style={{ color: t.onSun, fontWeight: '800' }}>{tr('agenda.enVivo')}</Texto>
                </View>
              ) : null}
              {evento.generos.slice(0, 2).map((g) => (
                <View key={g} style={[styles.etiqueta, { backgroundColor: colorEtiquetaGenero(g) }]}>
                  <Texto v="mini" style={{ color: '#FFFFFF', fontWeight: '700' }}>{nombreGenero(g)}</Texto>
                </View>
              ))}
            </View>
            <Texto style={styles.titulo} numberOfLines={3}>{evento.titulo}</Texto>
            {repite ? (
              <View style={styles.repite}>
                <Icono nombre="repeat" tamano={12} color="#FFFFFF" peso="bold" />
                <Texto v="pie" style={{ color: '#FFFFFF', fontWeight: '700' }}>{tr('evento.seRepite', { count: evento.fechasSerie ?? 2 })}</Texto>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.contenido}>
          <AvisoSinConexion desde={fechaGuardado(`/events/${id}`, token)} style={{ marginTop: 14 }} />
          {/* Datos en dos columnas. */}
          <View style={[styles.datos, { borderBottomColor: t.separator }]}>
            <Columna
              rotulo={cuando}
              valor={`${hora(evento.inicio)} – ${hora(evento.fin)}`}
              extra={(
                <>
                  <Texto v="pie" style={{ color: enCurso ? t.live : t.textSecondary, fontWeight: enCurso ? '700' : '400' }}>{cuantoFalta(evento.inicio, evento.fin, ahora, tr)}</Texto>
                  {enCurso ? null : (
                    <Pressable onPress={() => agregarAlCalendario(evento)} hitSlop={8} accessibilityRole="button" style={styles.llegar}>
                      {({ pressed }) => (
                        <>
                          <IconoBora nombre="calendario" tamano={14} color={t.accentText} />
                          <Texto v="pie" style={{ color: t.accentText, fontWeight: '700', opacity: pressed ? 0.5 : 1 }}>{tr('evento.agregarCalendario')}</Texto>
                        </>
                      )}
                    </Pressable>
                  )}
                </>
              )}
            />
            <View style={[styles.divisor, { backgroundColor: t.separator }]} />
            <Columna
              rotulo={evento.barrio && evento.lugar ? evento.barrio : tr('evento.mapa')}
              valor={lugar}
              extra={(
                <Pressable onPress={() => setLlegar(true)} hitSlop={8} accessibilityRole="button" style={styles.llegar}>
                  {({ pressed }) => (
                    <>
                      <IconoBora nombre="ruta" tamano={14} color={t.accentText} />
                      <Texto v="pie" style={{ color: t.accentText, fontWeight: '700', opacity: pressed ? 0.5 : 1 }}>{tr('llegar.titulo')}</Texto>
                    </>
                  )}
                </Pressable>
              )}
            />
          </View>
          <View style={[styles.precio, { borderBottomColor: t.separator }]}>
            <Texto v="detalle" style={{ fontWeight: '700' }}>{precio ?? tr('evento.entradasNo')}</Texto>
            {evento.linkEntradas ? (
              <Pressable onPress={() => openExternalLink(evento.linkEntradas)} hitSlop={8} style={styles.enlace}>
                <Texto v="detalle" style={{ color: t.accentText, fontWeight: '700' }}>
                  {`${tr('evento.comprarEntradas')}${NOMBRE_FUENTE[evento.fuente ?? ''] ? ` (${NOMBRE_FUENTE[evento.fuente ?? '']})` : ''}`}
                </Texto>
                <Icono nombre="chevron.right" tamano={11} color={t.accentText} peso="bold" />
              </Pressable>
            ) : null}
          </View>

          {/* ¿Vas? */}
          <View style={styles.opciones}>
            {OPCIONES.map((o) => {
              const activo = mio?.estado === o.id;
              return (
                <Pressable
                  key={o.id}
                  onPress={() => marcar(activo ? null : o.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: activo }}
                  style={({ pressed }) => [styles.opcion, activo ? { backgroundColor: t.text } : { backgroundColor: t.backgroundElement }, pressed && { opacity: 0.75 }]}>
                  <Icono nombre={o.icono} tamano={13} color={activo ? t.background : t.textSecondary} peso="bold" />
                  <Texto v="detalle" style={{ fontWeight: '700', color: activo ? t.background : t.text }}>{tr(`evento.opcion.${o.id}`)}</Texto>
                </Pressable>
              );
            })}
          </View>
          {/* Previa: dónde y, si quiere, a qué hora. Con eso los demás pueden llegar aunque no haya chat. */}
          {mio?.estado === 'previa' ? (
            mio.previa && !editandoPrevia
              ? <MiPrevia previa={mio.previa} onEditar={() => setEditandoPrevia(true)} />
              : <FormPrevia key={mio.previa?.lugar ?? 'nueva'} previa={mio.previa ?? null} horaInicio={hora(evento.inicio)} guardando={guardando}
                  onGuardar={(p) => marcar('previa', mio.solo, p)} />
          ) : null}
          {mio ? (
            <Pressable onPress={() => marcar(mio.estado, !mio.solo)} accessibilityRole="checkbox" accessibilityState={{ checked: mio.solo }} style={styles.casilla}>
              <View style={[styles.cajita, mio.solo ? { backgroundColor: t.accent, borderColor: t.accent } : { borderColor: t.chevron }]}>
                {mio.solo ? <Icono nombre="checkmark" tamano={11} color={t.onAccent} peso="bold" /> : null}
              </View>
              <Texto v="pie" secundario>{tr('evento.voySoloGrupo')}</Texto>
            </Pressable>
          ) : null}
          <FilaRecordatorio evento={evento} />

          {/* Quién va. */}
          <Pressable
            onPress={token && hayGente ? () => setAsistentes(a!.van ? 'voy' : a!.talvez ? 'talvez' : 'previa') : undefined}
            disabled={!token || !hayGente}
            style={({ pressed }) => [styles.quienVa, pressed && { opacity: 0.6 }]}>
            {aqui.abierto && aqui.personas.length ? (
              <Caras personas={aqui.personas} tam={26} max={5} borde={t.background} />
            ) : a?.paisesTop.length ? (
              <Banderas codigos={a.paisesTop} alto={13} max={5} />
            ) : null}
            <View style={{ flex: 1 }}>
              <Texto v="detalle" style={{ fontWeight: '600' }} numberOfLines={2}>{resumen}</Texto>
              {aqui.abierto && aqui.total ? (
                <Texto v="pie" style={{ color: t.accentText, fontWeight: '700' }}>{tr('evento.aquiAhora', { count: aqui.total })}</Texto>
              ) : a && a.solos > 0 ? (
                <Texto v="pie" secundario>{tr('evento.vanSolosN', { n: a.solos })}</Texto>
              ) : null}
            </View>
            {token && hayGente ? <Icono nombre="chevron.right" tamano={12} color={t.chevron} peso="bold" /> : null}
          </Pressable>

          {evento.previas?.length ? <ListaPrevias previas={evento.previas} /> : null}

          {/* Lo de más abajo se monta al terminar la animación de entrada: la pantalla abre sin esperar a dibujarlo. */}
          {montarResto ? (
            <>
          {evento.chatAbierto && CHAT_ACTIVO ? (
            <View style={{ paddingTop: 14 }}>
              <AdelantoCanal eventoId={evento.id} onPress={() => router.push({ pathname: '/evento/[id]/chat', params: { id: evento.id } })} />
            </View>
          ) : null}

          {repite ? (
            <>
              <LoQueDicen datos={opiniones.datos} onResponder={() => (token ? setRespondiendo(true) : pedirSesion(tr, 'opinar', `/evento/${id}`))} />
              {evento.notaBora ? <View style={{ paddingTop: 22 }}><LoQueHayQueSaber nota={evento.notaBora} /></View> : null}
              {GUIAS_ACTIVAS && evento.guias?.length ? <View style={{ paddingTop: 22 }}><GuiasDeEvento guias={evento.guias} ciudad={evento.ciudad} /></View> : null}
              {/* Lo de Google va aparte y debajo de lo de Bora (en eventos de una fecha, en la info). */}
              {evento.lugarGoogle ? <View style={{ paddingTop: 22, paddingBottom: 10 }}><EnInternet lugar={evento.lugarGoogle} /></View> : null}
              <View style={[styles.pestanas, { borderBottomColor: t.separator }]}>
                {(['hilos', 'info'] as Pestana[]).map((p) => (
                  <Pressable key={p} onPress={() => setPestana(p)} accessibilityRole="tab" accessibilityState={{ selected: pestana === p }}
                    style={[styles.pestana, pestana === p && { borderBottomColor: t.accent }]}>
                    <Texto style={[styles.textoPestana, { color: pestana === p ? t.text : t.textSecondary }]}>
                      {p === 'info' ? tr('evento.info') : opiniones.hilos?.length ? `${tr('opiniones.hilos')} ${opiniones.hilos.length}` : tr('opiniones.hilos')}
                    </Texto>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}

          {repite && pestana === 'hilos' ? (
            <Animated.View entering={FadeIn.duration(160)}>
              <ListaHilos
                eventoId={evento.id}
                token={token}
                hilos={opiniones.hilos}
                setHilos={opiniones.setHilos}
                orden={opiniones.orden}
                setOrden={opiniones.setOrden}
              />
            </Animated.View>
          ) : (
            <Animated.View entering={FadeIn.duration(160)} style={{ gap: 18, paddingTop: 14 }}>
              {evento.descripcion ? <Texto v="detalle" style={{ fontSize: 15, lineHeight: 22 }}>{evento.descripcion}</Texto> : null}
              {evento.otrasFechas?.length ? (
                <View style={{ gap: 8 }}>
                  <Texto v="seccion" style={{ fontSize: 18 }}>{tr('evento.otrasFechas')}</Texto>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }} style={{ marginHorizontal: -16 }}>
                    {evento.otrasFechas.map((f) => (
                      <Pressable
                        key={f.id}
                        onPress={() => (panel ? selectEvent(f.id) : router.replace({ pathname: '/evento/[id]', params: { id: f.id } }))}
                        style={({ pressed }) => [styles.otraFecha, { backgroundColor: t.backgroundElement }, pressed && { opacity: 0.6 }]}>
                        <Texto v="mini" secundario style={{ fontWeight: '700' }}>{diaCorto(f.inicio)}</Texto>
                        <Texto style={styles.horaFecha}>{hora(f.inicio)}</Texto>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              ) : null}
              {!repite && evento.notaBora ? <LoQueHayQueSaber nota={evento.notaBora} /> : null}
              {!repite && GUIAS_ACTIVAS && evento.guias?.length ? <GuiasDeEvento guias={evento.guias} ciudad={evento.ciudad} /> : null}
              {!repite && evento.lugarGoogle ? <EnInternet lugar={evento.lugarGoogle} /> : null}
            </Animated.View>
          )}
            </>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.arriba, { top: insets.top + 8 }]}>
        {panel ? <BotonFoto icono="xmark" etiqueta={tr('escritorio.cerrarFicha')} onPress={() => selectEvent(null)} /> : <BotonFoto icono="chevron.left" etiqueta={tr('comun.volver')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
        <BotonFoto icono="square.and.arrow.up" etiqueta={tr('comun.compartir')} onPress={() => compartirEvento(evento.id, `${evento.titulo} · ${cuando} ${hora(evento.inicio)} · ${lugar}`)} />
      </View>

      {CHAT_ACTIVO || evento.linkEntradas || (aqui.abierto && token) ? (
      <View style={[styles.barraInferior, { paddingBottom: Math.max(insets.bottom, 10), backgroundColor: t.background, borderTopColor: t.separator }]}>
        <View style={{ flex: 1 }}>
          {CHAT_ACTIVO ? (
            <BotonPrincipal
              texto={evento.chatAbierto ? tr('evento.entrarChat') : tr('evento.chatAbre', { dia: diaCorto(evento.chatAbreEn) })}
              deshabilitado={!evento.chatAbierto}
              onPress={() => router.push({ pathname: '/evento/[id]/chat', params: { id: evento.id } })}
            />
          ) : evento.linkEntradas ? (
            // En la web, sin chat, lo principal es llegar a las entradas.
            <BotonPrincipal texto={tr('evento.comprarEntradas')} onPress={() => openExternalLink(evento.linkEntradas)} />
          ) : null}
        </View>
        {aqui.abierto && token ? (
          <Pressable
            onPress={alternarAqui}
            disabled={aqui.ocupado}
            accessibilityRole="button"
            accessibilityLabel={tr(aqui.mio ? 'evento.quitarAqui' : 'evento.marcarAqui')}
            accessibilityState={{ selected: aqui.mio }}
            style={({ pressed }) => [styles.botonAqui, aqui.mio ? { backgroundColor: t.sun } : { backgroundColor: t.backgroundElement }, pressed && { opacity: 0.7 }]}>
            {aqui.ocupado ? <Cargando chico color={t.text} /> : (
              <Icono nombre={aqui.mio ? 'checkmark.circle.fill' : 'location.fill'} tamano={20} color={aqui.mio ? t.onSun : t.text} />
            )}
          </Pressable>
        ) : null}
      </View>
      ) : null}
      <HojaResponder
        visible={respondiendo}
        datos={opiniones.datos}
        eventoId={evento.id}
        token={token}
        fechaInicial={responder}
        onCerrar={() => setRespondiendo(false)}
        onListo={opiniones.recargar}
      />
      <HojaComoLlegar evento={evento} visible={llegar} onCerrar={() => setLlegar(false)} />
      <HojaAsistentes visible={Boolean(asistentes)} eventoId={evento.id} inicial={asistentes ?? 'voy'} onCerrar={() => setAsistentes(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  afiche: { minHeight: 300, justifyContent: 'flex-end', overflow: 'hidden' },
  aficheTexto: { padding: 16, paddingBottom: 14, gap: 8 },
  etiquetas: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  etiqueta: { height: 19, paddingHorizontal: 6, borderRadius: 3, justifyContent: 'center' },
  titulo: { color: '#FFFFFF', fontFamily: FuenteTitulo.cursiva, fontSize: 38, lineHeight: 38, paddingRight: 3 },
  contenido: { paddingHorizontal: 16, width: '100%', alignSelf: 'center' },
  datos: { flexDirection: 'row', gap: 14, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  divisor: { width: StyleSheet.hairlineWidth },
  precio: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  enlace: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  opciones: { flexDirection: 'row', gap: 6, marginTop: 14 },
  opcion: { flex: 1, height: 38, borderRadius: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  casilla: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  cajita: { width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  quienVa: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
  pestanas: { flexDirection: 'row', gap: 22, borderBottomWidth: StyleSheet.hairlineWidth, marginTop: 14 },
  pestana: { paddingBottom: 8, borderBottomWidth: 2.5, borderBottomColor: 'transparent', marginBottom: -StyleSheet.hairlineWidth },
  textoPestana: { fontFamily: FuenteTitulo.negrita, fontSize: 19, lineHeight: 22 },
  repite: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  otraFecha: { minWidth: 76, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 6, alignItems: 'center' },
  horaFecha: { fontFamily: FuenteTitulo.cursiva, fontSize: 20, lineHeight: 22, paddingRight: 1 },
  arriba: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  botonFoto: { width: 36, height: 36, borderRadius: 8, backgroundColor: 'rgba(18,10,23,0.5)', alignItems: 'center', justifyContent: 'center' },
  barraInferior: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  llegar: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  botonAqui: { width: 44, height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});

// Lo que se ve apenas se toca Voy / Tal vez / Previa, antes de que responda el servidor.
const CLAVE_CONTEO = { voy: 'van', talvez: 'talvez', previa: 'previa' } as const;
function cambioOptimista(evento: Evento, estado: Estado | null, solo: boolean, previa?: Previa): Pick<Evento, 'asistencia' | 'miAsistencia'> {
  const mio = evento.miAsistencia ?? null;
  const base = evento.asistencia;
  let asistencia = base;
  if (base) {
    const a = { ...base };
    if (mio) {
      a[CLAVE_CONTEO[mio.estado]] = Math.max(0, a[CLAVE_CONTEO[mio.estado]] - 1);
      if (mio.solo) a.solos = Math.max(0, a.solos - 1);
    }
    if (estado) {
      a[CLAVE_CONTEO[estado]] += 1;
      if (solo) a.solos += 1;
    }
    asistencia = a;
  }
  const miAsistencia = estado
    ? { ...(mio ?? {}), estado, solo, previa: estado === 'previa' ? previa ?? mio?.previa ?? null : null }
    : null;
  return { asistencia, miAsistencia };
}
