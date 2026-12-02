/** The texts of the achievements (ERR) that are not names or descriptions of an achievement (those: catalogue-*.ts). */
export const TEXTS = {
  loading: 'Wird geladen …',
  page: {
    title: 'Meine Errungenschaften',
    titleOf: (name: string) => `Errungenschaften von ${name}`,
    plain: 'Errungenschaften',
    own: 'Zu meinen Errungenschaften',
    settings: 'Einstellen',
    off: 'Die Errungenschaften sind in deinem Verein ausgeschaltet.',
    team: 'Team',
    secret: 'Geheimes Banner',
    earnedOf: (earned: number, all: number) => `${earned} von ${all}`,
    points: (points: number) => `${points} ${points === 1 ? 'Punkt' : 'Punkte'}`,
    dress: 'Okti einkleiden',
  },
  shelf: {
    title: 'Dein Regal',
    titleOf: 'Regal',
    hint: 'Hier stehen die Wanderpokale des Teams. Im Licht steht, was gerade bei dir ist.',
    count: (held: number, had: number, all: number) =>
      `${held} von ${all} ${all === 1 ? 'steht' : 'stehen'} gerade bei dir` + (had > held ? `, ${had} hattest du schon.` : '.'),
    countOf: (held: number, had: number, all: number) => `${held} von ${all} gerade hier` + (had > held ? `, ${had} schon gehabt.` : '.'),
    empty: 'In diesem Team gibt es keine Wanderpokale. Dekorieren kannst du dein Regal trotzdem.',
    arrange: 'Regal einrichten',
    held: 'Bei dir',
    had: (count: number) => `${count}× gehabt`,
    never: 'Noch nie',
  },
  mascot: {
    title: 'Okti einkleiden',
    back: 'Zu «Meine Errungenschaften»',
    loading: 'Wird geladen …',
    off: 'Die Errungenschaften sind in deinem Verein ausgeschaltet.',
    stage: 'So sieht Okti aus',
    shelfStage: 'So sieht dein Regal aus',
    shelfHint: 'Wähle das Brett und stell an beide Enden etwas hin. Die Wanderpokale kommen von selbst dazu.',
    forcedSkin: 'Du bist MVP: Okti trägt den MVP-Stern, bis jemand anderes MVP wird. Danach kommt deine Farbe zurück.',
    whileTitle: 'Nur solange du MVP bist',
    titleHow: 'Den MVP-Stern trägt Okti von selbst, solange du MVP des letzten Spieltags bist.',
    toSpend: 'Punkte zum Ausgeben',
    earned: (points: number, spent: number) => `${points} gesammelt, ${spent} ausgegeben`,
    pointsHint: 'Punkte gibt es für Errungenschaften. Ein Löli kostet welche.',
    place: 'Was willst du ändern?',
    stickSide: 'Okti hält den Stock',
    sides: { LEFT: 'Links', RIGHT: 'Rechts' },
    animationHint: 'Die Animation zeigt Okti, wenn man es antippt. Tippe eine an, um sie zu sehen.',
    groups: { mine: 'Deine Gadgets', shop: 'Im Shop', locked: 'Zum Freispielen' },
    shopHint: 'Tippe ein Gadget an, um es anzuprobieren. Gekauft ist gekauft: es bleibt bei dir.',
    lockedHint: 'Diese Gadgets gibt es für die Serie und für Errungenschaften.',
    nothing: 'Nichts',
    automatic: 'Okti trägt, was zu deinem Level gehört. Tippe ein Gadget an, um das zu ändern. Einen Stock hat Okti immer.',
    own: 'So hast du Okti eingekleidet. Tippe ein Gadget an, um es an- oder auszuziehen.',
    reset: 'Wieder wie mein Level',
    tryOn: 'Anprobe',
    price: (price: number) => `${price} Punkte`,
    buy: (price: number) => `Für ${price} Punkte kaufen`,
    missing: (price: number, missing: number) =>
      `Kostet ${price} Punkte. Dir fehlen noch ${missing} ${missing === 1 ? 'Punkt' : 'Punkte'}.`,
    fromLevel: (level: number) => `Level ${level}`,
    secret: 'Geheim',
    secretLevel: 'Geheim. Das wartet weiter oben in der Serie.',
    secretAchievement: 'Geheim. Finde heraus, wofür es das gibt.',
    forAchievement: (name: string, how: string) => `Gibt es für «${name}»: ${how}`,
    star: (name: string, star: number) => `${name} ${'★'.repeat(star)}`,
    forStar: (name: string, star: number, at: string) => `Gibt es für den ${star}. Stern von «${name}»: ab ${at}.`,
  },
  series: {
    title: 'Deine Serie',
    titleOf: 'Serie',
    level: 'Level',
    levels: 'Deine Level',
    weeks: (have: number, of: number) => `${have} von ${of} ${of === 1 ? 'Woche' : 'Wochen'}`,
    toLevel: (level: number, title: string) => `bis Level ${level}: «${title}»`,
    toSecretLevel: (level: number) => `bis Level ${level}. Was dort wartet, ist noch geheim.`,
    top: 'Höchstes Level. Höher geht es nicht.',
    hint:
      'Jede Woche, in der du alles vor der Antwortfrist beantwortest, zählt. Einmal vergessen: ein Level zurück, ' +
      'bei den langen Leveln fünf Wochen. Level, die du noch nie erreicht hast, bleiben geheim.',
    all: (top: number) => `Alle ${top} Level`,
    start: 'Start',
    afterWeeks: (weeks: number) => `${weeks} Wo.`,
  },
  gadgets: {
    title: (count: number) => `Gadgets für Okti: ${count}`,
    hint:
      'Alle können ihr Maskottchen einkleiden und ihr Regal für die Wanderpokale einrichten. Jedes Level der Serie und ' +
      'jede Errungenschaft gibt ein eigenes Gadget, die seltenen auch einen fischigen Freund oder eine Animation, ' +
      'jeder Stern ein grösseres und jeder besiegte Gegner dieser Saison ein eigenes. Weitere gibt es im Shop für Punkte: Einfaches kostet wenig, Besonderes viel. Die Übersicht zeigt alle auf ' +
      'einer Seite, auch die geheimen.',
    all: 'Alle Designs und Gadgets ansehen',
    free: 'Für alle',
    level: (level: number) => `Serie: Level ${level}`,
    achievement: (name: string) => `Für «${name}»`,
    star: (name: string, star: number) => `Für «${name}» ${'★'.repeat(star)}`,
    opponent: (opponent: string) => `Für einen Sieg gegen ${opponent}`,
    perStar: (name: string, count: number) => `${name} ★ bis ${'★'.repeat(count)} (pro Stern eines, jedes grösser)`,
    perOpponent: (count: number) => `${count} für einzelne Gegner dieser Saison`,
    forTitle: (name: string) => `Solange man «${name}» ist`,
    shop: (price: number) => `Shop: ${price} Punkte`,
  },
  byHand: {
    title: 'Belohnen und korrigieren',
    link: 'Belohnen und korrigieren',
    hint:
      'Gib einer Spielerin von Hand eine Errungenschaft, zum Beispiel «Kampfsau», nimm eine zurück oder entschuldige ' +
      'eine verpasste Woche. So kommt niemand zu kurz.',
    back: 'Zu «Errungenschaften einstellen»',
    intro:
      'Hier vergibst du Errungenschaften von Hand: ein Abzeichen wie «Kampfsau» zu jeder Zeit, oder einen Löli, wenn ' +
      'jemand trotz Zusage nicht gekommen ist. Du kannst auch etwas zurücknehmen und eine verpasste Woche ' +
      'entschuldigen, wenn es einen guten Grund gab. Vergeben lässt sich, was für das Team eingeschaltet ist.',
    onlyCoaches: 'Diese Seite ist für Coaches und Admins.',
    team: 'Team',
    sort: 'Sortieren',
    sorts: { name: 'Nach Name', points: 'Wenigste Punkte zuerst' },
    level: (level: number) => `Level ${level}`,
    points: (points: number) => `${points} ${points === 1 ? 'Punkt' : 'Punkte'}`,
    awards: (count: number) => `${count} ${count === 1 ? 'Errungenschaft' : 'Errungenschaften'}`,
    last: (day: string) => `Zuletzt etwas bekommen am ${day}.`,
    nothingYet: 'Hat noch nichts bekommen.',
    give: 'Errungenschaft geben',
    choose: 'Bitte wählen',
    note: 'Notiz (freiwillig)',
    giveButton: 'Geben',
    given: 'Gegeben',
    missed: (day: string, before: number, now: number) =>
      `In der Woche vom ${day} eine Antwortfrist verpasst: Level ${before} vorher, Level ${now} jetzt.`,
    excuse: 'Woche entschuldigen',
    recent: (count: number) => `Zuletzt bekommen (${count})`,
    byHand: 'von Hand',
    revoke: 'Zurücknehmen',
    revokeSure: 'Wirklich zurücknehmen?',
    counted: 'wird gezählt',
  },
  gallery: {
    title: 'Alle Designs und Gadgets',
    back: 'Zu «Errungenschaften einstellen»',
    intro:
      'So kann Okti aussehen: das Maskottchen von jedem Level der Serie und jedes Gadget, mit dem Weg, wie man es ' +
      'bekommt. Hier ist nichts geheim.',
    onlyCoaches: 'Diese Übersicht ist für Coaches und Admins.',
    from: 'Zeigen',
    fromNames: {
      ALL: 'Alle',
      FREE: 'Für alle',
      LEVEL: 'Serie',
      ACHIEVEMENT: 'Errungenschaften',
      SHOP: 'Shop',
    },
    shown: (count: number) => `${count} ${count === 1 ? 'Bild' : 'Bilder'}`,
    jump: 'Springen zu',
    levels: 'Maskottchen der Level',
    animationHint: 'Tippe Okti an, um die Animation zu sehen.',
    level: (level: number) => (level === 0 ? 'Start' : `Level ${level}`),
    kinds: {
      SKIN: 'Farben und Designs',
      BACKGROUND: 'Hintergründe',
      HAT: 'Hüte',
      GLASSES: 'Gesicht',
      NECK: 'Hals',
      HAND: 'Hand',
      BLADE: 'Schaufeln',
      GRIP: 'Stöcke mit Griffband',
      TOPPER: 'Stockenden',
      FRIEND: 'Fischige Freunde',
      ANIMATION: 'Animationen',
      SHELF: 'Regale',
      DECO: 'Regal-Deko',
    },
  },
  rewards: {
    title: 'Errungenschaften und ihre Gadgets',
    link: 'Was gibt welches Gadget?',
    back: 'Zu «Errungenschaften einstellen»',
    intro:
      'Jede Errungenschaft mit ihrem Banner, den Gadgets, die sie für Okti gibt, und einem Satz dazu, woraus die ' +
      'Plattform sie auswertet. Gadgets aus dem Shop und aus der Serie stehen hier nicht. Hier ist nichts geheim.',
    onlyCoaches: 'Diese Übersicht ist für Coaches und Admins.',
    count: (achievements: number, gadgets: number, opponents: number) =>
      `${achievements} Errungenschaften geben ${gadgets} Gadgets` +
      (opponents > 0 ? `, ${opponents} besiegte Gegner haben ein eigenes Banner` : ''),
    beat: (opponent: string) => `Ein Spiel gegen ${opponent} gewonnen.`,
    opponent: 'Gegner:',
    opponentOf: (opponent: string, teams: string[]) => (teams.length > 0 ? `${opponent} (${teams.join(', ')})` : opponent),
    jump: 'Springen zu',
    evaluated: 'Auswertung:',
    gadgets: 'Gadgets',
    whileHeld: 'nur solange man den Titel hat',
    forStar: (star: number) => `${star}. Stern`,
    forOpponent: (opponent: string) => `Sieg gegen ${opponent}`,
    lookNames: 'Auch als:',
  },
  vote: {
    title: 'Nach dem Spieltag',
    mvp: 'Wer war MVP?',
    mvpHint: 'Eine Stimme, nicht für dich selbst.',
    nobody: 'Niemand',
    tokens: 'Tokens verteilen',
    given: (given: number, of: number) => `${given} von ${of} vergeben`,
    tokensHint: 'Wähle ein Token und dann eine Person. Höchstens eines pro Person, niemand sieht, von wem es kommt.',
    token: 'Token',
    give: 'Geben',
    takeBack: (token: string, person: string) => `${token} für ${person} zurücknehmen`,
    send: 'Abschicken',
    change: 'Stimme ändern',
    thanks: (until: string) =>
      `Danke! Deine Stimme ist drin. Ändern kannst du sie, bis alle abgestimmt haben, längstens bis ${until}.`,
    notThere: 'Abstimmen können alle, die am Spieltag dabei waren.',
    open: (until: string, voters: number) =>
      `Die Abstimmung läuft, bis alle abgestimmt haben, die dabei waren, längstens bis ${until}. ` +
      `${voters === 1 ? '1 Person hat' : voters + ' Personen haben'} abgestimmt.`,
    closedMvp: (names: string) => `MVP des Spieltags: ${names}`,
    closedNone: 'Die Abstimmung ist zu. Niemand wurde zum MVP gewählt.',
    closedTokens: 'Die Tokens sind verteilt: Schau bei deinen Errungenschaften nach.',
    mvpChip: 'MVP',
  },
  settings: {
    title: 'Errungenschaften einstellen',
    back: 'Zu «Meine Errungenschaften»',
    intro:
      'Was es gibt, wie man es holt und wer es ein- oder ausschaltet. Pro Team wählen die Coaches eine Fassung, können ' +
      'jeden Namen überschreiben und ausschalten, was nicht passt. Was dem Verein gehört, stellen die Admins ein.',
    club: 'Für den ganzen Verein',
    enabled: 'Errungenschaften eingeschaltet',
    disabled: 'Errungenschaften ausgeschaltet',
    enabledHint:
      'Solange sie aus sind, sieht niemand etwas davon. Es zählt erst, was ab dem Tag des ersten Einschaltens passiert.',
    onlyAdmins: 'Nur Admins können die Errungenschaften für den Verein ein- oder ausschalten.',
    onlyAdminsClub: 'Was dem Verein gehört, können nur Admins einstellen.',
    onlyCoaches: 'Die Errungenschaften können nur Coaches und Admins einstellen.',
    kinds: 'Arten',
    scopeHint:
      'Pro Team: die Coaches schalten sie ein oder aus und wählen Fassung und Namen. Pro Verein: die Admins, je einmal ' +
      'für aktive Teams und für Juniorenteams. Was aus ist, sieht niemand.',
    presenceHint:
      'Dabei sein: es zählt die Antwort «Dabei», die nach dem Termin steht. Wo die Anwesenheit erfasst wurde, zählt diese.',
    loeliHint:
      'Löli: Sie sind aus, bis die Coaches sie für ihr Team einschalten, und immer geheim. Ob ein Löli zu einem Team ' +
      'passt, entscheiden die Coaches selbst. Jeder Löli kostet Punkte.',
    pointsHint:
      'Punkte: Jede Errungenschaft gibt Punkte, je seltener, desto mehr (10, 25, 50 oder 100). Ein Löli kostet 20. ' +
      'Mit den Punkten kauft man im Shop Gadgets für Okti. Dazu gibt jede Errungenschaft und jedes Level der Serie ' +
      'ein eigenes Gadget, das es nicht zu kaufen gibt.',
    formsHint:
      'Wo es eine weibliche und eine männliche Form gibt, stehen beide da, getrennt mit Schrägstrich: «Königin / König». ' +
      'Die App zeigt die Form, die zur Person passt; ohne Angabe beide.',
    series: (top: number) => `Serie: ${top} Level`,
    seriesHint:
      'Jede Woche, in der alle Termine vor der Antwortfrist beantwortet sind, zählt. Eine verpasste Frist kostet am ' +
      'Anfang ein Level, und der Weg zum nächsten beginnt neu. Ab den Leveln, die zehn Wochen oder mehr brauchen, ' +
      'kostet sie fünf Wochen: das Level geht nur verloren, wenn weniger als fünf Wochen gesammelt sind. Wochen ohne ' +
      'Termine halten die Serie an. Ein Level, das jemand noch nie erreicht hat, zeigt weder Titel noch Maskottchen. ' +
      'Jedes Level gibt Gadgets für Okti, die langen Level ein ganzes Design. Hier siehst du alle.',
    seriesAll: 'Alle Level mit Titel und Maskottchen',
    start: 'Start',
    afterWeeks: (weeks: number) => `nach ${weeks} ${weeks === 1 ? 'Woche' : 'Wochen'} in Serie`,
    target: 'Einstellen für',
    clubTarget: { ACTIVE: 'Verein: aktive Teams', JUNIOR: 'Verein: Juniorenteams' },
    junior: 'Juniorenteam',
    juniorHint: 'Juniorenteams bekommen zuerst die zahmeren Fassungen. Alles lässt sich ändern.',
    opponents: 'Gegner besiegt',
    opponentsHint:
      'Für jeden Sieg gegen einen Gegner gibt es ein geheimes Banner. Ohne eigenen Namen heisst es «<Gegner> besiegt».',
    opponentTitle: (opponent: string) => `Name für einen Sieg gegen ${opponent}`,
    opponentPlaceholder: (opponent: string) => `${opponent} besiegt`,
    noOpponents: 'Dieses Team hat in dieser Saison noch keine Gegner.',
    secret: 'Geheim',
    notComputed: 'Wird noch nicht vergeben',
    notComputedHint: 'Diese Errungenschaft steht im Katalog, die Plattform kann sie aber noch nicht vergeben.',
    stars: 'Sterne:',
    gadget: 'Gadget für Okti:',
    gadgets: 'Gadgets:',
    looks: (who: string) => `Fassung für ${who}`,
    lookActive: 'Vorgabe Aktive',
    lookJunior: 'Vorgabe Junioren',
    lookOther: 'Zur Wahl',
    ownName: (who: string) => `Eigener Name für ${who}`,
    more: 'Weitere Ideen:',
    on: 'Eingeschaltet',
    off: 'Ausgeschaltet',
    saved: 'Gespeichert',
    filter: 'Filter',
    feedback: 'Rückmeldung (nur im Testmodus)',
    feedbackHint:
      'Schreib zu jeder Errungenschaft, was anders sein soll. Die Kommentare bleiben in diesem Browser; kopiere den ' +
      'Text und gib ihn zurück.',
    comment: 'Dein Kommentar',
    commentPlaceholder: 'Was soll anders sein? Regel, Name, Icon …',
    general: 'Sonst noch etwas?',
    copy: 'Rückmeldung kopieren',
    copied: 'Kopiert',
    summary: 'Deine Rückmeldung',
  },
} as const;
