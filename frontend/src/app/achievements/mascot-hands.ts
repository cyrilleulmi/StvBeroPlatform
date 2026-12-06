import { Art, c, el, held, rc, sparkle, star } from './mascot-art';

/**
 * What the octopus holds in its free hand (ERR-61); the other one holds the stick (mascot-stick.ts). A drawing is
 * made around the hand at 0/0 and reaches upwards, for the hand on the left; on the right it shows mirrored, so what
 * points somewhere points away from the octopus on both sides. Most are drawn around their own middle and lifted
 * above the hand (`UP`).
 */
const UP = 'translate(0 -14)';
const NONE = '';
export const HANDS = {
  // --- The levels of the series -------------------------------------------------------------------------------
  PENCIL: held('Bleistift', 'translate(-2 -2) rotate(-18)', `o #ffd43b ${rc(-4.5, -30, 9, 26)}`, 'o #f3d9b1 M-4.5-30L0-40l4.5 10z',
    'f #3b1a12 M-1.6-36.4L0-40l1.6 3.6z', `o #ff8fab ${rc(-4.5, -4, 9, 6, 1.5)}`),
  ALARM_CLOCK: held('Wecker', 'translate(-2 -14)', `f #e03131 ${c(-8, -10, 4.5)} | fx=bob`, `f #e03131 ${c(8, -10, 4.5)} | fx=bob | wait=-0.8`,
    `b3.5 #ffffff #e03131 ${c(0, 0, 12)}`, 'l2.6 #3b1a12 M0-7v7h5'),
  CALENDAR: held('Kalender', 'translate(-3 -16) rotate(-10)', `o #ffffff ${rc(-13, -14, 26, 28, 3.5)}`,
    'f #e03131 M-13-6.5h26v-4a3.5 3.5 0 0 0-3.5-3.5h-19a3.5 3.5 0 0 0-3.5 3.5z', 'l3.5 #2f9e44 M-7 4l4.5 4.5 9-10'),
  CRYSTAL_BALL: held('Kristallkugel', 'translate(-2 -16)', 'o #845ef7 M-9 12h18l3 6h-24z', `o #d0bfff ${c(0, 0, 13)}`,
    'l2.5 #ffffff M-6-5q3-5 8-5', `f #ffffff ${sparkle(3, 6, 5)} | fx=glow`),

  // --- For achievements ------------------------------------------------------------------------------------------
  LIGHTNING_BOLT: held('Blitz', UP, 'o #ffd43b M4-18L-9 1h7l-4 15L9-4H2z | fx=glow'),
  FINISH_FLAG: held('Zielflagge', NONE, 'l2.5 #868e96 M-2 6V-32', 'o #ffffff M-2-32h20v14h-20z | fx=nod | at=-2px -25px',
    'f #212529 M-2-32h5v3.5h-5zM8-32h5v3.5H8zM3-28.5h5v3.5H3zM13-28.5h5v3.5h-5zM-2-25h5v3.5h-5zM8-25h5v3.5H8zM3-21.5h5v3.5H3zM13-21.5h5v3.5h-5z | fx=nod | at=-2px -25px'),
  DUMBBELL: held('Hantel', 'translate(0 -12) rotate(-15)', 'l3.5 #868e96 M-12 0h24', `o #343a40 ${rc(-16, -7, 6, 14, 2)}`,
    `o #343a40 ${rc(10, -7, 6, 14, 2)}`, `o #495057 ${rc(-20, -4, 4, 8, 1.5)}`, `o #495057 ${rc(16, -4, 4, 8, 1.5)}`),
  HALL_KEY: held('Hallenschlüssel', 'rotate(-12)', `l3.5 #f08c00 ${c(0, -24, 6)}`, 'l3.5 #f08c00 M0-18V2', 'l3 #f08c00 M0-6h5M0-1h4',
    `o #e03131 ${rc(3, -34, 11, 7, 2)}`),
  DRINK: held('Sirup mit Röhrli', UP, 'l2.5 #e03131 M3 10L8-16', 'f #ff922b M-7 0h14l-1.8 13H-5.2z',
    'b2 #ffffff66 #3b1a12 M-8-8h16l-2.5 22h-11z', `o #ffd43b ${c(-8, -8, 4.5)}`),

  LOLLIPOP: held('Schleckstängel', NONE, 'l2.5 #ced4da M0 6V-12', `o #ff8fab ${c(0, -21, 10)}`,
    'l2 #ffffff M0-21a3 3 0 1 1 3 3 6 6 0 1 1-6-6 9 9 0 0 1 9-6 | fx=turn | at=0px -21px'),
  BALL: held('Unihockeyball', UP, `o #ffffff ${c(0, 0, 10)}`,
    // It turns: its openings wander round
    `f #adb5bd ${c(-4, -3, 2)}${c(3, -5, 2)}${c(5, 2, 2)}${c(-2, 4, 2)}${c(-6.5, 2, 1.4)} | fx=turn | at=0px 0px`),
  STOP_SIGN: held('Stoppkelle', NONE, 'l3 #868e96 M0 6V-10', `o #e03131 ${c(0, -21, 11)}`, `l1.6 #ffffff ${c(0, -21, 8)}`,
    `f #ffffff ${rc(-6, -23, 12, 4, 1)}`),
  CAKE: held('Kuchenstück', UP, 'o #f3d9b1 M-11-4L11 2v12h-22z', 'l2 #c98a5a M-11 7h22', 'o #ff8fab M-11-4L11 2v4q-4 3-7 0t-7 0-8 0z',
    `o #e03131 ${c(-4, -6, 3)}`),
  // The other half of the same achievement: a can without a label
  CAN: held('Dose', UP, `o #f59f00 ${rc(-6.5, -11, 13, 21, 2.6)}`, `f #ffffff ${rc(-6.5, -5, 13, 7)} | op=0.85`,
    `o #dee2e6 ${el(0, -11, 6.5, 2.3)}`, 'l1.2 #868e96 M-1.6-11.4h3.6', 'l1.2 #ffffff M-4.2-8v15 | op=0.5'),
  TROPHY: held('Pokal', UP, 'l2.2 #f08c00 M-9-14q-6 0-6 5t7 5M9-14q6 0 6 5t-7 5', 'o #ffd43b M-9-16h18v6a9 9 0 0 1-18 0z',
    `f #f08c00 ${rc(-1.5, -1, 3, 6)}`, `o #f08c00 ${rc(-7, 5, 14, 5, 1.5)}`, `f #ffffff ${star(0, -10, 3.4)} | fx=glow`),
  WRENCH: held('Schraubenschlüssel', 'rotate(18)', 'o #adb5bd M-3 4v-19a8.5 8.5 0 0 1-2-13l5 5 5-5a8.5 8.5 0 0 1-2 13V4z'),
  GOALIE_GLOVE: held('Goaliehandschuh', 'translate(0 -10)', 'o #4dabf7 M-9 6v-22a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v8l4-4a3 3 0 0 1 4.5 4L7 4v2z',
    'l1.5 #1c7ed6 M-4-20v10M1-20v10', `o #1c7ed6 ${rc(-10, 4, 18, 6, 2)}`),
  MEGAPHONE: held('Megafon', 'translate(-8 -6) scale(-1 1)', 'l3 #3b1a12 M-8-9v9', 'o #e03131 M-12-18l18-8v24l-18-8z', `o #ffffff ${rc(5, -28, 5, 28, 2)}`,
    'l2 #ffd43b M14-22q5 8 0 16 | fx=glow', 'l2 #ffd43b M19-26q8 12 0 24 | fx=glow | wait=-0.6',
    // Confetti all around it
    `f #4dabf7 ${rc(12, -38, 3.4, 3.4, 0.7)} | fx=fall`, `f #69db7c ${rc(27, -30, 3.6, 2.4, 0.6)} | fx=fall | wait=-0.7`,
    `f #ff8fab ${c(24, -40, 1.7)} | fx=fall | wait=-1.3`, `f #ffd43b ${c(-14, -32, 1.7)} | fx=fall | wait=-0.4`,
    `f #b197fc ${rc(-6, -40, 3.2, 3.2, 0.7)} | fx=fall | wait=-1`, `f #ff922b ${c(29, -8, 1.5)}`, `f #4dabf7 ${c(-16, -4, 1.4)}`,
    'l1.6 #69db7c M-17-20l3 2', 'l1.6 #ff8fab M22 2l3-2', 'l1.6 #b197fc M30-20q2-2 4 0'),
  DICE: held('Würfel', 'translate(0 -14) rotate(12)', `o #ffffff ${rc(-10, -10, 20, 20, 4)}`, `f #e03131 ${c(-5, -5, 1.9)}`,
    `f #e03131 ${c(5, 5, 1.9)}`, `f #e03131 ${c(0, 0, 1.9)}`, `f #e03131 ${c(5, -5, 1.9)}`, `f #e03131 ${c(-5, 5, 1.9)}`),
  PINWHEEL: held('Windrädli', NONE, 'l2.5 #a0522d M0 6V-16', 'o #ff6b6b M0-18L0-30 9-27z | fx=spin | at=0px -18px',
    'o #ffd43b M0-18L12-18 9-9z | fx=spin | at=0px -18px', 'o #4dabf7 M0-18L0-6-9-9z | fx=spin | at=0px -18px',
    'o #69db7c M0-18L-12-18-9-27z | fx=spin | at=0px -18px', `f #3b1a12 ${c(0, -18, 2)}`),
  // Held by its crust, the tip up
  PIZZA: held('Pizzastück', 'translate(0 -5)', 'o #ffd43b M-12 1q12 6 24 0L0-27z', 'l4 #c98a5a M-12 1q12 6 24 0',
    `f #e03131 ${c(-3, -7, 2.6)}`, `f #e03131 ${c(4, -5, 2.2)}`, `f #e03131 ${c(1, -15, 2)}`),
  SIGNAL: held('Signal auf Rot', NONE, 'l3 #495057 M0 8V-12', `o #212529 ${rc(-7, -36, 14, 25, 4)}`,
    `f #ff2e2e ${c(0, -29, 4)} | fx=glow`, `f #2b4a35 ${c(0, -18, 4)}`),
  RED_LANTERN: held('Rote Laterne', 'translate(0 -2)', 'l2 #495057 M-5-26q5-7 10 0', `o #343a40 ${rc(-6, -26, 12, 4, 1.5)}`,
    `o #ff6b6b ${rc(-7, -22, 14, 16, 3)}`, 'f #ffe066 M0-19q4 5 0 10-4-5 0-10z | fx=glow', `o #343a40 ${rc(-8, -6, 16, 4, 1.5)}`),
  HOURGLASS: held('Sanduhr', 'translate(0 4)', 'o #fff3bf M-8-30h16v3L2-17 8-7v3H-8v-3l6-10-6-10z', 'f #f08c00 M-4-8h8l-4-6z',
    'f #f08c00 M-3-25h6l-3 5z', `f #f08c00 ${c(0, -18.5, 0.9)} | fx=fall`, 'l3 #a0522d M-9-30h18M-9-4h18'),
  // A shield that stands in flames, with a flame as its coat of arms (E-234)
  BURNING_SHIELD: held('Brennender Schild', UP,
    'o #ff6b00 M-15-2Q-22-14-15-25q2 6 6 7Q-10-27-2-34q2 8 6 11 2-5 6-8 6 9 3 17 3-2 4-6 6 10-2 20z | fx=glow',
    'f #ffd43b M-9-6q-5-7-1-14 1 4 4 5 0-7 5-11 1 6 4 8 1-3 3-4 3 7-1 15z | fx=glow | wait=-0.9',
    'o #c92a2a M-12-12h24v9q0 13-12 19-12-6-12-19z', 'l1.6 #ffd43b M-8.6-8.6h17.2v5.8q0 9.6-8.6 14.4-8.6-4.8-8.6-14.4z',
    'f #ffd43b M0-6q5 5 3.6 9.4a3.6 3.6 0 0 1-7.2 0Q-5-1 0-6z | fx=glow', 'f #ff6b00 M0 0q2.2 2.4 1.5 4.2a1.5 1.5 0 0 1-3 0Q-2.2 2.4 0 0z',
    `f #ffd43b ${c(-17, -24, 1.3)} | fx=rise`, `f #ff922b ${c(15, -28, 1.2)} | fx=rise | wait=-0.9`),

  // --- From the shop ---------------------------------------------------------------------------------------------
  WATER_BOTTLE: held('Trinkflasche', 'translate(0 2)', `o #1c7ed6 ${rc(-4, -29, 8, 5, 1.5)}`,
    'o #74c0fc M-6-24h12v4l2 4v16a3 3 0 0 1-3 3h-10a3 3 0 0 1-3-3v-16l2-4z', `f #ffffff ${rc(-8, -12, 16, 7)} | op=0.8`),
  BALLOON: held('Ballon', NONE, 'l1.5 #868e96 M0 6q4-10-2-18 | fx=sway | at=0px 6px',
    `o #ff6b6b ${el(-2, -27, 12, 15)} | fx=sway | at=0px 6px`, 'f #e03131 M-4-12h4l-2 3z | fx=sway | at=0px 6px',
    'l2 #ffffff M-9-33q2-5 5-6 | op=0.8 | fx=sway | at=0px 6px'),
  ICE_CREAM: held('Glace', NONE, 'o #e9b872 M-8-14h16L0 6z', 'l1.2 #c98a5a M-4-10l6 8M4-10l-6 8', `o #ffc9de ${c(0, -20, 9)}`,
    `o #c3fae8 ${c(-2, -30, 6.5)}`),
  BOUQUET: held('Strauss', NONE, 'f #69db7c M-9-12q-7-4-5-11 7 3 5 11zM9-12q7-4 5-11-7 3-5 11z', 'o #fff3bf M-8-12L0 6 8-12z',
    `o #ff8fab ${c(-6, -18, 5)}`, `o #ffd43b ${c(6, -18, 5)}`, `o #ff6b6b ${c(0, -25, 5.5)}`),
  CHEESE: held('Käse', UP, 'o #ffd43b M-13 4L11-12V4z', 'o #ffc419 M-13 4h24v8h-24z', `f #f08c00 ${c(3, -1, 2.5)}`,
    `f #f08c00 ${c(-4, 8, 2)}`, `f #f08c00 ${c(6, 8.5, 1.6)}`),
  POMPOM: held('Pompon', NONE, `o #ff6b9d ${c(0, -16, 13)} | fx=sway | at=0px 0px`,
    'l2.5 #ffd43b M0-16l-12-8M0-16l-14 2M0-16l-8 12M0-16l4 14M0-16l13 6M0-16l12-9M0-16l2-14M0-16l-6-13 | fx=sway | at=0px 0px',
    `f #ffffff ${c(0, -16, 3.5)} | fx=sway | at=0px 0px`),
  UMBRELLA: held('Regenschirm', NONE, 'l2.5 #495057 M0-40v-4M0-24V4q0 4-4 4',
    'o #4dabf7 M-18-24a18 16 0 0 1 36 0q-4.5-4-9 0-4.5-4-9 0-4.5-4-9 0-4.5-4-9 0z'),
  FOAM_FINGER: held('Fan-Finger', NONE, 'o #e03131 M-9 6v-18a4 4 0 0 1 4-4h2v-18a3.5 3.5 0 0 1 7 0v18h1a4 4 0 0 1 4 4v18z | fx=sway | at=0px 6px',
    'l2.5 #ffffff M-1-8v9 | fx=sway | at=0px 6px'),
  MAGIC_WAND: held('Zauberstab', NONE, 'l4 #212529 M4 8L-6-22', 'l4.4 #ffffff M-4.7-18L-6-22', `o #ffd43b ${star(-7, -29, 7.5)} | fx=glow`,
    `f #fff3bf ${sparkle(7, -31, 3.5)} | fx=glow | wait=-0.6`, `f #fff3bf ${sparkle(-19, -20, 3)} | fx=glow | wait=-1.2`),
} satisfies Record<string, Art>;
