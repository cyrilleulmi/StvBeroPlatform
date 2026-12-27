import type { AchievementId } from '@stv/api/types';
import { Info } from './catalogue';
import { FIELD } from './catalogue-field';
import { HIDDEN } from './catalogue-hidden';

/**
 * The achievements of every day (ERR-20): answering, being there, together, driving, coaching, collecting. Texts are German,
 * as the players read them. The series of answering on time is not one of them: it has its own levels (series.ts).
 */
const EVERYDAY = [
  // --- Antworten -----------------------------------------------------------------------------------------------
  {
    id: 'WEEK_DONE', category: 'answers', limit: 'WEEK', icon: 'biceps-flexed', emoji: '🫡',
    name: 'I’M DOING MY PART!', alt: [{ name: 'Wochenwunder', icon: 'calendar-check', emoji: '✅' }], more: ['Alles im Kasten', 'Högeli-Woche'],
    how: 'Alle Termine einer Woche vor der Antwortfrist beantwortet.',
    note: 'Eine Woche ohne Termine zählt nicht. Eine Abwesenheit, die vorher eingetragen wurde, gilt als Antwort. Dieselbe Woche lässt auch die Serie wachsen.',
  },
  {
    id: 'LIGHTNING', category: 'answers', limit: 'WEEK', icon: 'zap', emoji: '⚡',
    name: 'Blitzmerker', more: ['Schnellschuss', 'Wie aus der Pistole'],
    how: 'Innert einer Stunde auf einen Anlass geantwortet, nachdem er erfasst wurde.',
    note: 'Nur Anlässe, die einzeln erfasst wurden. Trainings, Spieltage und Serien zählen nicht, ebenso wenig eine Antwort, die ein Coach eingetragen hat.',
  },
  {
    id: 'FIRST', category: 'answers', limit: 'WEEK', icon: 'flag', emoji: '🏁',
    name: 'Erste! / Erster!', more: ['Pole Position', 'Früher Vogel'],
    how: 'Als erste Person des Teams auf einen Termin geantwortet.',
  },
  {
    id: 'NO_REMINDER', category: 'answers', limit: 'MONTH', icon: 'thumbs-up', emoji: '🤙',
    name: 'S Läbe im Greff', alt: [{ name: 'Ohne Stupser', icon: 'bell-off', emoji: '🔕' }], more: ['Selbstläufer'],
    how: 'Einen Monat lang nie eine Erinnerung gebraucht.',
    note: 'Die Erinnerung geht 12 Stunden vor der Antwortfrist an alle, die noch offen sind.',
  },
  {
    id: 'PLANNER', category: 'answers', limit: 'MONTH', icon: 'luggage', emoji: '🧳',
    name: 'Bünzli auf Reisen', alt: [{ name: 'Ferienplaner', icon: 'tree-palm', emoji: '🏝️' }], more: ['Weitblick', 'Koffer gepackt'],
    how: 'Eine Abwesenheit mindestens 31 Tage im Voraus eingetragen.',
    note: 'Höchstens einmal pro Monat, damit niemand die Ferien tageweise einträgt.',
  },

  // --- Präsenz -------------------------------------------------------------------------------------------------
  {
    id: 'MONTH_ALL', category: 'presence', limit: 'MONTH', icon: 'dumbbell', emoji: '💪',
    name: 'Stammgast', more: ['Hallen-Inventar', 'Immer da'],
    how: 'Alle Trainings eines Monats besucht.',
    note: 'Gilt ab vier Trainings im Monat. Freiwillige Trainings müssen nicht sein.',
  },
  {
    id: 'PRACTICES', category: 'presence', icon: 'footprints', emoji: '👟',
    name: 'Hallenkilometer', more: ['Schweissperlen', 'Garderoben-Legende'],
    how: 'Trainings gesammelt, über alle Saisons.',
    unit: 'Trainings',
  },
  {
    id: 'SEASON_80', category: 'presence', limit: 'SEASON', icon: 'medal', emoji: '🥉',
    name: 'Trainings-Profi', more: ['Fels in der Brandung', 'Dauerkarte'],
    how: 'In einer Saison an 80 % der Trainings dabei.',
    note: 'Wird am Ende der Saison vergeben. Von den drei Trainings-Bannern gibt es pro Saison nur das höchste, das man erreicht hat.',
  },
  {
    id: 'SEASON_90', category: 'presence', limit: 'SEASON', icon: 'crown', emoji: '👑',
    name: 'Trainings-Königin / Trainings-König', more: ['Hallen-Adel'],
    how: 'In einer Saison an 90 % der Trainings dabei.',
  },
  {
    id: 'SEASON_95', category: 'presence', limit: 'SEASON', icon: 'infinity', emoji: '♾️',
    name: 'Kei (anderi) Hobbys', alt: [{ name: 'Trainings-Champion', icon: 'trophy', emoji: '🏆' }], more: ['Wohnt in der Halle'],
    how: 'In einer Saison an 95 % der Trainings dabei.',
  },
  {
    id: 'PRE_TRAINING', category: 'presence', icon: 'sunrise', emoji: '🌅',
    name: 'Frühschicht', more: ['Extrameile', 'Warm-up-Wunder'],
    how: 'Beim Vortraining dabei gewesen.',
    unit: 'Mal',
  },
  {
    id: 'VOLUNTARY', category: 'presence', limit: 'EVENT', icon: 'heart', emoji: '💚',
    name: 'Bonusrunde', more: ['Freiwillig verrückt', 'Aus freien Stücken'],
    how: 'Ein freiwilliges Training besucht.',
  },
  {
    id: 'MATCH_DAYS', category: 'presence', limit: 'SEASON', icon: 'bus', emoji: '🚌',
    name: 'Allzeit bereit', more: ['Kein Spieltag ohne mich', 'Tourbus-Stammplatz'],
    how: 'An allen Spieltagen einer Saison dabei.',
  },
  {
    id: 'COMEBACK', category: 'presence', icon: 'rotate-ccw', emoji: '🐦‍🔥',
    name: 'Phönix', more: ['Wieder da!', 'Zurück im Spiel'],
    how: 'Nach einer Verletzung von mindestens vier Wochen wieder im Training.',
    note: 'Es braucht eine eingetragene Abwesenheit «Verletzung» und mindestens vier verpasste Trainings. Die Sommerpause zählt nicht als Pause.',
  },
  {
    id: 'HOLIDAY_RETURN', category: 'presence', icon: 'sun', emoji: '🏖️',
    name: 'Sonnenbrand', more: ['Zurück aus dem Süden', 'Braungebrannt'],
    how: 'Nach mindestens vier Wochen Ferien wieder im Training.',
    note: 'Es braucht eine eingetragene Abwesenheit «Ferien» und mindestens vier verpasste Trainings.',
  },
  {
    id: 'SOCIAL', category: 'presence', limit: 'EVENT', icon: 'wine', emoji: '🥂',
    name: 'Apéro-Profi', alt: [{ name: 'Mittendrin', icon: 'ice-cream-cone', emoji: '🍦' }], more: ['Stammtisch', 'Gesellig'],
    how: 'An einem Anlass des Teams dabei gewesen.',
  },

  // --- Gemeinsam -----------------------------------------------------------------------------------------------
  {
    id: 'FULL_HOUSE', category: 'team', limit: 'WEEK', icon: 'house', emoji: '🏟️',
    name: 'Volles Haus', more: ['Ausverkauft', 'Niemand fehlt'],
    how: 'Ein Training, an dem das ganze Team dabei war.',
    note: 'Entschuldigte Abwesenheiten (Verletzung, Ferien) zählen nicht dagegen.',
  },
  {
    id: 'ALL_ANSWERED', category: 'team', limit: 'WEEK', icon: 'check-check', emoji: '🫡',
    name: 'WE’RE DOING OUR PART!', alt: [{ name: 'Volle Bank', icon: 'users', emoji: '🙌' }], more: ['Minimum erreicht', 'Alle an Bord'],
    how: 'Eine Woche, in der das ganze Team pünktlich geantwortet hat.',
  },
  {
    id: 'CLEAN_SHEET', category: 'team', limit: 'MATCH', icon: 'shield-check', emoji: '🧤',
    name: 'Zu null', more: ['Weisse Weste', 'Betonmischer'],
    how: 'Ein Spiel ohne Gegentor gewonnen.',
  },
  {
    id: 'TURNAROUND', category: 'team', limit: 'MATCH', icon: 'table-flipped', emoji: '🙃',
    name: 'How the turntables', alt: [{ name: 'Comeback', icon: 'trending-up', emoji: '📈' }], more: ['Stehaufmännchen', 'Nie aufgeben'],
    how: 'Ein Spiel nach einem Rückstand noch gewonnen.',
  },
  {
    id: 'DOUBLE', category: 'team', limit: 'MATCH_DAY', icon: 'sparkles', emoji: '✌️',
    name: 'Perfekter Sonntag', more: ['Volle Ausbeute', 'Doppelschlag'],
    how: 'Beide Spiele eines Spieltags gewonnen.',
  },
  {
    id: 'TEN_GOALS', category: 'team', limit: 'MATCH', icon: 'target', emoji: '🔟',
    name: 'Schützenfest', more: ['Stängeli', 'Zweistellig'],
    how: 'Zehn oder mehr Tore in einem Spiel geschossen.',
  },
  {
    id: 'DRAWS', category: 'team', icon: 'gauge', emoji: '🤷',
    name: 'Not great, not terrible', more: ['Punkteteilung', 'Remis-Profi'],
    how: 'Unentschieden gespielt, über alle Saisons.',
    note: 'Zählt jedes Spiel, das unentschieden endet, für alle, die am Spieltag dabei waren. Ein Unentschieden ist kein Sieg: es gibt kein Banner des Gegners.',
    unit: 'Unentschieden',
  },

  // --- Fahren --------------------------------------------------------------------------------------------------
  {
    id: 'DRIVER', category: 'driving', limit: 'MATCH_DAY', icon: 'car', emoji: '🚕',
    name: 'Taxi Bero', more: ['Tourbus', 'Am Steuer'],
    how: 'Das Team an einen Spieltag gefahren.',
  },
  {
    id: 'KILOMETRES', category: 'driving', icon: 'hamburger', emoji: '🍔',
    name: 'Tour de Mc', alt: [{ name: 'Tour de Suisse', icon: 'route', emoji: '🗺️' }], more: ['Auswärtsprofi'],
    how: 'Kilometer für das Team gefahren.',
    note: 'Die Kilometer der Fahrerliste: vom Treffpunkt zur Halle und zurück.',
    unit: 'km',
  },
  {
    id: 'RESCUE', category: 'driving', limit: 'MATCH_DAY', icon: 'life-buoy', emoji: '🦸',
    name: 'Rettung in der Not', more: ['Joker am Steuer', 'Platz für alle'],
    how: 'Eingesprungen und gefahren, als Plätze gefehlt haben.',
  },

  // --- Coachen (ERR-30) -----------------------------------------------------------------------------------------
  {
    id: 'COACH_PRACTICES', category: 'coaching', icon: 'cone', emoji: '🚧',
    name: 'Hüetli ufgstellt', more: ['An der Seitenlinie', 'Übungsleitung'],
    how: 'Trainings als Coach geleitet, über alle Saisons.',
    note: 'Es zählt die Antwort «Dabei» des Coachs, die nach dem Training steht. Die Anwesenheitskontrolle führt nur, wer spielt.',
    unit: 'Trainings',
  },
  {
    id: 'COACH_WINS', category: 'coaching', icon: 'tactics', emoji: '🧠',
    name: 'Plan uufgange', more: ['Taktikfuchs', 'Siegesplan'],
    how: 'Spiele als Coach gewonnen, über alle Saisons.',
    note: 'Zählt jeden Sieg an einem Spieltag, zu dem der Coach «Dabei» geantwortet hat.',
    unit: 'Siege',
  },
  {
    id: 'LEAD', category: 'coaching', limit: 'EVENT', icon: 'whistle', emoji: '😎',
    name: 'Chefin vom Dienst / Chef vom Dienst', more: ['Heute pfeife ich', 'Co-Trainerin / Co-Trainer'],
    how: 'Ein Training geleitet, weil kein Coach da war.',
    note: 'Ein Coach gibt vorher die Sonderberechtigung für das Training oder die Serie. Es zählt, wenn man selbst dabei war und kein Coach des Teams «Dabei» geantwortet hat.',
  },

  // --- Sammeln -------------------------------------------------------------------------------------------------
  {
    id: 'READY', category: 'start', icon: 'backpack', emoji: '🎒',
    name: 'Letsgoo', more: ['Startklar', 'Eingecheckt'],
    how: 'Push eingeschaltet, Kalender abonniert und die erste Antwort gegeben.',
    note: 'Das erste Banner, das alle schnell holen. Es zeigt, wie es geht.',
  },
  {
    id: 'COLLECTOR', category: 'start', icon: 'library-big', emoji: '🏆',
    name: 'Sammelfieber', more: ['Hallendach voll', 'Jagen und Sammeln'],
    how: 'Verschiedene Errungenschaften gesammelt.',
    unit: 'Stück',
  },
] as const satisfies readonly Info[];

/** Every achievement in the order it is shown. */
export const INFOS = [...EVERYDAY, ...FIELD, ...HIDDEN] as const satisfies readonly Info[];

/** Fails the build when the backend knows an achievement the frontend has no texts for. */
type Listed = (typeof INFOS)[number]['id'];
export const COMPLETE: Exclude<AchievementId, Listed> extends never ? true : never = true;
