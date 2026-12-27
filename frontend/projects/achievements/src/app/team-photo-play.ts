import { FIELD, Side, Spot, distance, onFloor, outOfGoal, round, stroll, walkTime } from './team-photo';

/**
 * What the mascots do on the field of the «Teamfoto» (ERR-80, E-244): they stroll, sprint, chase somebody who runs
 * away and go their way again, run to a free ball, run with it, pass it and shoot at the goals. Nothing of it is
 * stored: the page plays it. `step` moves the play on from what it is to what it is a moment later; it is given the
 * time and the dice, so that a test can tell it what happens.
 */

/** How a mascot is under way. */
export type Gait = 'stand' | 'walk' | 'sprint';

/** A way from a spot to another: set off at `left`, `ms` long. Who stands has a way of no length. */
export interface Way {
  from: Spot;
  spot: Spot;
  left: number;
  ms: number;
}

export interface Player extends Way {
  gait: Gait;
  /** When it decides what to do next. */
  next: number;
  /** Percent of the field per second when it walks: everybody has her own pace. */
  pace: number;
  /** How often it showed its animation (ERR-71). */
  plays: number;
  /** Whom it runs after, and how often it set off after her. */
  chases: string | null;
  rounds: number;
  /** Who runs after it, and when it notices and runs away. */
  hunter: string | null;
  flees: number | null;
  /** The free ball it runs to. */
  wants: number | null;
  /** A pass is on its way to it: it waits. */
  awaits: boolean;
}

export interface Ball extends Way {
  id: number;
  /** Free on the floor, with somebody, on its way to somebody, on its way to a goal, or in the net. */
  state: 'free' | 'held' | 'pass' | 'shot' | 'net';
  /** Who has it, who gets the pass, or who shot. */
  holder: string | null;
  side: Side | null;
  scores: boolean;
  /** In the net: when it comes out again. */
  until: number;
}

export interface Scene {
  players: ReadonlyMap<string, Player>;
  balls: readonly Ball[];
  /** How many goals each goal took. */
  goals: Record<Side, number>;
}

/** How the play goes. The shares are of one decision of a mascot that stands and has rested. */
export const PLAY = {
  /** A sprint is this many times the pace of a walk. */
  sprint: 2.7,
  /** With a ball: shoot (only from her half of the way to the goal, see `range`), or pass; otherwise run with it. */
  shoot: 0.34,
  pass: 0.42,
  /** A shot is tried from this near the goal, in percent of the field. */
  range: 34,
  /** Without a ball: chase somebody, sprint somewhere, show the animation; otherwise stroll. */
  chase: 0.14,
  dash: 0.18,
  show: 0.12,
  /** Three shots of four go in. */
  scores: 0.75,
  /** Who gets a pass shows its animation this often. */
  cheers: 0.35,
  /** After a chase somebody sets off again this often, at most `rounds` times in all. */
  again: 0.6,
  rounds: 3,
  /** Percent of the field per second a pass and a shot fly. */
  passPace: 38,
  shotPace: 75,
  /** How long a ball lies in the net, in milliseconds. */
  net: 1300,
};

/** One ball for every six mascots, at least one, at most three; none without anybody. */
export function ballsFor(players: number): number {
  return players <= 0 ? 0 : Math.min(3, Math.max(1, Math.ceil(players / 6)));
}

/** Where somebody or something is right now on its way. */
export function here(way: Way, now: number): Spot {
  if (way.ms <= 0 || now >= way.left + way.ms) return way.spot;
  const share = Math.max(0, (now - way.left) / way.ms);
  return { x: round(way.from.x + (way.spot.x - way.from.x) * share), y: round(way.from.y + (way.spot.y - way.from.y) * share) };
}

/** The start: everybody stands somewhere on the field and sets off at her own moment, the balls lie in the middle. */
export function kickOff(ids: string[], now: number, random: () => number): Scene {
  const players = new Map<string, Player>();
  for (const id of ids) {
    const spot = stroll(random);
    players.set(id, { ...resting(spot, now, now + random() * 2500), pace: 6 + random() * 5, plays: 0 });
  }
  return { players, balls: faceOff(ballsFor(ids.length), now), goals: { left: 0, right: 0 } };
}

