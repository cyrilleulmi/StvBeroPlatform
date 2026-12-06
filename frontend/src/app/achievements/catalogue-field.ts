import { Info } from './catalogue';

/** The achievements from the matches and the tokens the team hands out after a match day (ERR-28, ERR-29, ERR-42). */
export const FIELD = [
  // --- Auf dem Feld --------------------------------------------------------------------------------------------
  {
    id: 'TOP_SCORER', category: 'statistics', icon: 'goal', emoji: '🥅',
    name: 'Torfabrik', more: ['Netzflicker gesucht', 'Tormaschine'],
    how: 'Die meisten Tore des Teams in der laufenden Saison.',
    note: 'Wandert nach jedem Spieltag zur Person, die vorne liegt. Wer ihn abgibt, behält das Banner mit der Zahl der Spieltage.',
  },
  {
    id: 'GOAL_RECORD', category: 'statistics', icon: 'crosshair', emoji: '🎯',
    name: 'Schützenkönigin / Schützenkönig', more: ['Tor-Rekord', 'Ein Spiel für die Ewigkeit'],
    how: 'Die meisten Tore in einem einzigen Spiel: der Rekord des Teams.',
    note: 'Gilt über alle Saisons. Wer den Rekord einstellt, teilt ihn.',
  },
  {
    id: 'ASSISTS', category: 'statistics', icon: 'candy', emoji: '🍬',
    name: 'Zuckerpass', more: ['Auge fürs Spiel', 'Servierkunst'],
    how: 'Die meisten Assists des Teams in der laufenden Saison.',
    note: 'Wandert wie die Torfabrik.',
  },
  {
    id: 'HATTRICK', category: 'statistics', limit: 'MATCH', icon: 'hat-glasses', emoji: '🎩',
    name: 'Es drettelet', more: ['Dreierpack', 'Aller guten Dinge'],
    how: 'Drei Tore in einem Spiel.',
  },
  {
    id: 'FIRST_GOAL', category: 'statistics', limit: 'SEASON', icon: 'circle-dot', emoji: '🪢',
    name: 'Chnopf uufgange', more: ['Knoten geplatzt', 'Torpremiere'],
    how: 'Das erste eigene Tor der Saison.',
  },
  {
    id: 'PARTY_STARTED', category: 'statistics', limit: 'MATCH', icon: 'party-popper', emoji: '🎉',
    name: 'Party gestartet', more: ['Dosenöffner', 'Eisbrecher'],
    how: 'Das 1:0 geschossen: das erste Tor des Spiels.',
  },
  {
    id: 'MEEP', category: 'statistics', limit: 'MATCH', icon: 'roadrunner', emoji: '💨',
    name: 'MIP MIP', alt: [{ name: 'Blitzstart', icon: 'timer', emoji: '💨' }], more: ['Kaltstart'],
    how: 'In der ersten Spielminute ein Tor geschossen.',
    note: 'Der Spielbericht kennt nur Minuten, keine Sekunden.',
  },
  {
    id: 'NO_YOU_DONT', category: 'statistics', limit: 'MATCH', icon: 'reply', emoji: '🙅',
    name: 'No you don’t', more: ['Postwendend', 'Nicht mit uns'],
    how: 'Das andere Team geht in Führung, und du gleichst sofort wieder aus.',
    note: '«Sofort» heisst: in derselben oder in der nächsten Spielminute, weil der Spielbericht nur Minuten kennt.',
  },
  {
    id: 'TENTH_GOAL', category: 'statistics', limit: 'MATCH', icon: 'beer', emoji: '🍻',
    name: 'Biiiier', alt: [{ name: 'Kuuuchen', icon: 'cake-slice', emoji: '🍰' }], more: ['Stängeli', 'Runde!'],
    how: 'Das zehnte Tor des Teams in einem Spiel geschossen.',
    note: 'Wer das Stängeli macht, bringt etwas mit. Was, entscheidet das Team mit der Fassung, die es wählt.',
  },
  {
    id: 'HOT_STICK', category: 'statistics', icon: 'chess-knight', emoji: '🐎',
    name: 'Krasses Pferd', more: ['Heisser Stock', 'Im Lauf'],
    how: 'In mehreren Spielen in Folge gepunktet.',
    note: 'Es zählt die längste eigene Serie.',
    unit: 'Spiele in Folge',
  },
  {
    id: 'BLIND_SAVE', category: 'statistics', limit: 'MATCH', icon: 'eye-off', emoji: '🙈',
    name: 'Blind-Save', more: ['Krake im Tor', 'Hexerei'],
    how: 'Nur für Goalies: ein Spiel ohne Gegentor.',
    note: 'Der Spielbericht nennt den Goalie nicht. Es zählen die Goalies im Aufgebot; sind es zwei, bekommen es beide.',
  },
  {
    id: 'MVP', category: 'statistics', limit: 'MATCH_DAY', icon: 'star', emoji: '⭐',
    name: 'MVP', more: ['Stern des Spieltags'],
    how: 'Vom Team nach einem Spieltag zum MVP gewählt.',
    note: 'Eine Stimme pro Person, nicht für sich selbst. Wer MVP ist, bleibt bis zum nächsten Spieltag in den Listen des Teams markiert.',
  },
  {
    id: 'MIP', category: 'statistics', limit: 'MATCH_DAY', icon: 'rocket', emoji: '🚀',
    name: 'Senkrechtstarterin / Senkrechtstarter', more: ['Formkurve steil'],
    how: 'Most Improved Player: an einem Spieltag am meisten «Level-up» vom Team bekommen.',
    note: 'Statt einer eigenen Wahl zählen die Tokens «Level-up» des Spieltags, mindestens zwei. Bei Gleichstand teilen sich mehrere den Titel.',
  },

  // --- Vom Team (tokens) ---------------------------------------------------------------------------------------
  {
    id: 'TOKEN_ENGINE', category: 'tokens', icon: 'cog', emoji: '🚂',
    name: 'Maschine', more: ['Lunge des Teams', 'Nimmermüd'],
    how: 'Für einen Wahnsinns-Einsatz: gerannt, bis das Licht ausging.',
  },
  {
    id: 'TOKEN_LEVEL_UP', category: 'tokens', icon: 'chevrons-up', emoji: '🆙',
    name: 'Level-up', more: ['Formkurve steil', 'Sprung nach vorn'],
    how: 'Für alle, die sichtbar besser geworden sind.',
  },
  {
    id: 'TOKEN_PASS', category: 'tokens', icon: 'send', emoji: '☄️',
    name: 'Laserpass', more: ['Butterpass', 'Auf dem Silbertablett'],
    how: 'Danke für die Pässe: so serviert, dass man nur noch einschieben musste.',
  },
  {
    id: 'TOKEN_WALL', category: 'tokens', icon: 'brick-wall', emoji: '🧱',
    name: 'Betonwand', more: ['Hier ist zu', 'Türsteher-Qualität'],
    how: 'Hinten dichtgemacht: da kam niemand durch.',
  },
  {
    id: 'TOKEN_ARMS', category: 'tokens', icon: 'tentacle', emoji: '🐙',
    name: 'Krakenarm', more: ['Acht Arme', 'Wie hast du den?'],
    how: 'Für die Parade des Tages.',
  },
  {
    id: 'TOKEN_MOOD', category: 'tokens', icon: 'megaphone-confetti', emoji: '🎺',
    name: 'Stimmungskanone', more: ['Bank-DJ', 'Lautsprecher'],
    how: 'Für die beste Laune auf der Bank und in der Garderobe.',
  },
  {
    id: 'TOKEN_FIGHT', category: 'tokens', icon: 'swords', emoji: '🐗',
    name: 'Kampfsau', alt: [{ name: 'Kämpferherz', icon: 'heart', emoji: '❤️‍🔥' }], more: ['Beisst sich fest'],
    how: 'Keinen Ball verloren gegeben.',
  },
  {
    id: 'TOKEN_TRICK', category: 'tokens', icon: 'fox', emoji: '🦊',
    name: 'Schlitzohr', more: ['Zaubertrick', 'Frech gewinnt'],
    how: 'Für den frechsten Trick des Spieltags.',
  },
  {
    id: 'TOKEN_FAIR', category: 'tokens', icon: 'handshake', emoji: '🤝',
    name: 'Sportsgeist', more: ['Fair gewinnt', 'Grosses Herz'],
    how: 'Für Fairplay, wenn es niemand verlangt hätte.',
  },
] as const satisfies readonly Info[];
