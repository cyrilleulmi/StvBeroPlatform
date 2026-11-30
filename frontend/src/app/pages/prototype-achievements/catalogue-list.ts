import { Achievement } from './catalogue';

/** PROTOTYPE (throwaway): every proposed achievement. Texts are German, as the players would read them. */
export const ACHIEVEMENTS: Achievement[] = [
  // --- Antworten -----------------------------------------------------------------------------------------------
  {
    id: 'week-done', category: 'answers', scope: 'CLUB', kind: 'REPEAT', rarity: 'COMMON', icon: 'calendar-check', emoji: '✅',
    names: ['Wochenwunder', 'Alles im Kasten', 'Häkchen-Held'],
    how: 'Alle Termine einer Woche vor der Antwortfrist beantwortet.',
    note: 'Zählt jede Woche neu. Eine Woche ohne Termine zählt nicht. Eine Abwesenheit, die vorher eingetragen wurde, gilt als Antwort.',
  },
  {
    id: 'streak', category: 'answers', scope: 'CLUB', kind: 'STACK', rarity: 'EPIC', icon: 'flame', emoji: '🔥',
    names: ['Dauerbrenner', 'Lauffeuer', 'Am Ball geblieben'],
    how: 'Woche für Woche alles pünktlich beantwortet. Die Serie wächst bis ×100.',
    note: 'Eine verpasste Antwortfrist setzt die Serie auf 0. Wochen ohne Termine und die Saisonpause halten sie an, ohne sie zu löschen.',
    tiers: [3, 5, 10, 25, 50, 100], tierNames: ['Funke', 'Flämmli', 'Lagerfeuer', 'Fackel', 'Feuerwerk', 'Komet'], unit: 'Wochen',
  },
  {
    id: 'lightning', category: 'answers', scope: 'CLUB', kind: 'TIERS', rarity: 'RARE', icon: 'zap', emoji: '⚡',
    names: ['Blitzmerker', 'Schnellschuss', 'Wie aus der Pistole'],
    how: 'Innert einer Stunde geantwortet, nachdem der Termin erschienen ist.',
    tiers: [10, 50, 150], unit: 'Antworten',
  },
  {
    id: 'first', category: 'answers', scope: 'TEAM', kind: 'TIERS', rarity: 'RARE', icon: 'flag', emoji: '🏁',
    names: ['Pole Position', 'Erster!', 'Früher Vogel'],
    how: 'Als erste Person des Teams auf einen Termin geantwortet.',
    tiers: [5, 20, 50], unit: 'Mal',
  },
  {
    id: 'no-reminder', category: 'answers', scope: 'CLUB', kind: 'REPEAT', rarity: 'RARE', icon: 'bell-off', emoji: '🔕',
    names: ['Ohne Stupser', 'Selbstläufer', 'Wecker überflüssig'],
    how: 'Einen Monat lang nie eine Erinnerung gebraucht.',
    note: 'Die Erinnerung geht 12 Stunden vor der Antwortfrist an alle, die noch offen sind.',
  },
  {
    id: 'planner', category: 'answers', scope: 'CLUB', kind: 'TIERS', rarity: 'COMMON', icon: 'luggage', emoji: '🧳',
    names: ['Weitblick', 'Ferienplaner', 'Koffer gepackt'],
    how: 'Eine Abwesenheit mindestens 14 Tage im Voraus eingetragen.',
    tiers: [3, 10], unit: 'Mal',
  },
  {
    id: 'word-kept', category: 'answers', scope: 'CLUB', kind: 'ONCE', rarity: 'EPIC', icon: 'handshake', emoji: '🤝',
    names: ['Wort gehalten', 'Handschlag', 'Verlass drauf'],
    how: 'Eine ganze Saison ohne kurzfristige Absage.',
    note: 'Kurzfristig heisst: von «Dabei» weg, nachdem die Antwortfrist vorbei ist. Wird pro Saison neu vergeben.',
  },
  {
    id: 'clockwork', category: 'answers', scope: 'CLUB', kind: 'ONCE', rarity: 'LEGENDARY', icon: 'clock', emoji: '🕰️',
    names: ['Schweizer Uhrwerk', 'Pünktlich wie die SBB', 'Fahrplan-Profi'],
    how: 'Eine ganze Saison keine einzige Antwortfrist verpasst.',
    note: 'Wird pro Saison neu vergeben und zeigt das Jahr.',
  },

  // --- Präsenz -------------------------------------------------------------------------------------------------
  {
    id: 'month-all', category: 'presence', scope: 'TEAM', kind: 'REPEAT', rarity: 'COMMON', icon: 'dumbbell', emoji: '💪',
    names: ['Trainingsweltmeister', 'Stammgast', 'Hallen-Inventar'],
    how: 'Alle Trainings eines Monats besucht.',
    note: 'Gilt ab vier Trainings im Monat. Es zählt die Anwesenheitskontrolle, nicht die Antwort. Freiwillige Trainings müssen nicht sein.',
  },
  {
    id: 'practices', category: 'presence', scope: 'TEAM', kind: 'TIERS', rarity: 'COMMON', icon: 'footprints', emoji: '👟',
    names: ['Hallenkilometer', 'Schweissperlen-Sammler', 'Garderoben-Legende'],
    how: 'Trainings gesammelt, über alle Saisons.',
    tiers: [10, 25, 50, 100, 250], unit: 'Trainings',
  },
  {
    id: 'season-90', category: 'presence', scope: 'TEAM', kind: 'ONCE', rarity: 'EPIC', icon: 'mountain', emoji: '⛰️',
    names: ['Fels in der Brandung', 'Dauerkarte', 'Immer da'],
    how: 'In einer Saison an 90 % der Trainings dabei.',
    note: 'Wird pro Saison neu vergeben.',
  },
  {
    id: 'pre-training', category: 'presence', scope: 'TEAM', kind: 'TIERS', rarity: 'RARE', icon: 'sunrise', emoji: '🌅',
    names: ['Extrameile', 'Warm-up-Wunder', 'Frühschicht'],
    how: 'Beim Vortraining dabei gewesen.',
    tiers: [10, 30], unit: 'Mal',
  },
  {
    id: 'voluntary', category: 'presence', scope: 'TEAM', kind: 'TIERS', rarity: 'COMMON', icon: 'heart', emoji: '💚',
    names: ['Freiwillig verrückt', 'Bonusrunde', 'Aus freien Stücken'],
    how: 'Ein freiwilliges Training besucht.',
    tiers: [5, 15], unit: 'Mal',
  },
  {
    id: 'match-days', category: 'presence', scope: 'TEAM', kind: 'ONCE', rarity: 'EPIC', icon: 'bus', emoji: '🚌',
    names: ['Kein Spieltag ohne mich', 'Tourbus-Stammplatz', 'Allzeit bereit'],
    how: 'An allen Spieltagen einer Saison dabei.',
    note: 'Wird pro Saison neu vergeben.',
  },
  {
    id: 'comeback', category: 'presence', scope: 'TEAM', kind: 'ONCE', rarity: 'COMMON', icon: 'rotate-ccw', emoji: '👋',
    names: ['Comeback-Kid', 'Wieder da!', 'Phönix'],
    how: 'Nach mindestens vier Wochen Pause wieder im Training.',
    note: 'Macht den Wiedereinstieg nach einer Verletzung oder den Ferien schöner.',
  },
  {
    id: 'social', category: 'presence', scope: 'TEAM', kind: 'TIERS', rarity: 'COMMON', icon: 'wine', emoji: '🥂',
    names: ['Apéro-Profi', 'Stammtisch', 'Gesellig'],
    how: 'An einem Anlass des Teams dabei gewesen.',
    tiers: [3, 10], unit: 'Anlässe',
  },

  // --- Gemeinsam -----------------------------------------------------------------------------------------------
  {
    id: 'full-house', category: 'team', scope: 'TEAM', kind: 'REPEAT', rarity: 'RARE', icon: 'house', emoji: '🏟️',
    names: ['Volles Haus', 'Ausverkauft', 'Keiner fehlt'],
    how: 'Ein Training, an dem das ganze Team dabei war.',
    note: 'Entschuldigte Abwesenheiten (Verletzung, Ferien) zählen nicht dagegen.',
  },
  {
    id: 'all-answered', category: 'team', scope: 'TEAM', kind: 'STACK', rarity: 'RARE', icon: 'users', emoji: '🙌',
    names: ['Volle Bank', 'Alle an Bord', 'Teamgeist'],
    how: 'Eine Woche, in der das ganze Team pünktlich geantwortet hat. Die Team-Serie wächst mit.',
    tiers: [2, 5, 10, 25], unit: 'Wochen',
  },
  {
    id: 'clean-sheet', category: 'team', scope: 'TEAM', kind: 'REPEAT', rarity: 'RARE', icon: 'shield-check', emoji: '🧤',
    names: ['Weisse Weste', 'Zu null', 'Betonmischer'],
    how: 'Ein Spiel ohne Gegentor gewonnen.',
  },
  {
    id: 'turnaround', category: 'team', scope: 'TEAM', kind: 'REPEAT', rarity: 'RARE', icon: 'trending-up', emoji: '📈',
    names: ['Stehaufmännchen', 'Nie aufgeben', 'Totgesagte leben länger'],
    how: 'Ein Spiel nach einem Rückstand noch gewonnen.',
  },
  {
    id: 'double', category: 'team', scope: 'TEAM', kind: 'REPEAT', rarity: 'RARE', icon: 'sparkles', emoji: '✌️',
    names: ['Volle Ausbeute', 'Doppelschlag', 'Perfekter Sonntag'],
    how: 'Beide Spiele eines Spieltags gewonnen.',
  },
  {
    id: 'ten-goals', category: 'team', scope: 'TEAM', kind: 'REPEAT', rarity: 'EPIC', icon: 'target', emoji: '🔟',
    names: ['Stängeli', 'Schützenfest', 'Zweistellig'],
    how: 'Zehn oder mehr Tore in einem Spiel geschossen.',
  },

  // --- Auf dem Feld --------------------------------------------------------------------------------------------
  {
    id: 'top-scorer', category: 'statistics', scope: 'TEAM', kind: 'HOLDER', rarity: 'EPIC', icon: 'goal', emoji: '🥅',
    names: ['Torfabrik', 'Knipser', 'Netzflicker gesucht'],
    how: 'Die meisten Tore des Teams in der laufenden Saison.',
    note: 'Wandert nach jedem Spieltag zur Person, die vorne liegt. Am Ende der Saison bleibt sie mit dem Jahr.',
  },
  {
    id: 'assists', category: 'statistics', scope: 'TEAM', kind: 'HOLDER', rarity: 'EPIC', icon: 'candy', emoji: '🍬',
    names: ['Zuckerpass', 'Auge fürs Spiel', 'Servierkünstler'],
    how: 'Die meisten Assists des Teams in der laufenden Saison.',
    note: 'Wandert wie die Torfabrik.',
  },
  {
    id: 'mvp', category: 'statistics', scope: 'TEAM', kind: 'REPEAT', rarity: 'EPIC', icon: 'star', emoji: '⭐',
    names: ['Stern des Spieltags', 'Spieltagsheld', 'Chef auf dem Feld'],
    how: 'Vom Team nach einem Spieltag zum MVP gewählt.',
    note: 'Abstimmung in der App bis zum Abend nach dem Spieltag, eine Stimme pro Person, nicht für sich selbst.',
    needs: 'Abstimmung im Team nach einem Spieltag',
  },
  {
    id: 'mip', category: 'statistics', scope: 'TEAM', kind: 'ONCE', rarity: 'LEGENDARY', icon: 'rocket', emoji: '🚀',
    names: ['Senkrechtstarter', 'Raketenstart', 'Formkurve steil'],
    how: 'Most Improved Player: die grösste Steigerung der Saison.',
    note: 'Vorschlag: das Team stimmt am Ende der Saison ab, die Coaches bestätigen. Wird pro Saison vergeben.',
    needs: 'Abstimmung am Ende der Saison',
  },
  {
    id: 'hattrick', category: 'statistics', scope: 'TEAM', kind: 'REPEAT', rarity: 'EPIC', icon: 'hat-glasses', emoji: '🎩',
    names: ['Dreierpack', 'Hattrick-Zauber', 'Aller guten Dinge'],
    how: 'Drei Tore in einem Spiel.',
  },
  {
    id: 'first-goal', category: 'statistics', scope: 'TEAM', kind: 'ONCE', rarity: 'COMMON', icon: 'party-popper', emoji: '🎉',
    names: ['Knoten geplatzt', 'Dosenöffner', 'Torpremiere'],
    how: 'Das erste eigene Tor der Saison.',
  },
  {
    id: 'hot-stick', category: 'statistics', scope: 'TEAM', kind: 'REPEAT', rarity: 'RARE', icon: 'activity', emoji: '🌶️',
    names: ['Heisser Stock', 'Im Lauf', 'Seriengefahr'],
    how: 'In drei Spielen in Folge gepunktet.',
  },
  {
    id: 'penalty-box', category: 'statistics', scope: 'TEAM', kind: 'ONCE', rarity: 'RARE', icon: 'snowflake', emoji: '🧊',
    names: ['Kühlbox', 'Zwei Minuten Bedenkzeit', 'Strafbank-Stammgast'],
    how: 'Fünf Strafen in einer Saison gesammelt.',
    note: 'Eine Schelmen-Medaille mit Augenzwinkern. Nicht jedes Team will das belohnen, darum ist sie zuerst aus.',
    defaultOff: true,
  },

  // --- Fahren --------------------------------------------------------------------------------------------------
  {
    id: 'driver', category: 'driving', scope: 'TEAM', kind: 'TIERS', rarity: 'COMMON', icon: 'car', emoji: '🚕',
    names: ['Taxi Bero', 'Chauffeur de luxe', 'Tourbus'],
    how: 'Das Team an einen Spieltag gefahren.',
    tiers: [3, 10, 25], unit: 'Fahrten',
  },
  {
    id: 'kilometres', category: 'driving', scope: 'TEAM', kind: 'TIERS', rarity: 'RARE', icon: 'route', emoji: '🗺️',
    names: ['Tour de Suisse', 'Kilometerfresser', 'Auswärtsprofi'],
    how: 'Kilometer für das Team gefahren.',
    tiers: [500, 1000, 2500], unit: 'km',
  },
  {
    id: 'rescue', category: 'driving', scope: 'TEAM', kind: 'REPEAT', rarity: 'RARE', icon: 'life-buoy', emoji: '🦸',
    names: ['Retter in der Not', 'Joker am Steuer', 'Platz für alle'],
    how: 'Als Fahrerin oder Fahrer eingesprungen, als Plätze gefehlt haben.',
  },

  // --- Sammeln -------------------------------------------------------------------------------------------------
  {
    id: 'ready', category: 'start', scope: 'CLUB', kind: 'ONCE', rarity: 'COMMON', icon: 'backpack', emoji: '🎒',
    names: ['Startklar', 'Eingecheckt', 'Voll ausgerüstet'],
    how: 'Push eingeschaltet, Kalender abonniert und die erste Antwort gegeben.',
    note: 'Die erste Medaille, die alle schnell holen. Sie zeigt, wie es geht.',
  },
  {
    id: 'collector', category: 'start', scope: 'CLUB', kind: 'TIERS', rarity: 'RARE', icon: 'library-big', emoji: '🏆',
    names: ['Sammelfieber', 'Vitrine voll', 'Jäger und Sammler'],
    how: 'Verschiedene Errungenschaften gesammelt.',
    tiers: [10, 25, 40], unit: 'Stück',
  },

  // --- Geheim --------------------------------------------------------------------------------------------------
  {
    id: 'night-owl', category: 'secret', scope: 'CLUB', kind: 'ONCE', rarity: 'RARE', secret: true, icon: 'moon', emoji: '🦉',
    names: ['Nachteule', 'Schlaflos in Bero', 'Mondschein-Klicker'],
    how: 'Zwischen 02:00 und 04:00 Uhr auf einen Termin geantwortet.',
  },
  {
    id: 'rooster', category: 'secret', scope: 'CLUB', kind: 'ONCE', rarity: 'RARE', secret: true, icon: 'sun', emoji: '🐓',
    names: ['Hahnenschrei', 'Vor dem Wecker', 'Morgenstund'],
    how: 'Vor 05:30 Uhr geantwortet.',
  },
  {
    id: 'repdigit', category: 'secret', scope: 'CLUB', kind: 'ONCE', rarity: 'EPIC', secret: true, icon: 'dice-5', emoji: '🎰',
    names: ['Schnapszahl', 'Elf Uhr elf', 'Punktlandung'],
    how: 'Genau um 11:11 oder 22:22 Uhr geantwortet.',
  },
  {
    id: 'buzzer', category: 'secret', scope: 'CLUB', kind: 'ONCE', rarity: 'EPIC', secret: true, icon: 'hourglass', emoji: '⏳',
    names: ['Buzzer Beater', 'Fotofinish', 'Auf den letzten Drücker'],
    how: 'In der letzten Minute vor der Antwortfrist geantwortet.',
  },
  {
    id: 'yes-no', category: 'secret', scope: 'CLUB', kind: 'ONCE', rarity: 'RARE', secret: true, icon: 'shuffle', emoji: '🤷',
    names: ['Jein', 'Wendehals', 'Entscheidungsfreudig'],
    how: 'Die Antwort beim gleichen Termin fünfmal geändert.',
  },
  {
    id: 'rainbow', category: 'secret', scope: 'CLUB', kind: 'ONCE', rarity: 'RARE', secret: true, icon: 'palette', emoji: '🌈',
    names: ['Bunter Hund', 'Volle Palette', 'Ampel'],
    how: 'In einer Woche «Dabei», «Nicht dabei» und «Vielleicht» gebraucht.',
  },
  {
    id: 'friday-13', category: 'secret', scope: 'CLUB', kind: 'ONCE', rarity: 'EPIC', secret: true, icon: 'clover', emoji: '🍀',
    names: ['Glückspilz', 'Schwarze Katze', 'Aberglaube? Ich?'],
    how: 'An einem Freitag, dem 13., im Training gewesen.',
  },
  {
    id: 'santa', category: 'secret', scope: 'CLUB', kind: 'ONCE', rarity: 'RARE', secret: true, icon: 'gift', emoji: '🎅',
    names: ['Samichlaus', 'Nüssli verdient', 'Chlausabend'],
    how: 'Am 6. Dezember im Training gewesen.',
  },
  {
    id: 'new-year', category: 'secret', scope: 'CLUB', kind: 'ONCE', rarity: 'RARE', secret: true, icon: 'sparkle', emoji: '🎆',
    names: ['Guter Vorsatz', 'Neujahrs-Elan', 'Kater? Welcher Kater?'],
    how: 'Am 1. Januar auf einen Termin geantwortet.',
  },
  {
    id: 'hard-core', category: 'secret', scope: 'TEAM', kind: 'ONCE', rarity: 'RARE', secret: true, icon: 'gem', emoji: '💎',
    names: ['Harter Kern', 'Klein, aber fein', 'Die Unverwüstlichen'],
    how: 'Ein Training mit höchstens fünf Leuten durchgezogen.',
  },
  {
    id: 'mascot', category: 'secret', scope: 'CLUB', kind: 'ONCE', rarity: 'RARE', secret: true, icon: 'wand-sparkles', emoji: '🪄',
    names: ['Ball-Flüsterer', 'Kitzelmeister', 'Löchli-Freund'],
    how: 'Das Maskottchen siebenmal angetippt.',
    note: 'Im Prototyp ausprobierbar: das Bällchen antippen.',
  },
  {
    id: 'hundred', category: 'secret', scope: 'CLUB', kind: 'ONCE', rarity: 'LEGENDARY', secret: true, icon: 'crown', emoji: '☄️',
    names: ['Unaufhaltsam', 'Hundert!', 'Komet'],
    how: 'Die Serie auf ×100 gebracht.',
  },
];