/** After the line-up: everybody sets off from where she stood in her row, and the balls are back in the middle. */
export function fromRows(scene: Scene, spots: ReadonlyMap<string, Spot>, now: number, random: () => number): Scene {
  const players = new Map<string, Player>();
  for (const [id, p] of scene.players) {
    players.set(id, { ...resting(spots.get(id) ?? p.spot, now, now + random() * 1800), pace: p.pace, plays: p.plays });
  }
  return { players, balls: faceOff(scene.balls.length, now), goals: scene.goals };
}

/** A tap, or the play, lets a mascot show its animation. */
export function show(scene: Scene, id: string): Scene {
  const player = scene.players.get(id);
  return player ? { ...scene, players: new Map(scene.players).set(id, { ...player, plays: player.plays + 1 }) } : scene;
}

function resting(spot: Spot, now: number, next: number): Omit<Player, 'pace' | 'plays'> {
  return { from: spot, spot, left: now, ms: 0, gait: 'stand', next, chases: null, rounds: 0, hunter: null, flees: null, wants: null, awaits: false };
}

function faceOff(count: number, now: number): Ball[] {
  return Array.from({ length: count }, (_, i) => {
    const spot = { x: round(FIELD.centre.x + (i - (count - 1) / 2) * 9), y: FIELD.centre.y };
    return { id: i, state: 'free', holder: null, side: null, scores: false, until: 0, from: spot, spot, left: now, ms: 0 };
  });
}

/**
 * The play a moment later. `random` gives numbers from 0 to 1, `moveMs` how long the animation of a mascot takes.
 * Gives back the same play when nothing happened.
 */
export function step(scene: Scene, now: number, random: () => number, moveMs: (id: string) => number): Scene {
  const turn = new Turn(scene, now, random, moveMs);
  for (const b of turn.balls) turn.ball(b);
  for (const [id, p] of turn.players) turn.player(id, p);
  return turn.changed ? { players: turn.players, balls: turn.balls, goals: turn.goals } : scene;
}

/** One moment of the play: a copy of it that the balls and the mascots change in their turn. */
class Turn {
  readonly players: Map<string, Player>;
  readonly balls: Ball[];
  readonly goals: Record<Side, number>;
  changed = false;

  constructor(
    scene: Scene,
    private readonly now: number,
    private readonly random: () => number,
    private readonly moveMs: (id: string) => number,
  ) {
    this.players = new Map([...scene.players].map(([id, p]) => [id, { ...p }]));
    this.balls = scene.balls.map((b) => ({ ...b }));
    this.goals = { ...scene.goals };
  }

  /** What happens to a ball: it lands, comes out of the net, or somebody sets off for it. */
  ball(b: Ball): void {
    const landed = this.now >= b.left + b.ms;
    if (b.state === 'pass' && landed) this.caught(b);
    else if (b.state === 'shot' && landed) this.shotLanded(b);
    else if (b.state === 'net' && this.now >= b.until) this.outOfNet(b);
    else if (b.state === 'free' && landed) this.fetch(b);
  }

  /** What a mascot does: it arrives, runs away, or decides what to do next. */
  player(id: string, p: Player): void {
    if (p.gait !== 'stand' && this.now >= p.left + p.ms) this.arrive(id, p);
    if (p.flees !== null && this.now >= p.flees) {
      p.flees = null;
      const hunter = p.hunter ? this.players.get(p.hunter) : undefined;
      const from = here(p, this.now);
      this.go(p, away(from, hunter ? here(hunter, this.now) : from, this.random), 'sprint');
      return;
    }
    const busy = p.awaits || p.wants !== null || p.chases !== null || p.flees !== null;
    if (p.gait !== 'stand' || this.now < p.next || busy) return;
    const ball = this.ballOf(id);
    if (ball) this.withBall(id, p, ball);
    else this.withoutBall(id, p);
  }

  private ballOf(id: string): Ball | undefined {
    return this.balls.find((b) => b.state === 'held' && b.holder === id);
  }

  /** Nothing else on her mind: she can be passed to, run to a ball or be chased. */
  private free(id: string, p: Player): boolean {
    return !p.awaits && p.wants === null && p.chases === null && p.hunter === null && p.flees === null && !this.ballOf(id);
  }

