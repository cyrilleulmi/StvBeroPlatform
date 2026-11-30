import { Achievement } from './catalogue';

/**
 * PROTOTYPE (throwaway): what nobody sees before it is found: the easter eggs, and the «Löli» for what went wrong.
 * A «Löli» is hidden so that nobody goes for it on purpose, and only the own team sees it.
 */
export const HIDDEN: Achievement[] = [
  // --- Geheim --------------------------------------------------------------------------------------------------
  {
    id: 'word-kept', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'SEASON', rarity: 'EPIC', secret: true, icon: 'tv', emoji: '📺',
    name: 'Mach ich immer so mit die Fernseher!', alt: [{ name: 'Handschlag', icon: 'handshake', emoji: '🤝' }], junior: 1, more: ['Wort gehalten', 'Verlass drauf'],
    how: 'Eine ganze Saison ohne kurzfristige Absage.',
    note: 'Kurzfristig heisst: von «Dabei» weg, nachdem die Antwortfrist vorbei ist.',
  },
  {
    id: 'clockwork', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'SEASON', rarity: 'LEGENDARY', secret: true, icon: 'clock', emoji: '🕰️',
    name: 'Pünktlich wie die SBB', more: ['Schweizer Uhrwerk', 'Fahrplan-Profi'],
    how: 'Eine ganze Saison keine einzige Antwortfrist verpasst.',
  },
  {
    id: 'night-owl', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'WEEK', rarity: 'RARE', secret: true, icon: 'moon', emoji: '🦉',
    name: 'Nachteule', more: ['Schlaflos in Bero', 'Mondschein-Klick'],
    how: 'Zwischen 01:00 und 03:00 Uhr auf einen Termin geantwortet.',
    note: '03:00 Uhr selbst gehört schon zum nächsten Banner.',
  },
  {
    id: 'three-am', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'WEEK', rarity: 'EPIC', secret: true, icon: 'moon-star', emoji: '🥴',
    name: 'Okii 3 Uhr Morgens!', more: ['Geisterstunde', 'Noch wach oder schon wach?'],
    how: 'Zwischen 03:00 und 04:00 Uhr auf einen Termin geantwortet.',
  },
  {
    id: 'rooster', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'WEEK', rarity: 'RARE', secret: true, icon: 'tractor', emoji: '🚜',
    name: 'Uuf ond go Buure', alt: [{ name: 'Hahnenschrei', icon: 'sun', emoji: '🐓' }], junior: 1, more: ['Vor dem Wecker', 'Morgenstund'],
    how: 'Zwischen 04:00 und 05:30 Uhr geantwortet.',
  },
  {
    id: 'repdigit', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'WEEK', rarity: 'EPIC', secret: true, icon: 'dice-5', emoji: '🎰',
    name: 'Schnapszahl', alt: [{ name: 'Elf Uhr elf', icon: 'alarm-clock', emoji: '🕚' }], junior: 1, more: ['Punktlandung'],
    how: 'Genau um 11:11 oder 22:22 Uhr geantwortet.',
  },
  {
    id: 'buzzer', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'WEEK', rarity: 'EPIC', secret: true, icon: 'hourglass', emoji: '⏳',
    name: 'Buzzer Beater', more: ['Fotofinish', 'Auf den letzten Drücker'],
    how: 'In der letzten Minute vor der Antwortfrist geantwortet.',
  },
  {
    id: 'yes-no', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'WEEK', rarity: 'RARE', secret: true, icon: 'shuffle', emoji: '🤷',
    name: 'Jein', more: ['Wendehals', 'Entscheidungsfreudig'],
    how: 'Die Antwort beim gleichen Termin fünfmal geändert.',
  },
  {
    id: 'rainbow', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'WEEK', rarity: 'RARE', secret: true, icon: 'palette', emoji: '🌈',
    name: 'Bunter Hund', more: ['Volle Palette', 'Ampel'],
    how: 'In einer Woche «Dabei», «Nicht dabei» und «Vielleicht» gebraucht.',
  },
  {
    id: 'friday-13', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'EVENT', rarity: 'EPIC', secret: true, icon: 'clover', emoji: '🐈‍⬛',
    name: 'Schwarze Katze', more: ['Glückspilz', 'Aberglaube? Ich?'],
    how: 'An einem Freitag, dem 13., im Training gewesen.',
  },
  {
    id: 'santa', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'YEAR', rarity: 'RARE', secret: true, icon: 'gift', emoji: '🎅',
    name: 'Samichlaus', more: ['Nüssli verdient', 'Chlausabend'],
    how: 'Am 6. Dezember im Training gewesen.',
  },
  {
    id: 'carnival', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'YEAR', rarity: 'EPIC', secret: true, icon: 'drama', emoji: '🎭',
    name: 'Rüüdig', more: ['Konfetti im Schuh', 'Guuggenmusig im Ohr'],
    how: 'Am Fasnachtssonntag an einem Match dabei gewesen.',
    note: 'Der Fasnachtssonntag ist der Sonntag vor dem Aschermittwoch, 49 Tage vor Ostern.',
  },
  {
    id: 'new-year', category: 'secret', scope: 'CLUB', kind: 'REPEAT', limit: 'YEAR', rarity: 'RARE', secret: true, icon: 'sparkle', emoji: '🎆',
    name: 'Neujahrs-Elan', more: ['Guter Vorsatz'],
    how: 'Am 1. Januar auf einen Termin geantwortet.',
  },
  {
    id: 'hard-core', category: 'secret', scope: 'TEAM', kind: 'REPEAT', limit: 'EVENT', rarity: 'RARE', secret: true, icon: 'gem', emoji: '💎',
    name: 'Harter Kern', more: ['Klein, aber fein', 'Die Unverwüstlichen'],
    how: 'Ein Training mit höchstens fünf Leuten durchgezogen.',
  },
  {
    id: 'mascot', category: 'secret', scope: 'CLUB', kind: 'ONCE', rarity: 'RARE', secret: true, icon: 'wand-sparkles', emoji: '🐙',
    name: 'Oktopus-Freundin / Oktopus-Freund', more: ['Achtmal gekitzelt', 'Tintenfest'],
    how: 'Den Oktopus achtmal angetippt: einmal für jeden Arm.',
    note: 'Im Prototyp ausprobierbar: Okti oben auf der Seite antippen.',
  },
  {
    id: 'hundred', category: 'secret', scope: 'TEAM', kind: 'ONCE', rarity: 'LEGENDARY', secret: true, icon: 'pizza', emoji: '🍕',
    name: 'Gratispizza', more: ['Hundert!', 'Unaufhaltsam'],
    how: 'Insgesamt 100 Wochen pünktlich geantwortet. Kann bei den Coaches eingefordert werden.',
    note: 'Pro Team, damit die Coaches selbst entscheiden, ob sie eine Pizza versprechen. Es zählen alle pünktlichen Wochen, auch nach einem Rückfall in der Serie.',
  },

  // --- Löli ----------------------------------------------------------------------------------------------------
  {
    id: 'german-rail', category: 'loeli', scope: 'TEAM', kind: 'REPEAT', limit: 'SEASON', rarity: 'LOELI', secret: true, icon: 'train-front', emoji: '🚆',
    name: 'Pünktlich wie die Deutsche Bahn', more: ['Signalstörung', 'Verspätung in der Abfolge'],
    how: 'Zehnmal in Folge die Antwortfrist verpasst.',
  },
  {
    id: 'no-show', category: 'loeli', scope: 'TEAM', kind: 'REPEAT', limit: 'SEASON', rarity: 'LOELI', secret: true, icon: 'ghost', emoji: '👻',
    name: 'Fata Morgana', more: ['Luftnummer', 'Phantom'],
    how: 'In einer Saison dreimal kurzfristig abgemeldet.',
    note: 'Kurzfristig heisst: von «Dabei» weg, nachdem die Antwortfrist vorbei ist. Das trifft auch, wer krank wird; darum erst beim dritten Mal.',
  },
  {
    id: 'reminder-sub', category: 'loeli', scope: 'TEAM', kind: 'REPEAT', limit: 'SEASON', rarity: 'LOELI', secret: true, icon: 'bell-ring', emoji: '🛎️',
    name: 'Stupser-Abo', more: ['Weckdienst bestellt', 'Ohne Wecker nix'],
    how: 'Fünfmal in Folge erst nach der Erinnerung geantwortet.',
  },
  {
    id: 'last-one', category: 'loeli', scope: 'TEAM', kind: 'REPEAT', limit: 'MONTH', rarity: 'LOELI', secret: true, icon: 'turtle', emoji: '🐢',
    name: 'Schlusslicht', more: ['Gemütlich', 'Rote Laterne'],
    how: 'Fünfmal in Folge als letzte Person des Teams geantwortet.',
  },
  {
    id: 'hall-allergy', category: 'loeli', scope: 'TEAM', kind: 'REPEAT', limit: 'MONTH', rarity: 'LOELI', secret: true, icon: 'bed', emoji: '🛋️',
    name: 'Hallenallergie', more: ['Sofa-Training', 'Seltener Gast'],
    how: 'In einem Monat bei weniger als einem Viertel der Trainings dabei.',
    note: 'Eingetragene Abwesenheiten (Verletzung, Ferien, Militär) zählen nicht.',
  },
  {
    id: 'penalty-box', category: 'loeli', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH', rarity: 'LOELI', secret: true, icon: 'snowflake', emoji: '🧊',
    name: 'Kühlbox', more: ['Zwei Minuten Bedenkzeit', 'Strafbank-Abo'],
    how: 'Als Team in einem Spiel zehn oder mehr Strafminuten gesammelt.',
    note: 'Für das ganze Team: der Spielbericht nennt bei Strafen nur das Team, nicht die Person.',
  },
  {
    id: 'penalty-holder', category: 'loeli', scope: 'TEAM', kind: 'HOLDER', rarity: 'LOELI', secret: true, icon: 'gavel', emoji: '⚖️',
    name: 'Strafbank-Stammgast', more: ['Chef de Kühlbox', 'Zwei Minuten Bedenkzeit'],
    how: 'Die meisten Strafminuten des Teams in der laufenden Saison.',
    note: 'Wandert nach jedem Spieltag zur Person, die vorne liegt.',
    needs: 'Strafen pro Person: die freie Schnittstelle von swiss unihockey nennt nur das Team. Entweder der Partner-Zugang (Spielereignisse) oder die Coaches erfassen sie von Hand.',
  },
  {
    id: 'open-door', category: 'loeli', scope: 'TEAM', kind: 'REPEAT', limit: 'MATCH', rarity: 'LOELI', secret: true, icon: 'door-open', emoji: '🚪',
    name: 'Tag der offenen Tür', more: ['Stängeli kassiert', 'Scheunentor'],
    how: 'Als Team zehn oder mehr Gegentore in einem Spiel kassiert.',
    note: 'Für das ganze Team.',
    defaultOff: true,
  },
];
