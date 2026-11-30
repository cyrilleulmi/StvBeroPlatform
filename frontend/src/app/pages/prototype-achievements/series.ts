/**
 * PROTOTYPE (throwaway): the series («Serie») of answering on time, as a ladder of levels of its own. Every week
 * in which all events were answered before their deadline counts. A missed deadline costs one level. A level that
 * was never reached stays secret: neither its title nor its mascot shows.
 */

export interface Level {
  /** Weeks on time it takes from the level before. */
  step: number;
  /** A job title that gets more absurd with every level, as «weiblich / männlich» where there are two forms. */
  title: string;
}

/** Level 0 is where everyone starts. Three levels of one week, three of two, three of five, three of ten, six of twenty. */
export const LEVELS: Level[] = [
  { step: 0, title: 'Schnupperlehre' },
  { step: 1, title: 'Högeli-Setzerin / Högeli-Setzer' },
  { step: 1, title: 'Högeli-Fachkraft' },
  { step: 1, title: 'Sachbearbeiterin Zu- und Absagen / Sachbearbeiter Zu- und Absagen' },
  { step: 2, title: 'Teamleiterin Pünktlichkeit / Teamleiter Pünktlichkeit' },
  { step: 2, title: 'Fristen-Beauftragte / Fristen-Beauftragter' },
  { step: 2, title: 'Stabsstelle Kalenderpflege' },
  { step: 5, title: 'Senior Högeli Consultant' },
  { step: 5, title: 'Head of Zusagen' },
  { step: 5, title: 'Chief Högeli Officer' },
  { step: 10, title: 'Verwaltungsrätin der Termin AG / Verwaltungsrat der Termin AG' },
  { step: 10, title: 'Direktorin im Bundesamt für Pünktlichkeit / Direktor im Bundesamt für Pünktlichkeit' },
  { step: 10, title: 'UNO-Sondergesandte für Anwesenheit / UNO-Sondergesandter für Anwesenheit' },
  { step: 20, title: 'Hüterin der heiligen Antwortfrist / Hüter der heiligen Antwortfrist' },
  { step: 20, title: 'Orakel der Hallenbelegung' },
  { step: 20, title: 'Erzkanzlerin des ewigen Kalenders / Erzkanzler des ewigen Kalenders' },
  { step: 20, title: 'Grossmeisterin im Orden vom pünktlichen Högeli / Grossmeister im Orden vom pünktlichen Högeli' },
  { step: 20, title: 'Intergalaktische Terminaufsicht' },
  { step: 20, title: 'Herrscherin über Raum, Zeit und Kalender / Herrscher über Raum, Zeit und Kalender' },
];

export const TOP_LEVEL = LEVELS.length - 1;

/** Weeks on time in a row it takes to reach a level from the start. */
export function weeksTo(level: number): number {
  return LEVELS.slice(0, level + 1).reduce((sum, l) => sum + l.step, 0);
}

export interface Series {
  level: number;
  /** Weeks on time since the level was reached. */
  weeks: number;
  /** The highest level ever reached: up to here titles and mascots are known. */
  best: number;
}

/** A week in which everything was answered on time. */
export function weekOnTime(series: Series): Series {
  if (series.level === TOP_LEVEL) return series;
  const weeks = series.weeks + 1;
  if (weeks < LEVELS[series.level + 1].step) return { ...series, weeks };
  return { level: series.level + 1, weeks: 0, best: Math.max(series.best, series.level + 1) };
}

/** A missed deadline: one level back, and the way to the next level starts again. What was reached stays known. */
export function deadlineMissed(series: Series): Series {
  return { ...series, level: Math.max(0, series.level - 1), weeks: 0 };
}
