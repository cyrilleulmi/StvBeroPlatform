package ch.stvbero.platform.swissunihockey;

/**
 * How a team did in one season, from the «Teamstatistik» of swiss unihockey (SUH-17). All texts as delivered.
 *
 * @param season  e.g. «2025/26»
 * @param league  e.g. «Damen KF 1. Liga», or {@code null}
 * @param rank    rank after the qualification, e.g. «6.», or {@code null}
 * @param playoff e.g. «Playoff-Viertelfinals (ausgeschieden)», or {@code null}
 * @param cup     e.g. «Ligacup Damen Achtelfinal (ausgeschieden)», or {@code null}
 */
public record SuSeasonRecord(String season, String league, String rank, String playoff, String cup) {
}
