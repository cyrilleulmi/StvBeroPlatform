/**
 * How the gadgets of the mascot are drawn (ERR-60, ERR-61): every gadget is a short list of shapes on the canvas of
 * the octopus (144 × 144 units, its head from 22/12 to 98/84; the picture adds room for the stick on one side, see
 * mascot.ts). The drawings are constants of this module.
 *
 * A shape is written as one line of text: `<kind> <colour> <path>` and options after ` | `:
 * - `o #ffd43b M…` filled and outlined in dark ink
 * - `f #ffd43b M…` filled, no outline
 * - `l3 #212529 M…` a line of this width
 * - `b3 #ffffff55 #212529 M…` filled with the first colour, with a line of the second (a lens)
 * - options: `op=0.6` opacity, `dash=1 4`, `t=rotate(-18)`, `fx=…` (it moves, see `Fx`), `at=60px 0px` (the point it
 *   turns around), `wait=-0.8` (seconds its movement starts later, or with a minus: is already on its way)
 */
/**
 * How a shape moves by itself (mascot-fx.css): `glow` its light pulses, `spin` it turns fast and `turn` slowly,
 * `sway` it swings widely and `nod` a little, `bob` it hops, `float` it rises far and sinks again, `rise` it goes
 * up and fades (steam, bubbles), `fall` it comes down and fades (snow, a drop). A shape with a `t` of its own can
 * only glow: a movement would replace its transform.
 *
 * `frame` is one picture of a display that shows several in turn (a scoreboard): it shows only while it is its
 * turn, which `wait` says (see `FRAMES` and `turnOf`). Where nothing moves no frame shows: what is drawn below them
 * stays, so a frame covers what it replaces.
 */
export type Fx = 'glow' | 'spin' | 'turn' | 'sway' | 'nod' | 'bob' | 'float' | 'rise' | 'fall' | 'frame';

/** A display shows this many pictures in turn, each for this many seconds (mascot-fx.css: `fx-frame`). */
export const FRAMES = { count: 8, seconds: 2 };

/** The `wait` of the frame that shows in the n-th turn of a display, counted from 0: it is already on its way. */
export function turnOf(n: number): number {
  return (n - FRAMES.count) * FRAMES.seconds;
}

export interface Shape {
  d: string;
  /** Fill; none without. */
  f?: string;
  /** Colour and width of the line. */
  s?: string;
  w?: number;
  /** Outlined in dark ink. */
  o?: boolean;
  op?: number;
  dash?: string;
  t?: string;
  fx?: Fx;
  at?: string;
  /** Seconds by which its movement is shifted. */
  wait?: number;
}

/** A colour or a whole design of the octopus. */
export interface Skin {
  skin: string;
  edge: string;
  shine: string;
  spot: string;
  /** Mouth and brows; the dark ink unless the skin is dark itself. */
  ink?: string;
  /** The eyes, where they are not the ink. */
  eye?: string;
  /** See-through, 0 to 1. */
  opacity?: number;
  /** `rainbow`: the colours wander; `aura`: it glows; `flicker`: it flickers like a hologram; `float`: it hovers. */
  fx?: 'rainbow' | 'aura' | 'flicker' | 'float';
  /** Drawn on the head. Everything stays inside its outline. */
  pattern?: Shape[];
  /** Drawn behind the octopus, on its canvas: what belongs to the design and hangs from it, e.g. a cape. */
  back?: Shape[];
}

/** What stands behind the octopus, in a round frame of 140 units around 60/48. */
export interface Background {
  /** A CSS background: a colour or a gradient. */
  fill: string;
  shapes: Shape[];
}

/** The colours of the board of the shelf of trophies. */
export interface Board {
  wood: string;
  /** Its lower edge and the brackets. */
  shade: string;
  /** A light wanders over the cabinet: glass, lava, gold. */
  shine?: boolean;
  /** What the look brings to stand at the two ends of the shelf (ERR-65, E-242). */
  left?: Shape[];
  right?: Shape[];
}

/** What flies around while the octopus moves, by the way it flies (mascot-moves.ts). */
export interface Particles {
  kind: 'rise' | 'fall' | 'burst' | 'shot' | 'cloud' | 'flash';
  shapes: Shape[];
}

/** What the octopus does when it is tapped. */
export interface Move {
  /** The name of its animation in mascot.css. */
  css: string;
  /** How long all of it takes, in milliseconds. */
  ms: number;
  parts: Particles[];
}

