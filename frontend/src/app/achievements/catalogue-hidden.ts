import { Info } from './catalogue';

/**
 * what nobody sees before it is found: the easter eggs, and the «Löli» for what went wrong.
 * A «Löli» is hidden so that nobody goes for it on purpose, and only the own team sees it.
 */
export const HIDDEN = [
  // --- Geheim --------------------------------------------------------------------------------------------------
  {
    id: 'WORD_KEPT', category: 'secret', limit: 'SEASON', icon: 'tv', emoji: '📺',
    name: 'Mach ich immer so mit die Fernseher!', alt: [{ name: 'Handschlag', icon: 'handshake', emoji: '🤝' }], more: ['Wort gehalten', 'Verlass drauf'],
    how: 'Eine ganze Saison ohne kurzfristige Absage.',
    note: 'Kurzfristig heisst: von «Dabei» weg, nachdem die Antwortfrist vorbei ist.',
  },
  {
    id: 'CLOCKWORK', category: 'secret', limit: 'SEASON', icon: 'clock', emoji: '🕰️',
    name: 'Pünktlich wie die SBB', more: ['Schweizer Uhrwerk', 'Fahrplan-Profi'],
    how: 'Eine ganze Saison keine einzige Antwortfrist verpasst.',
  },
  {
    id: 'NIGHT_OWL', category: 'secret', limit: 'WEEK', icon: 'moon', emoji: '🦉',
    name: 'Nachteule', more: ['Schlaflos in Bero', 'Mondschein-Klick'],
    how: 'Zwischen 01:00 und 03:00 Uhr auf einen Termin geantwortet.',
    note: '03:00 Uhr selbst gehört schon zum nächsten Banner.',
  },
  {
    id: 'THREE_AM', category: 'secret', limit: 'WEEK', icon: 'moon-star', emoji: '🥴',
    name: 'Okii 3 Uhr Morgens!', more: ['Geisterstunde', 'Noch wach oder schon wach?'],
    how: 'Zwischen 03:00 und 04:00 Uhr auf einen Termin geantwortet.',
  },
  {
    id: 'ROOSTER', category: 'secret', limit: 'WEEK', icon: 'tractor', emoji: '🚜',
    name: 'Uuf ond go Buure', alt: [{ name: 'Hahnenschrei', icon: 'sun', emoji: '🐓' }], more: ['Vor dem Wecker', 'Morgenstund'],
    how: 'Zwischen 04:00 und 05:30 Uhr geantwortet.',
  },
  {
    id: 'REPDIGIT', category: 'secret', limit: 'WEEK', icon: 'dice-5', emoji: '🎰',
    name: 'Schnapszahl', alt: [{ name: 'Elf Uhr elf', icon: 'alarm-clock', emoji: '🕚' }], more: ['Punktlandung'],
    how: 'Genau um 11:11 oder 22:22 Uhr geantwortet.',
  },
  {
    id: 'BUZZER', category: 'secret', limit: 'WEEK', icon: 'hourglass', emoji: '⏳',
    name: 'Buzzer Beater', more: ['Fotofinish', 'Auf den letzten Drücker'],
    how: 'In der letzten Minute vor der Antwortfrist geantwortet.',
  },
  {
    id: 'YES_NO', category: 'secret', limit: 'WEEK', icon: 'shuffle', emoji: '🤷',
    name: 'Jein', more: ['Wendehals', 'Entscheidungsfreudig'],
    how: 'Die Antwort beim gleichen Termin fünfmal geändert.',
  },
  {
    id: 'RAINBOW', category: 'secret', limit: 'WEEK', icon: 'palette', emoji: '🌈',
    name: 'Bunter Hund', more: ['Volle Palette', 'Ampel'],
    how: 'In einer Woche «Dabei», «Nicht dabei» und «Vielleicht» gebraucht.',
  },
  {
    id: 'FRIDAY_13', category: 'secret', limit: 'EVENT', icon: 'clover', emoji: '🐈‍⬛',
    name: 'Schwarze Katze', more: ['Glückspilz', 'Aberglaube? Ich?'],
    how: 'An einem Freitag, dem 13., im Training gewesen.',
  },
  {
    id: 'SANTA', category: 'secret', limit: 'YEAR', icon: 'gift', emoji: '🎅',
    name: 'Samichlaus', more: ['Nüssli verdient', 'Chlausabend'],
    how: 'Am 6. Dezember im Training gewesen.',
  },
  {
    id: 'CARNIVAL', category: 'secret', limit: 'YEAR', icon: 'drama', emoji: '🎭',
    name: 'Rüüdig', more: ['Konfetti im Schuh', 'Guuggenmusig im Ohr'],
    how: 'Am Fasnachtssonntag an einem Match dabei gewesen.',
    note: 'Der Fasnachtssonntag ist der Sonntag vor dem Aschermittwoch, 49 Tage vor Ostern.',
  },
  {
    id: 'NEW_YEAR', category: 'secret', limit: 'YEAR', icon: 'sparkle', emoji: '🎆',
    name: 'Neujahrs-Elan', more: ['Guter Vorsatz'],
    how: 'Am 1. Januar auf einen Termin geantwortet.',
  },
  {
    id: 'HARD_CORE', category: 'secret', limit: 'EVENT', icon: 'gem', emoji: '💎',
    name: 'Harter Kern', more: ['Klein, aber fein', 'Die Unverwüstlichen'],
    how: 'Ein Training zu zweit bis zu fünft durchgezogen.',
    note: 'Zählt nur, wenn das ganze Team geantwortet hat: sonst weiss niemand, wer wirklich da war.',
  },
  {
    id: 'MASCOT', category: 'secret', icon: 'wand-sparkles', emoji: '🐙',
    name: 'Oktopus-Freundin / Oktopus-Freund', more: ['Achtmal gekitzelt', 'Tintenfest'],
    how: 'Den Oktopus achtmal angetippt: einmal für jeden Arm.',
  },
  {
    id: 'HUNDRED', category: 'secret', icon: 'pizza', emoji: '🍕',
    name: 'Gratispizza', more: ['Hundert!', 'Unaufhaltsam'],
    how: 'Insgesamt 100 Wochen pünktlich geantwortet. Kann bei den Coaches eingefordert werden.',
    note: 'Pro Team, damit die Coaches selbst entscheiden, ob sie eine Pizza versprechen. Es zählen alle pünktlichen Wochen, auch nach einem Rückfall in der Serie.',
  },
  {
    id: 'BEATEN', category: 'secret', limit: 'MATCH', icon: 'skull', emoji: '💀',
    name: 'Gegner besiegt', more: [],
    how: 'Ein Spiel gegen dieses Team gewonnen.',
    note: 'Für jeden Gegner ein eigenes Banner, das die Siege zählt. Ohne eigenen Namen heisst es «<Gegner> besiegt»; die Coaches können jedem Gegner einen Namen geben.',
  },

  // --- Löli ----------------------------------------------------------------------------------------------------
  {
    id: 'GERMAN_RAIL', category: 'loeli', limit: 'SEASON', icon: 'train-front', emoji: '🚆',
    name: 'Pünktlich wie die Deutsche Bahn', more: ['Signalstörung', 'Verspätung in der Abfolge'],
    how: 'Zehnmal in Folge die Antwortfrist verpasst.',
  },
  {
    id: 'NO_SHOW', category: 'loeli', limit: 'SEASON', icon: 'ghost', emoji: '👻',
    name: 'Fata Morgana', more: ['Luftnummer', 'Phantom'],
    how: 'In einer Saison dreimal kurzfristig abgemeldet.',
    note: 'Kurzfristig heisst: von «Dabei» weg, nachdem die Antwortfrist vorbei ist. Das trifft auch, wer krank wird; darum erst beim dritten Mal.',
  },
  {
    id: 'REMINDER_SUB', category: 'loeli', limit: 'SEASON', icon: 'bell-ring', emoji: '🛎️',
    name: 'Stupser-Abo', more: ['Weckdienst bestellt', 'Ohne Wecker nix'],
    how: 'Fünfmal in Folge erst nach der Erinnerung geantwortet.',
  },
  {
    id: 'LAST_ONE', category: 'loeli', limit: 'MONTH', icon: 'turtle', emoji: '🐢',
    name: 'Schlusslicht', more: ['Gemütlich', 'Rote Laterne'],
    how: 'Fünfmal in Folge als letzte Person des Teams geantwortet.',
  },
  {
    id: 'HALL_ALLERGY', category: 'loeli', limit: 'MONTH', icon: 'bed', emoji: '🛋️',
    name: 'Hallenallergie', more: ['Sofa-Training', 'Seltener Gast'],
    how: 'In einem Monat bei weniger als einem Viertel der Trainings dabei.',
    note: 'Eingetragene Abwesenheiten (Verletzung, Ferien, Militär) zählen nicht.',
  },
  {
    id: 'GHOST_RETURN', category: 'loeli', icon: 'heart-pulse', emoji: '📡',
    name: 'Lebenszeichen', more: ['Vermisstmeldung aufgehoben', 'Wer bisch du?'],
    how: 'Nach mindestens vier Wochen ohne Training und ohne Abmeldung wieder aufgetaucht.',
    note: 'Wer eine Abwesenheit einträgt, bekommt ihn nicht.',
  },
  {
    id: 'PENALTY_BOX', category: 'loeli', limit: 'MATCH', icon: 'snowflake', emoji: '🧊',
    name: 'Kühlbox', more: ['Zwei Minuten Bedenkzeit', 'Strafbank-Abo'],
    how: 'Als Team in einem Spiel zehn oder mehr Strafminuten gesammelt.',
    note: 'Für das ganze Team: der Spielbericht nennt bei Strafen nur das Team, nicht die Person.',
  },
  {
    id: 'PENALTY_HOLDER', category: 'loeli', icon: 'gavel', emoji: '⚖️',
    name: 'Strafbank-Stammgast', more: ['Chef de Kühlbox', 'Zwei Minuten Bedenkzeit'],
    how: 'Die meisten Strafminuten des Teams in der laufenden Saison.',
    note: 'Der Spielbericht von swiss unihockey nennt bei Strafen nur das Team. Dafür bräuchte es den Partner-Zugang oder Coaches, die Strafen von Hand erfassen.',
  },
  {
    id: 'OPEN_DOOR', category: 'loeli', limit: 'MATCH', icon: 'door-open', emoji: '🚪',
    name: 'Tag der offenen Tür', more: ['Stängeli kassiert', 'Scheunentor'],
    how: 'Als Team zehn oder mehr Gegentore in einem Spiel kassiert.',
    note: 'Für das ganze Team.',
  },
] as const satisfies readonly Info[];