  private go(p: Player, to: Spot, gait: 'walk' | 'sprint'): void {
    p.from = here(p, this.now);
    p.spot = to;
    p.left = this.now;
    p.ms = walkTime(p.from, to, gait === 'sprint' ? p.pace * PLAY.sprint : p.pace);
    p.gait = gait;
    // Who sprinted is off again sooner
    p.next = this.now + p.ms + (gait === 'sprint' ? 400 + this.random() * 1400 : 900 + this.random() * 3600);
    this.changed = true;
  }

  private fly(b: Ball, from: Spot, to: Spot, pace: number): void {
    b.from = from;
    b.spot = to;
    b.left = this.now;
    b.ms = Math.max(350, Math.round((distance(from, to) / pace) * 1000));
    this.changed = true;
  }

  /** It shows its animation and stands until it is over. */
  private animate(id: string, p: Player): void {
    p.plays += 1;
    p.next = Math.max(p.next, this.now) + this.moveMs(id);
    this.changed = true;
  }

  private pick<T>(of: T[]): T {
    return of[Math.min(of.length - 1, Math.floor(this.random() * of.length))];
  }

  private caught(b: Ball): void {
    const to = b.holder ? this.players.get(b.holder) : undefined;
    if (to && b.holder) {
      b.state = 'held';
      to.awaits = false;
      to.next = this.now + 400 + this.random() * 1200;
      if (this.random() < PLAY.cheers) this.animate(b.holder, to);
    } else {
      b.state = 'free';
      b.holder = null;
    }
    this.changed = true;
  }

  private shotLanded(b: Ball): void {
    b.holder = null;
    if (b.scores && b.side) {
      b.state = 'net';
      b.until = this.now + PLAY.net;
      this.goals[b.side] += 1;
    } else {
      b.state = 'free';
      b.side = null;
    }
    this.changed = true;
  }

  /** Out of the net and back into play: to the middle of the field, as after every goal. */
  private outOfNet(b: Ball): void {
    const to = onFloor({ x: FIELD.centre.x + (this.random() - 0.5) * 20, y: 34 + this.random() * 36 });
    this.fly(b, b.spot, to, 30);
    b.state = 'free';
    b.side = null;
  }

  /** A free ball nobody runs to yet: who is nearest and has nothing else on her mind sets off for it. */
  private fetch(b: Ball): void {
    if ([...this.players.values()].some((p) => p.wants === b.id)) return;
    let nearest: Player | undefined;
    for (const [id, p] of this.players) {
      if (!this.free(id, p)) continue;
      if (!nearest || distance(here(p, this.now), b.spot) < distance(here(nearest, this.now), b.spot)) nearest = p;
    }
    if (nearest) {
      nearest.wants = b.id;
      this.go(nearest, b.spot, 'sprint');
    }
  }

  private arrive(id: string, p: Player): void {
    p.gait = 'stand';
    p.from = p.spot;
    this.changed = true;
    if (p.wants !== null) this.take(id, p, p.wants);
    if (p.chases !== null) this.caughtUp(p, p.chases);
  }

  /** She is at the ball she ran to: it is hers, if it still lies there. */
  private take(id: string, p: Player, wanted: number): void {
    const b = this.balls.find((ball) => ball.id === wanted);
    if (b?.state === 'free') {
      b.state = 'held';
      b.holder = id;
      b.from = b.spot = p.spot;
      b.left = this.now;
      b.ms = 0;
      p.next = this.now + 300 + this.random() * 700;
    }
    p.wants = null;
  }

  /** The hunter is where her prey was: after her again, or enough of it. */
  private caughtUp(p: Player, chased: string): void {
    const prey = this.players.get(chased);
    if (prey && p.rounds < PLAY.rounds && this.random() < PLAY.again) {
      // After her again, to where she runs
      p.rounds += 1;
      this.go(p, short(p.spot, prey.spot), 'sprint');
      prey.flees = this.now + Math.max(350, p.ms * 0.5);
      return;
    }
    // Enough: she is left alone, and the hunter goes her way again
    if (prey) {
      prey.hunter = null;
      prey.flees = null;
    }
    p.chases = null;
    p.rounds = 0;
    this.go(p, stroll(this.random), 'walk');
  }