/** The drawing of a gadget; which of the parts it has depends on where it is worn. */
export interface Art {
  /** German, as the player reads it. */
  name: string;
  /**
   * What is worn or held, on the canvas of the octopus. What stands on the shelf is drawn on a canvas of its own,
   * 48 wide and 64 high, standing on its lower edge.
   */
  shapes?: Shape[];
  board?: Board;
  /** Hands only: moves the drawing relative to the hand, e.g. `translate(0 -14) rotate(-10)`. */
  t?: string;
  skin?: Skin;
  background?: Background;
  /** Friends only: what shows behind the octopus, on its whole canvas. */
  back?: Shape[];
  /** Friends only: it carries writing, so it is never shown mirrored, on neither side and in neither direction. */
  upright?: boolean;
  /** Animations only. */
  move?: Move;
}

export const INK = '#3b1a12';

const round = (n: number): number => Math.round(n * 100) / 100;

/** A circle as a path. */
export function c(cx: number, cy: number, r: number): string {
  return el(cx, cy, r, r);
}

/** An ellipse as a path. */
export function el(cx: number, cy: number, rx: number, ry: number): string {
  return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
}

/** A rectangle with rounded corners as a path. */
export function rc(x: number, y: number, w: number, h: number, r = 0): string {
  if (r === 0) return `M${x} ${y}h${w}v${h}h${-w}z`;
  const a = `a${r} ${r} 0 0 1`;
  return `M${x + r} ${y}h${w - 2 * r}${a} ${r} ${r}v${h - 2 * r}${a} ${-r} ${r}h${2 * r - w}${a} ${-r} ${-r}v${2 * r - h}${a} ${r} ${-r}z`;
}

/** A star with `points` points as a path; `inner` is the radius of the notches as a share of the outer one. */
export function star(cx: number, cy: number, r: number, points = 5, inner = 0.45): string {
  const corners: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? r : r * inner;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    corners.push(`${round(cx + radius * Math.cos(angle))} ${round(cy + radius * Math.sin(angle))}`);
  }
  return `M${corners.join('L')}z`;
}

/** A sparkle: a star with four thin points. */
export function sparkle(cx: number, cy: number, r: number): string {
  return star(cx, cy, r, 4, 0.3);
}

/** A heart around its middle, `r` wide to each side. */
export function heart(cx: number, cy: number, r: number): string {
  const p = (x: number, y: number) => `${round(cx + x * r)} ${round(cy + y * r)}`;
  return `M${p(0, 0.9)}C${p(-1.5, -0.2)} ${p(-0.9, -1.2)} ${p(0, -0.45)}C${p(0.9, -1.2)} ${p(1.5, -0.2)} ${p(0, 0.9)}z`;
}

/** Reads a shape from its line of text (see the top of this file). */
export function shape(text: string): Shape {
  const [head, ...options] = text.split(' | ');
  const words = head.split(' ');
  const kind = words[0];
  let result: Shape;
  if (kind === 'o') result = { d: words.slice(2).join(' '), f: words[1], o: true };
  else if (kind === 'f') result = { d: words.slice(2).join(' '), f: words[1] };
  else if (kind.startsWith('b')) result = { d: words.slice(3).join(' '), f: words[1], s: words[2], w: Number(kind.slice(1)) };
  else result = { d: words.slice(2).join(' '), s: words[1], w: Number(kind.slice(1)) };
  for (const option of options) {
    const at = option.indexOf('=');
    const key = option.slice(0, at);
    const value = option.slice(at + 1);
    if (key === 'op') result.op = Number(value);
    else if (key === 'dash') result.dash = value;
    else if (key === 't') result.t = value;
    else if (key === 'at') result.at = value;
    else if (key === 'fx') result.fx = value as Fx;
    else if (key === 'wait') result.wait = Number(value);
  }
  return result;
}

export function shapes(...lines: string[]): Shape[] {
  return lines.map(shape);
}

/** A gadget that is worn or held. */
export function worn(name: string, ...lines: string[]): Art {
  return { name, shapes: shapes(...lines) };
}

/** A gadget for a hand, moved relative to the hand. */
export function held(name: string, t: string, ...lines: string[]): Art {
  return { name, t, shapes: shapes(...lines) };
}
