import { Achievement } from './catalogue';

const VOTE = 'Abstimmung im Team nach einem Spieltag';

/** PROTOTYPE (throwaway): the achievements from the matches and the tokens the team hands out after a match day. */
export const FIELD: Achievement[] = [
  // --- Auf dem Feld --------------------------------------------------------------------------------------------
  {
    id: 'top-scorer', category: 'statistics', scope: 'TEAM', kind: 'HOLDER', rarity: 'EPIC', icon: 'goal', emoji: '🥅',
    name: 'Torfabrik', more: ['Netzflicker gesucht', 'Tormaschine'],
    how: 'Die meisten Tore des Teams in der laufenden Saison.',
    note: 'Wandert nach jedem Spieltag zur Person, die vorne liegt. Wer ihn abgibt, behält das Banner mit der Zahl der Spieltage.',
  },
  {
    id: 'goal-record', category: 'statistics', scope: 'TEAM', kind: 'HOLDER', rarity: 'LEGENDARY', icon: 'crosshair', emoji: '🎯',
    name: 'Schützenkönigin / Schützenkönig', more: ['Tor-Rekord', 'Ein Spiel für die Ewigkeit'],
    how: 'Die meisten Tore in einem einzigen Spiel: der Rekord des Teams.',
    note: 'Gilt über alle Saisons. Wer den Rekord einstellt, teilt ihn.',
  },
  {
    id: 'assists', category: 'statistics', scope: 'TEAM', kind: 'HOLDER', rarity: 'EPIC', icon: 'candy', emoji: '🍬',
    name: 'Zuckerpass', more: ['Auge fürs Spiel', 'Servierkunst'],
    how: 'Die meisten Assists des Teams in der laufenden Saison.',
    note: 'Wandert wie die Torfabrik.',
  },
  {
    id: 'hattrick', category: 'statistics', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH', rarity: 'EPIC', icon: 'hat-glasses', emoji: '🎩',
    name: 'Es drettelet', more: ['Dreierpack', 'Aller guten Dinge'],
    how: 'Drei Tore in einem Spiel.',
  },
  {
    id: 'first-goal', category: 'statistics', scope: 'TEAM', kind: 'REPEAT', limit: 'SEASON', rarity: 'COMMON', icon: 'circle-dot', emoji: '🪢',
    name: 'Chnopf uufgange', more: ['Knoten geplatzt', 'Torpremiere'],
    how: 'Das erste eigene Tor der Saison.',
  },
  {
    id: 'party-started', category: 'statistics', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH', rarity: 'RARE', icon: 'party-popper', emoji: '🎉',
    name: 'Party gestartet', more: ['Dosenöffner', 'Eisbrecher'],
    how: 'Das 1:0 geschossen: das erste Tor des Spiels.',
  },
  {
    id: 'meep', category: 'statistics', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH', rarity: 'EPIC', icon: 'bird', emoji: '🐦',
    name: 'MIP MIP', alt: [{ name: 'Blitzstart', icon: 'timer', emoji: '💨' }], junior: 1, more: ['Kaltstart'],
    how: 'In der ersten Spielminute ein Tor geschossen.',
    note: 'Der Spielbericht kennt nur Minuten, keine Sekunden.',
  },
  {
    id: 'no-you-dont', category: 'statistics', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH', rarity: 'EPIC', icon: 'reply', emoji: '🙅',
    name: 'No you don’t', more: ['Postwendend', 'Nicht mit uns'],
    how: 'Das andere Team geht in Führung, und du gleichst sofort wieder aus.',
    note: '«Sofort» heisst: in derselben oder in der nächsten Spielminute, weil der Spielbericht nur Minuten kennt.',
  },
  {
    id: 'tenth-goal', category: 'statistics', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH', rarity: 'EPIC', icon: 'beer', emoji: '🍻',
    name: 'Biiiier', alt: [{ name: 'Kuuuchen', icon: 'cake-slice', emoji: '🍰' }], junior: 1, more: ['Stängeli', 'Runde!'],
    how: 'Das zehnte Tor des Teams in einem Spiel geschossen.',
    note: 'Wer das Stängeli macht, bringt etwas mit. Was, entscheidet das Team mit der Fassung, die es wählt.',
  },
  {
    id: 'hot-stick', category: 'statistics', scope: 'TEAM', kind: 'STARS', rarity: 'RARE', icon: 'activity', emoji: '🐎',
    name: 'Krasses Pferd', more: ['Heisser Stock', 'Im Lauf'],
    how: 'In mehreren Spielen in Folge gepunktet.',
    note: 'Es zählt die längste eigene Serie.',
    stars: [2, 3, 5, 10, 20], unit: 'Spiele in Folge',
  },
  {
    id: 'blind-save', category: 'statistics', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH', rarity: 'EPIC', icon: 'eye-off', emoji: '🙈',
    name: 'Blind-Save', more: ['Krake im Tor', 'Hexerei'],
    how: 'Nur für Goalies: ein Spiel ohne Gegentor.',
    note: 'Der Spielbericht nennt den Goalie nicht. Es zählen die Goalies im Aufgebot; sind es zwei, bekommen es beide.',
  },
  {
    id: 'mvp', category: 'statistics', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH_DAY', rarity: 'EPIC', icon: 'star', emoji: '⭐',
    name: 'MVP', more: ['Stern des Spieltags'],
    how: 'Vom Team nach einem Spieltag zum MVP gewählt.',
    note: 'Eine Stimme pro Person, nicht für sich selbst. Wer MVP ist, bleibt bis zum nächsten Spieltag in den Listen des Teams markiert.',
    needs: VOTE,
  },
  {
    id: 'mip', category: 'statistics', scope: 'TEAM', kind: 'REPEAT', limit: 'SEASON', rarity: 'LEGENDARY', icon: 'rocket', emoji: '🚀',
    name: 'Senkrechtstarterin / Senkrechtstarter', more: ['Formkurve steil'],
    how: 'Most Improved Player: in einer Saison am meisten «Level-up» vom Team bekommen.',
    note: 'Statt einer eigenen Wahl: die Tokens «Level-up» zählen über die Saison.',
    needs: VOTE,
  },

  // --- Vom Team (tokens) ---------------------------------------------------------------------------------------
  {
    id: 'token-engine', category: 'tokens', scope: 'TEAM', kind: 'REPEAT', rarity: 'COMMON', icon: 'cog', emoji: '🚂',
    name: 'Maschine', more: ['Lunge des Teams', 'Nimmermüd'],
    how: 'Für einen Wahnsinns-Einsatz: gerannt, bis das Licht ausging.',
    needs: VOTE,
  },
  {
    id: 'token-level-up', category: 'tokens', scope: 'TEAM', kind: 'REPEAT', rarity: 'COMMON', icon: 'chevrons-up', emoji: '🆙',
    name: 'Level-up', more: ['Formkurve steil', 'Sprung nach vorn'],
    how: 'Für alle, die sichtbar besser geworden sind.',
    needs: VOTE,
  },
  {
    id: 'token-pass', category: 'tokens', scope: 'TEAM', kind: 'REPEAT', rarity: 'COMMON', icon: 'send', emoji: '☄️',
    name: 'Laserpass', more: ['Butterpass', 'Auf dem Silbertablett'],
    how: 'Danke für die Pässe: so serviert, dass man nur noch einschieben musste.',
    needs: VOTE,
  },
  {
    id: 'token-wall', category: 'tokens', scope: 'TEAM', kind: 'REPEAT', rarity: 'COMMON', icon: 'brick-wall', emoji: '🧱',
    name: 'Betonwand', more: ['Hier ist zu', 'Türsteher-Qualität'],
    how: 'Hinten dichtgemacht: da kam niemand durch.',
    needs: VOTE,
  },
  {
    id: 'token-arms', category: 'tokens', scope: 'TEAM', kind: 'REPEAT', rarity: 'COMMON', icon: 'hand', emoji: '🐙',
    name: 'Krakenarm', more: ['Acht Arme', 'Wie hast du den?'],
    how: 'Für die Parade des Tages.',
    needs: VOTE,
  },
  {
    id: 'token-mood', category: 'tokens', scope: 'TEAM', kind: 'REPEAT', rarity: 'COMMON', icon: 'megaphone', emoji: '🎺',
    name: 'Stimmungskanone', more: ['Bank-DJ', 'Lautsprecher'],
    how: 'Für die beste Laune auf der Bank und in der Garderobe.',
    needs: VOTE,
  },
  {
    id: 'token-fight', category: 'tokens', scope: 'TEAM', kind: 'REPEAT', rarity: 'COMMON', icon: 'swords', emoji: '🐗',
    name: 'Kampfsau', alt: [{ name: 'Kämpferherz', icon: 'heart', emoji: '❤️‍🔥' }], junior: 1, more: ['Beisst sich fest'],
    how: 'Keinen Ball verloren gegeben.',
    needs: VOTE,
  },
  {
    id: 'token-trick', category: 'tokens', scope: 'TEAM', kind: 'REPEAT', rarity: 'COMMON', icon: 'glasses', emoji: '🦊',
    name: 'Schlitzohr', more: ['Zaubertrick', 'Frech gewinnt'],
    how: 'Für den frechsten Trick des Spieltags.',
    needs: VOTE,
  },
  {
    id: 'token-fair', category: 'tokens', scope: 'TEAM', kind: 'REPEAT', rarity: 'COMMON', icon: 'handshake', emoji: '🤝',
    name: 'Sportsgeist', more: ['Fair gewinnt', 'Grosses Herz'],
    how: 'Für Fairplay, wenn es niemand verlangt hätte.',
    needs: VOTE,
  },
];