  /** With a ball: a shot, a pass to somebody who stands free, or a run with it. */
  private withBall(id: string, p: Player, ball: Ball): void {
    const dice = this.random();
    const mates = [...this.players].filter(
      ([other, mate]) => other !== id && mate.gait === 'stand' && this.free(other, mate) && distance(mate.spot, p.spot) >= 10,
    );
    const side: Side = p.spot.x < 50 ? 'left' : 'right';
    if (dice < PLAY.shoot && distance(p.spot, FIELD.mouth[side]) <= PLAY.range) {
      // A shot at the nearer goal: it goes in, or past it to the boards
      ball.state = 'shot';
      ball.side = side;
      ball.scores = this.random() < PLAY.scores;
      this.fly(ball, p.spot, ball.scores ? FIELD.mouth[side] : past(side, this.random), PLAY.shotPace);
      p.next = this.now + ball.ms + 500 + this.random() * 1200;
      this.animate(id, p);
    } else if (dice < PLAY.shoot + PLAY.pass && mates.length > 0) {
      const [to, mate] = this.pick(mates);
      ball.state = 'pass';
      ball.holder = to;
      this.fly(ball, p.spot, mate.spot, PLAY.passPace);
      mate.awaits = true;
      p.next = this.now + 700 + this.random() * 1800;
    } else {
      this.go(p, stroll(this.random), this.random() < 0.5 ? 'sprint' : 'walk');
    }
  }

  /** Without a ball: a chase, a sprint, its animation, or a stroll. */
  private withoutBall(id: string, p: Player): void {
    const dice = this.random();
    if (dice < PLAY.chase && p.hunter === null) {
      this.chase(id, p);
    } else if (dice < PLAY.chase + PLAY.dash) {
      this.go(p, stroll(this.random), 'sprint');
    } else if (dice < PLAY.chase + PLAY.dash + PLAY.show) {
      this.animate(id, p);
      p.next += 400 + this.random() * 1500;
    } else {
      this.go(p, stroll(this.random), 'walk');
    }
  }

  /** After somebody who is not near and has nothing else on her mind; she notices when the hunter is half way. */
  private chase(id: string, p: Player): void {
    const others = [...this.players].filter(
      ([other, mate]) => other !== id && this.free(other, mate) && distance(here(mate, this.now), p.spot) >= 12,
    );
    if (others.length === 0) {
      this.go(p, stroll(this.random), 'walk');
      return;
    }
    const [preyId, prey] = this.pick(others);
    p.chases = preyId;
    p.rounds = 1;
    prey.hunter = id;
    this.go(p, short(p.spot, here(prey, this.now)), 'sprint');
    prey.flees = this.now + Math.max(350, p.ms * 0.55);
  }
}

/** A little short of a spot, coming from `from`: the hunter stops beside her, not on her. */
function short(from: Spot, to: Spot): Spot {
  const way = distance(from, to);
  if (way <= 5) return to;
  const share = (way - 5) / way;
  return { x: round(from.x + (to.x - from.x) * share), y: round(from.y + (to.y - from.y) * share) };
}

/** The ways out for who runs away: straight away from the hunter, then more and more to a side. */
const TURNS = [0, 50, -50, 90, -90, 130, -130].map((degrees) => (degrees * Math.PI) / 180);

/**
 * A spot to run away to: away from the hunter, a good way off. At the boards or in front of a goal the straight
 * way is short: then she turns to a side.
 */
function away(from: Spot, hunter: Spot, random: () => number): Spot {
  const way = distance(hunter, from);
  const heading = way > 0.5 ? Math.atan2(from.y - hunter.y, from.x - hunter.x) : random() * Math.PI * 2;
  const far = 28 + random() * 18;
  for (const turn of TURNS) {
    const spot = outOfGoal(onFloor({ x: from.x + Math.cos(heading + turn) * far, y: from.y + Math.sin(heading + turn) * far }));
    if (distance(spot, from) >= 14) return spot;
  }
  return stroll(random);
}

/** Where a shot that misses lands: at the boards behind the goal line, above or below the goal. */
function past(side: Side, random: () => number): Spot {
  const { boards, keeper } = FIELD;
  const x = side === 'left' ? boards.left + 2.5 : boards.right - 2.5;
  return { x, y: round(random() < 0.5 ? keeper.top - 8 - random() * 10 : keeper.bottom + 8 + random() * 10) };
}
