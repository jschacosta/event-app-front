// Logo "bora!" (Barlow Condensed Black Italic convertida a trazos: no depende de cargar la letra).
// Claro: tinta con el "!" açaí. Oscuro: blanco con el "!" açaí claro. Sobre fotos o açaí: blanco con "!" maracujá.
// Generado desde bora-web/marca (mismo dibujo que la web y el ícono).
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

const ANCHO = 1889;
const ALTO = 708;
const LETRAS = [
  { d: 'M455 400Q455 377 452 350L430 170Q420 84 382.5 38.0Q345 -8 275 -8Q218 -8 195 38Q193 41 191.0 41.0Q189 41 189 37L186 15Q185 8 180.5 4.0Q176 0 170 0H16Q10 0 6.5 4.0Q3 8 4 15L86 685Q87 692 91.5 696.0Q96 700 102 700H256Q262 700 265.5 696.0Q269 692 268 685L244 483V482Q244 481 245 481Q247 481 256 490Q288 528 341 528Q399 528 427.0 496.0Q455 464 455 400ZM268 342Q268 353 263.5 360.0Q259 367 252 367Q242 367 234.5 358.5Q227 350 225 335L207 185Q205 171 210.0 162.0Q215 153 225 153Q235 153 241.5 161.5Q248 170 250 185L268 335Z', t: 'translate(-4 700) scale(1 -1)' },
  { d: 'M17 142Q17 150 19 170L41 350Q51 431 112.0 479.5Q173 528 270 528Q359 528 407.0 487.0Q455 446 455 376Q455 368 453 350L431 170Q420 85 361.5 38.5Q303 -8 204 -8Q114 -8 65.5 31.0Q17 70 17 142ZM251 185 269 335Q270 349 265.0 358.0Q260 367 250 367Q239 367 231.5 358.0Q224 349 222 335L203 185Q201 171 207.0 162.0Q213 153 223 153Q233 153 241.0 162.0Q249 171 251 185Z', t: 'translate(422 700) scale(1 -1)' },
  { d: 'M368 517Q376 512 373 498L329 341Q327 333 323.0 331.0Q319 329 311 331Q302 334 289 334Q269 334 255 327Q240 320 230.0 304.5Q220 289 218 273L186 16Q185 9 181.0 5.0Q177 1 170 1H17Q10 1 6.5 5.0Q3 9 4 16L64 505Q65 512 69.5 516.0Q74 520 80 520H234Q240 520 243.5 516.0Q247 512 246 505L243 482Q243 478 244.5 477.5Q246 477 248 480Q278 527 330 527Q353 527 368 517Z', t: 'translate(849 700) scale(1 -1)' },
  { d: 'M301 520H455Q461 520 464.5 516.0Q468 512 467 505L407 15Q406 8 402.0 4.0Q398 0 391 0H238Q231 0 227.5 4.0Q224 8 225 15L228 37Q228 41 226.0 41.0Q224 41 222 38Q188 -8 130 -8Q70 -8 43.0 25.0Q16 58 16 121Q16 145 19 170L41 350Q52 439 89.5 483.5Q127 528 196 528Q254 528 276 481Q278 478 280.0 478.5Q282 479 282 483L285 505Q286 512 290.5 516.0Q295 520 301 520ZM246 185 264 335Q266 349 261.0 358.0Q256 367 246 367Q236 367 230.0 358.0Q224 349 222 335L203 185Q201 170 205.5 161.5Q210 153 220 153Q230 153 237.0 162.0Q244 171 246 185Z', t: 'translate(1165 700) scale(1 -1)' },
];
// La «b» sola (y su contorno exterior, sin el hueco) para el cargando de la app.
export const LETRA_B = LETRAS[0].d;
export const LETRA_B_CONTORNO = `${LETRA_B.split('Z')[0]}Z`;

const SIGNO = [
  { d: 'M83 263 117 685Q119 700 133 700H286Q300 700 298 685L228 263Q227 256 222.5 252.0Q218 248 211 248H96Q90 248 86.0 252.0Q82 256 83 263ZM44 82Q44 128 74.5 158.0Q105 188 148 188Q185 188 207.0 166.0Q229 144 229 109Q229 63 199.0 31.5Q169 0 125 0Q89 0 66.5 23.0Q44 46 44 82Z', t: 'translate(1591 700) scale(1 -1)' },
];

type Variante = 'tema' | 'sobreFoto';

export function Logo({ alto = 28, variante = 'tema' }: { alto?: number; variante?: Variante }) {
  const t = useTheme();
  const letra = variante === 'sobreFoto' ? '#FFFFFF' : t.text;
  const acento = variante === 'sobreFoto' ? '#FFC83D' : t.accent;
  return (
    <Svg width={(alto * ANCHO) / ALTO} height={alto} viewBox={`0 0 ${ANCHO} ${ALTO}`} accessibilityRole="image" accessibilityLabel="Bora">
      {LETRAS.map((l, i) => <Path key={i} d={l.d} transform={l.t} fill={letra} />)}
      {SIGNO.map((l, i) => <Path key={`s${i}`} d={l.d} transform={l.t} fill={acento} />)}
    </Svg>
  );
}
