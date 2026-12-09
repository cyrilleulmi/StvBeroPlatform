import { FIELD, FLOOR } from './team-photo';
import { PLAY, Scene, ballsFor, fromRows, here, kickOff, show, step } from './team-photo-play';

/** Dice that give these numbers one after the other, and then always the middle. */
function dice(...values: number[]): () => number {
  let next = 0;
  return () => values[next++] ?? 0.5;
}

const MOVE = (): number => 1000;

/** Anna and Bea in the middle of the field with one ball; the middle of the dice puts them there. */
function two(): Scene {
  return kickOff(['a', 'b'], 0, dice());
}

/** Bea stands away from Anna, to the left. */
function apart(scene: Scene): Scene {
  const b = scene.players.get('b')!;
  const spot = { x: 20, y: 50 };
  return { ...scene, players: new Map(scene.players).set('b', { ...b, from: spot, spot }) };
}

/** Anna has run to the ball and has it; it is 700 milliseconds after the start. */
function withBall(scene: Scene): Scene {
  return step(step(scene, 10, dice(), MOVE), 700, dice(), MOVE);
}

/** Anna stands with her ball in front of the right goal, near enough for a shot. */
function inRange(scene: Scene): Scene {
  const a = scene.players.get('a')!;
  const spot = { x: 70, y: 52 };
  return { ...scene, players: new Map(scene.players).set('a', { ...a, from: spot, spot }) };
}

