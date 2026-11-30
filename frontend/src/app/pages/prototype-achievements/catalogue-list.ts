import { Achievement } from './catalogue';
import { FIELD } from './catalogue-field';
import { HIDDEN } from './catalogue-hidden';

/**
 * PROTOTYPE (throwaway): every proposed achievement. Texts are German, as the players would read them. The series
 * of answering on time is not one of them: it has its own levels (series.ts).
 */
const EVERYDAY: Achievement[] = [
  // --- Antworten -----------------------------------------------------------------------------------------------
  {
    id: 'week-done', category: 'answers', scope: 'CLUB', kind: 'REPEAT', limit: 'WEEK', rarity: 'COMMON', icon: 'biceps-flexed', emoji: '🫡',
    name: 'I’M DOING MY PART!', alt: [{ name: 'Wochenwunder', icon: 'calendar-check', emoji: '✅' }], junior: 1, more: ['Alles im Kasten', 'Högeli-Woche'],
    how: 'Alle Termine einer Woche vor der Antwortfrist beantwortet.',
    note: 'Eine Woche ohne Termine zählt nicht. Eine Abwesenheit, die vorher eingetragen wurde, gilt als Antwort. Dieselbe Woche lässt auch die Serie wachsen.',
  },
  {
    id: 'lightning', category: 'answers', scope: 'CLUB', kind: 'REPEAT', limit: 'WEEK', rarity: 'RARE', icon: 'zap', emoji: '⚡',
    name: 'Blitzmerker', more: ['Schnellschuss', 'Wie aus der Pistole'],
    how: 'Innert einer Stunde geantwortet, nachdem der Termin erschienen ist.',
    note: 'Serien von Terminen, die auf einmal erscheinen, zählen als ein Mal.',
  },
  {
    id: 'first', category: 'answers', scope: 'TEAM', kind: 'REPEAT', limit: 'WEEK', rarity: 'RARE', icon: 'flag', emoji: '🏁',
    name: 'Erste! / Erster!', more: ['Pole Position', 'Früher Vogel'],
    how: 'Als erste Person des Teams auf einen Termin geantwortet.',
  },
  {
    id: 'no-reminder', category: 'answers', scope: 'CLUB', kind: 'REPEAT', limit: 'MONTH', rarity: 'RARE', icon: 'thumbs-up', emoji: '🤙',
    name: 'S Läbe im Greff', alt: [{ name: 'Ohne Stupser', icon: 'bell-off', emoji: '🔕' }], junior: 1, more: ['Selbstläufer'],
    how: 'Einen Monat lang nie eine Erinnerung gebraucht.',
    note: 'Die Erinnerung geht 12 Stunden vor der Antwortfrist an alle, die noch offen sind.',
  },
  {
    id: 'planner', category: 'answers', scope: 'CLUB', kind: 'REPEAT', limit: 'MONTH', rarity: 'COMMON', icon: 'luggage', emoji: '🧳',
    name: 'Bünzli auf Reisen', alt: [{ name: 'Ferienplaner', icon: 'tree-palm', emoji: '🏝️' }], junior: 1, more: ['Weitblick', 'Koffer gepackt'],
    how: 'Eine Abwesenheit mindestens 31 Tage im Voraus eingetragen.',
    note: 'Höchstens einmal pro Monat, damit niemand die Ferien tageweise einträgt.',
  },

  // --- Präsenz -------------------------------------------------------------------------------------------------
  {
    id: 'month-all', category: 'presence', scope: 'TEAM', kind: 'REPEAT', limit: 'MONTH', rarity: 'COMMON', icon: 'dumbbell', emoji: '💪',
    name: 'Stammgast', more: ['Hallen-Inventar', 'Immer da'],
    how: 'Alle Trainings eines Monats besucht.',
    note: 'Gilt ab vier Trainings im Monat. Freiwillige Trainings müssen nicht sein.',
  },
  {
    id: 'practices', category: 'presence', scope: 'TEAM', kind: 'STARS', rarity: 'COMMON', icon: 'footprints', emoji: '👟',
    name: 'Hallenkilometer', more: ['Schweissperlen', 'Garderoben-Legende'],
    how: 'Trainings gesammelt, über alle Saisons.',
    stars: [10, 25, 50, 100, 250], unit: 'Trainings',
  },
  {
    id: 'season-80', category: 'presence', scope: 'TEAM', kind: 'REPEAT', limit: 'SEASON', rarity: 'RARE', icon: 'mountain', emoji: '⛰️',
    name: 'Trainings-Profi', more: ['Fels in der Brandung', 'Dauerkarte'],
    how: 'In einer Saison an 80 % der Trainings dabei.',
    note: 'Wird am Ende der Saison vergeben. Von den drei Trainings-Bannern gibt es pro Saison nur das höchste, das man erreicht hat.',
  },
  {
    id: 'season-90', category: 'presence', scope: 'TEAM', kind: 'REPEAT', limit: 'SEASON', rarity: 'EPIC', icon: 'crown', emoji: '👑',
    name: 'Trainings-Königin / Trainings-König', more: ['Hallen-Adel'],
    how: 'In einer Saison an 90 % der Trainings dabei.',
  },
  {
    id: 'season-95', category: 'presence', scope: 'TEAM', kind: 'REPEAT', limit: 'SEASON', rarity: 'LEGENDARY', icon: 'infinity', emoji: '♾️',
    name: 'Kei (anderi) Hobbys', alt: [{ name: 'Trainings-Champion', icon: 'trophy', emoji: '🏆' }], junior: 1, more: ['Wohnt in der Halle'],
    how: 'In einer Saison an 95 % der Trainings dabei.',
  },
  {
    id: 'pre-training', category: 'presence', scope: 'TEAM', kind: 'STARS', rarity: 'RARE', icon: 'sunrise', emoji: '🌅',
    name: 'Frühschicht', more: ['Extrameile', 'Warm-up-Wunder'],
    how: 'Beim Vortraining dabei gewesen.',
    stars: [5, 10, 20, 40, 80], unit: 'Mal',
  },
  {
    id: 'voluntary', category: 'presence', scope: 'TEAM', kind: 'REPEAT', limit: 'EVENT', rarity: 'COMMON', icon: 'heart', emoji: '💚',
    name: 'Bonusrunde', more: ['Freiwillig verrückt', 'Aus freien Stücken'],
    how: 'Ein freiwilliges Training besucht.',
  },
  {
    id: 'match-days', category: 'presence', scope: 'TEAM', kind: 'REPEAT', limit: 'SEASON', rarity: 'EPIC', icon: 'bus', emoji: '🚌',
    name: 'Allzeit bereit', more: ['Kein Spieltag ohne mich', 'Tourbus-Stammplatz'],
    how: 'An allen Spieltagen einer Saison dabei.',
  },
  {
    id: 'comeback', category: 'presence', scope: 'TEAM', kind: 'REPEAT', limit: 'SEASON', rarity: 'COMMON', icon: 'rotate-ccw', emoji: '👋',
    name: 'Phönix', more: ['Wieder da!', 'Zurück im Spiel'],
    how: 'Nach mindestens vier Wochen Pause wieder im Training.',
    note: 'Macht den Wiedereinstieg nach einer Verletzung schöner. Die Sommerpause zählt nicht als Pause.',
  },
  {
    id: 'social', category: 'presence', scope: 'TEAM', kind: 'REPEAT', limit: 'EVENT', rarity: 'COMMON', icon: 'wine', emoji: '🥂',
    name: 'Apéro-Profi', alt: [{ name: 'Mittendrin', icon: 'ice-cream-cone', emoji: '🍦' }], junior: 1, more: ['Stammtisch', 'Gesellig'],
    how: 'An einem Anlass des Teams dabei gewesen.',
  },

  // --- Gemeinsam -----------------------------------------------------------------------------------------------
  {
    id: 'full-house', category: 'team', scope: 'TEAM', kind: 'REPEAT', limit: 'WEEK', rarity: 'RARE', icon: 'house', emoji: '🏟️',
    name: 'Volles Haus', more: ['Ausverkauft', 'Niemand fehlt'],
    how: 'Ein Training, an dem das ganze Team dabei war.',
    note: 'Entschuldigte Abwesenheiten (Verletzung, Ferien) zählen nicht dagegen.',
  },
  {
    id: 'all-answered', category: 'team', scope: 'TEAM', kind: 'REPEAT', limit: 'WEEK', rarity: 'RARE', icon: 'check-check', emoji: '😐',
    name: 'Minimum erreicht', alt: [{ name: 'Volle Bank', icon: 'users', emoji: '🙌' }], junior: 1, more: ['Alle an Bord', 'Teamgeist'],
    how: 'Eine Woche, in der das ganze Team pünktlich geantwortet hat.',
  },
  {
    id: 'clean-sheet', category: 'team', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH', rarity: 'RARE', icon: 'shield-check', emoji: '🧤',
    name: 'Zu null', more: ['Weisse Weste', 'Betonmischer'],
    how: 'Ein Spiel ohne Gegentor gewonnen.',
  },
  {
    id: 'turnaround', category: 'team', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH', rarity: 'RARE', icon: 'disc-3', emoji: '💿',
    name: 'How the turntables', alt: [{ name: 'Comeback', icon: 'trending-up', emoji: '📈' }], junior: 1, more: ['Stehaufmännchen', 'Nie aufgeben'],
    how: 'Ein Spiel nach einem Rückstand noch gewonnen.',
  },
  {
    id: 'double', category: 'team', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH_DAY', rarity: 'RARE', icon: 'sparkles', emoji: '✌️',
    name: 'Perfekter Sonntag', more: ['Volle Ausbeute', 'Doppelschlag'],
    how: 'Beide Spiele eines Spieltags gewonnen.',
  },
  {
    id: 'ten-goals', category: 'team', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH', rarity: 'EPIC', icon: 'target', emoji: '🔟',
    name: 'Schützenfest', more: ['Stängeli', 'Zweistellig'],
    how: 'Zehn oder mehr Tore in einem Spiel geschossen.',
  },

  // --- Fahren --------------------------------------------------------------------------------------------------
  {
    id: 'driver', category: 'driving', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH_DAY', rarity: 'COMMON', icon: 'car', emoji: '🚕',
    name: 'Taxi Bero', more: ['Tourbus', 'Am Steuer'],
    how: 'Das Team an einen Spieltag gefahren.',
  },
  {
    id: 'kilometres', category: 'driving', scope: 'TEAM', kind: 'STARS', rarity: 'RARE', icon: 'hamburger', emoji: '🍔',
    name: 'Tour de Mc', alt: [{ name: 'Tour de Suisse', icon: 'route', emoji: '🗺️' }], junior: 1, more: ['Auswärtsprofi'],
    how: 'Kilometer für das Team gefahren.',
    note: 'Die Kilometer der Fahrerliste: vom Treffpunkt zur Halle und zurück. In Juniorenteams fährt niemand, dort bleibt das Banner leer.',
    stars: [100, 250, 500, 1000, 2500], unit: 'km',
  },
  {
    id: 'rescue', category: 'driving', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH_DAY', rarity: 'RARE', icon: 'life-buoy', emoji: '🦸',
    name: 'Rettung in der Not', more: ['Joker am Steuer', 'Platz für alle'],
    how: 'Eingesprungen und gefahren, als Plätze gefehlt haben.',
    defaultOff: true,
  },

  // --- Sammeln -------------------------------------------------------------------------------------------------
  {
    id: 'ready', category: 'start', scope: 'CLUB', kind: 'ONCE', rarity: 'COMMON', icon: 'backpack', emoji: '🎒',
    name: 'Letsgoo', more: ['Startklar', 'Eingecheckt'],
    how: 'Push eingeschaltet, Kalender abonniert und die erste Antwort gegeben.',
    note: 'Das erste Banner, das alle schnell holen. Es zeigt, wie es geht.',
  },
  {
    id: 'collector', category: 'start', scope: 'CLUB', kind: 'STARS', rarity: 'RARE', icon: 'library-big', emoji: '🏆',
    name: 'Sammelfieber', more: ['Hallendach voll', 'Jagen und Sammeln'],
    how: 'Verschiedene Errungenschaften gesammelt.',
    stars: [10, 25, 40], unit: 'Stück',
    defaultOff: true,
  },
];

export const ACHIEVEMENTS: Achievement[] = [...EVERYDAY, ...FIELD, ...HIDDEN];
