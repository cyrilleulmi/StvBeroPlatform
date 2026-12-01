/** The texts of the achievements (ERR) that are not names or descriptions of an achievement (those: catalogue-*.ts). */
export const TEXTS = {
  loading: 'Wird geladen …',
  page: {
    title: 'Meine Errungenschaften',
    settings: 'Einstellen',
    off: 'Die Errungenschaften sind in deinem Verein ausgeschaltet.',
    team: 'Team',
    secret: 'Geheimes Banner',
    earnedOf: (earned: number, all: number) => `${earned} von ${all}`,
  },
  series: {
    title: 'Deine Serie',
    level: 'Level',
    levels: 'Deine Level',
    weeks: (have: number, of: number) => `${have} von ${of} ${of === 1 ? 'Woche' : 'Wochen'}`,
    toLevel: (level: number, title: string) => `bis Level ${level}: «${title}»`,
    toSecretLevel: (level: number) => `bis Level ${level}. Was dort wartet, ist noch geheim.`,
    top: 'Höchstes Level. Höher geht es nicht.',
    hint:
      'Jede Woche, in der du alles vor der Antwortfrist beantwortest, zählt. Einmal vergessen: ein Level zurück. ' +
      'Level, die du noch nie erreicht hast, bleiben geheim.',
    all: (top: number) => `Alle ${top} Level`,
    start: 'Start',
    afterWeeks: (weeks: number) => `${weeks} Wo.`,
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
    thanks: (until: string) => `Danke! Deine Stimme ist drin. Bis ${until} kannst du sie ändern.`,
    notThere: 'Abstimmen können alle, die am Spieltag dabei waren.',
    open: (until: string, voters: number) =>
      `Die Abstimmung läuft bis ${until}. ${voters === 1 ? '1 Person hat' : voters + ' Personen haben'} abgestimmt.`,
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
      'Löli: nur in aktiven Teams, nie in Juniorenteams. Sie sind aus, bis die Coaches sie einschalten, und immer geheim.',
    formsHint:
      'Wo es eine weibliche und eine männliche Form gibt, stehen beide da, getrennt mit Schrägstrich: «Königin / König». ' +
      'Die App zeigt die Form, die zur Person passt; ohne Angabe beide.',
    series: (top: number) => `Serie: ${top} Level`,
    seriesHint:
      'Jede Woche, in der alle Termine vor der Antwortfrist beantwortet sind, zählt. Eine verpasste Frist: ein Level ' +
      'zurück, und der Weg zum nächsten Level beginnt neu. Wochen ohne Termine halten die Serie an. Ein Level, das ' +
      'jemand noch nie erreicht hat, zeigt weder Titel noch Maskottchen. Hier siehst du alle.',
    seriesAll: 'Alle Level mit Titel und Maskottchen',
    start: 'Start',
    afterWeeks: (weeks: number) => `nach ${weeks} ${weeks === 1 ? 'Woche' : 'Wochen'} in Serie`,
    target: 'Einstellen für',
    clubTarget: { ACTIVE: 'Verein: aktive Teams', JUNIOR: 'Verein: Juniorenteams' },
    junior: 'Juniorenteam',
    juniorHint: 'Juniorenteams bekommen zuerst die zahmeren Fassungen und nie einen Löli.',
    opponents: 'Gegner besiegt',
    opponentsHint:
      'Für jeden Sieg gegen einen Gegner gibt es ein geheimes Banner. Ohne eigenen Namen heisst es «<Gegner> besiegt».',
    opponentTitle: (opponent: string) => `Name für einen Sieg gegen ${opponent}`,
    opponentPlaceholder: (opponent: string) => `${opponent} besiegt`,
    noOpponents: 'Dieses Team hat in dieser Saison noch keine Gegner.',
    secret: 'Geheim',
    onlyActive: 'Nur Aktive',
    notComputed: 'Wird noch nicht vergeben',
    notComputedHint: 'Diese Errungenschaft steht im Katalog, die Plattform kann sie aber noch nicht vergeben.',
    stars: 'Sterne:',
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