describe('The play on the field of the «Teamfoto» (ERR-80, E-244)', () => {
  it('has a ball for every six mascots, one to three', () => {
    expect([0, 1, 6, 7, 12, 13, 40].map(ballsFor)).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });

  it('starts with everybody on the field and the balls in the middle', () => {
    const scene = kickOff(['a', 'b', 'c', 'd', 'e', 'f', 'g'], 0, Math.random);
    expect(scene.players.size).toBe(7);
    for (const p of scene.players.values()) {
      expect(p.gait).toBe('stand');
      expect(p.spot.x).toBeGreaterThanOrEqual(FLOOR.left);
      expect(p.spot.x).toBeLessThanOrEqual(FLOOR.right);
      expect(p.spot.y).toBeGreaterThanOrEqual(FLOOR.top);
      expect(p.spot.y).toBeLessThanOrEqual(FLOOR.bottom);
    }
    expect(scene.balls.map((b) => b.state)).toEqual(['free', 'free']);
    expect((scene.balls[0].spot.x + scene.balls[1].spot.x) / 2).toBe(FIELD.centre.x);
    expect(scene.goals).toEqual({ left: 0, right: 0 });
    expect(kickOff([], 0, Math.random).balls).toEqual([]);
  });

  it('knows where somebody is on her way', () => {
    const way = { from: { x: 10, y: 20 }, spot: { x: 30, y: 40 }, left: 1000, ms: 2000 };
    expect(here(way, 1000)).toEqual({ x: 10, y: 20 });
    expect(here(way, 2000)).toEqual({ x: 20, y: 30 });
    expect(here(way, 3500)).toEqual({ x: 30, y: 40 });
  });

  it('lets who is nearest sprint to a free ball and take it', () => {
    const start = two();
    const off = step(start, 10, dice(), MOVE);
    const anna = off.players.get('a')!;
    expect(anna.wants).toBe(0);
    expect(anna.gait).toBe('sprint');
    expect(anna.spot).toEqual(start.balls[0].spot);
    // Only one of them runs to it
    expect(off.players.get('b')!.wants).toBeNull();
    // Nothing happens while she is on her way: the play stays the same
    expect(step(off, 300, dice(), MOVE)).toBe(off);
    const there = step(off, 700, dice(), MOVE);
    expect(there.balls[0]).toMatchObject({ state: 'held', holder: 'a' });
    expect(there.players.get('a')!).toMatchObject({ gait: 'stand', wants: null });
  });

  it('lets who has the ball shoot at the nearer goal: the net takes it, and it comes back into play', () => {
    const shot = step(inRange(withBall(two())), 2000, dice(PLAY.shoot - 0.01, PLAY.scores - 0.01), MOVE);
    expect(shot.balls[0]).toMatchObject({ state: 'shot', side: 'right', scores: true, from: { x: 70, y: 52 }, spot: FIELD.mouth.right });
    // She shows her animation with the shot
    expect(shot.players.get('a')!.plays).toBe(1);
    const flying = step(shot, 2100, dice(), MOVE);
    expect(flying.goals.right).toBe(0);
    const goal = step(shot, 2000 + shot.balls[0].ms, dice(), MOVE);
    expect(goal.goals).toEqual({ left: 0, right: 1 });
    expect(goal.balls[0].state).toBe('net');
    const out = step(goal, 2000 + shot.balls[0].ms + PLAY.net, dice(), MOVE);
    expect(out.balls[0]).toMatchObject({ state: 'free', side: null });
    // Back to the middle of the field, as after every goal
    expect(Math.abs(out.balls[0].spot.x - FIELD.centre.x)).toBeLessThanOrEqual(10);
    expect(out.goals.right).toBe(1);
    // From the middle of the field the goal is too far: she keeps the ball and runs with it
    const far = step(withBall(two()), 2000, dice(0), MOVE);
    expect(far.balls[0].state).toBe('held');
    expect(far.players.get('a')!.gait).not.toBe('stand');
    // On the left half she shoots at the left goal
    const a = withBall(two()).players.get('a')!;
    const left = { ...withBall(two()), players: new Map(withBall(two()).players).set('a', { ...a, from: { x: 30, y: 52 }, spot: { x: 30, y: 52 } }) };
    expect(step(left, 2000, dice(0, 0), MOVE).balls[0]).toMatchObject({ state: 'shot', side: 'left', spot: FIELD.mouth.left });
  });

  it('lets a shot miss: no goal, and the ball is free at the boards', () => {
    const shot = step(inRange(withBall(two())), 2000, dice(0, PLAY.scores + 0.01), MOVE);
    expect(shot.balls[0]).toMatchObject({ state: 'shot', scores: false });
    expect(shot.balls[0].spot.x).toBeGreaterThan(FIELD.goals.right.x);
    const landed = step(shot, 2000 + shot.balls[0].ms, dice(), MOVE);
    expect(landed.goals).toEqual({ left: 0, right: 0 });
    expect(landed.balls[0]).toMatchObject({ state: 'free', holder: null });
  });

  it('lets who has the ball pass it to somebody who stands free and waits for it', () => {
    const pass = step(apart(withBall(two())), 2000, dice(PLAY.shoot + 0.01), MOVE);
    expect(pass.balls[0]).toMatchObject({ state: 'pass', holder: 'b', spot: { x: 20, y: 50 } });
    expect(pass.players.get('b')!.awaits).toBe(true);
    // Bea waits where she is until the ball is there
    const waiting = step(pass, 2200, dice(0), MOVE);
    expect(waiting.players.get('b')!.gait).toBe('stand');
    const got = step(pass, 2000 + pass.balls[0].ms, dice(0.9, PLAY.cheers - 0.01), MOVE);
    expect(got.balls[0]).toMatchObject({ state: 'held', holder: 'b' });
    expect(got.players.get('b')!).toMatchObject({ awaits: false, plays: 1 });
    // Nobody stands free: she runs with the ball
    const alone = step(withBall(two()), 2000, dice(PLAY.shoot + 0.01), MOVE);
    expect(alone.balls[0].state).toBe('held');
    expect(alone.players.get('a')!.gait).not.toBe('stand');
  });

  it('lets one chase another who runs away, and go her way again', () => {
    const quiet: Scene = { ...apart(two()), balls: [] };
    const chase = step(quiet, 1300, dice(PLAY.chase - 0.01), MOVE);
    const hunter = chase.players.get('a')!;
    expect(hunter).toMatchObject({ chases: 'b', gait: 'sprint', rounds: 1 });
    expect(chase.players.get('b')!).toMatchObject({ hunter: 'a', gait: 'stand' });
    const notices = chase.players.get('b')!.flees!;
    expect(notices).toBeGreaterThan(1300);
    expect(notices).toBeLessThan(1300 + hunter.ms);
    // Bea notices and sprints away from Anna
    const fled = step(chase, notices, dice(), MOVE);
    const prey = fled.players.get('b')!;
    expect(prey).toMatchObject({ gait: 'sprint', flees: null, hunter: 'a' });
    expect(Math.hypot(prey.spot.x - 20, prey.spot.y - 50)).toBeGreaterThan(10);
    // Anna is where Bea was: after her once more …
    const again = step(fled, 1300 + hunter.ms, dice(PLAY.again - 0.01), MOVE);
    expect(again.players.get('a')!).toMatchObject({ chases: 'b', gait: 'sprint', rounds: 2 });
    expect(again.players.get('b')!.flees).not.toBeNull();
    // … or enough of it: she walks away, and Bea is left alone
    const enough = step(fled, 1300 + hunter.ms, dice(PLAY.again + 0.01), MOVE);
    expect(enough.players.get('a')!).toMatchObject({ chases: null, gait: 'walk', rounds: 0 });
    expect(enough.players.get('b')!).toMatchObject({ hunter: null, flees: null });
  });

  it('lets a mascot sprint, show its animation by itself or stroll', () => {
    const quiet: Scene = { ...apart(two()), balls: [] };
    expect(step(quiet, 1300, dice(PLAY.chase + 0.01), MOVE).players.get('a')!.gait).toBe('sprint');
    const shows = step(quiet, 1300, dice(PLAY.chase + PLAY.dash + 0.01), MOVE).players.get('a')!;
    expect(shows).toMatchObject({ plays: 1, gait: 'stand' });
    // It stands until its animation is over
    expect(shows.next).toBeGreaterThanOrEqual(1300 + 1000);
    expect(step(quiet, 1300, dice(0.99), MOVE).players.get('a')!.gait).toBe('walk');
    // A sprint is faster than a walk over the same way
    const sprint = step(quiet, 1300, dice(PLAY.chase + 0.01, 0, 0), MOVE).players.get('a')!;
    const walk = step(quiet, 1300, dice(0.99, 0, 0), MOVE).players.get('a')!;
    expect(sprint.spot).toEqual(walk.spot);
    expect(sprint.ms).toBeLessThan(walk.ms);
  });

  it('lets a tap show the animation, and sets everybody off from her row after the line-up', () => {
    const scene = withBall(two());
    expect(show(scene, 'a').players.get('a')!.plays).toBe(1);
    expect(show(scene, 'nobody')).toBe(scene);
    const rows = new Map([['a', { x: 40, y: 30 }], ['b', { x: 60, y: 30 }]]);
    const off = fromRows({ ...show(scene, 'a'), goals: { left: 2, right: 1 } }, rows, 5000, dice());
    expect(off.players.get('a')!).toMatchObject({ spot: { x: 40, y: 30 }, gait: 'stand', plays: 1, wants: null });
    expect(off.players.get('b')!.spot).toEqual({ x: 60, y: 30 });
    expect(off.balls).toHaveLength(1);
    expect(off.balls[0]).toMatchObject({ state: 'free', holder: null, spot: FIELD.centre });
    expect(off.goals).toEqual({ left: 2, right: 1 });
  });
});
