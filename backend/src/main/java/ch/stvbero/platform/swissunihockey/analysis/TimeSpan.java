package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.swissunihockey.analysis.AnalysisRules.TeamMatch;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.RangeKind;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The time span of the team analysis (SUH-17, E-194): the last x matches, the last x seasons or only this season,
 * and which season a match belongs to. Without a database, so that unit tests can check it.
 */
public final class TimeSpan {

    /** The time span without a choice: the last ten matches (E-194). */
    public static final int DEFAULT_MATCHES = 10;

    public static final int MAX_MATCHES = 50;

    public static final int DEFAULT_SEASONS = 2;

    public static final int MAX_SEASONS = 5;

    /** For the last matches, at most this many seasons before the current one are asked from swiss unihockey. */
    public static final int MAX_BACK = 5;

    /** A season begins on 1 September: what is played before counts for the season before (E-194). */
    static final int SEASON_START_MONTH = 9;

    private TimeSpan() {
    }

    /**
     * The time span the figures are worked out from.
     *
     * @param count matches or seasons; 1 for {@link RangeKind#SEASON}
     */
    public record Span(RangeKind kind, int count) {
    }

    /**
     * The time span asked for: without a kind the last {@link #DEFAULT_MATCHES} matches, without a count ten
     * matches or two seasons. 400 if the count is out of range.
     */
    public static Span span(RangeKind kind, Integer count) {
        if (kind == null || kind == RangeKind.MATCHES) {
            return new Span(RangeKind.MATCHES, count(count, DEFAULT_MATCHES, MAX_MATCHES, "Spiele"));
        }
        if (kind == RangeKind.SEASONS) {
            return new Span(RangeKind.SEASONS, count(count, DEFAULT_SEASONS, MAX_SEASONS, "Saisons"));
        }
        return new Span(RangeKind.SEASON, 1);
    }

    private static int count(Integer count, int byDefault, int max, String what) {
        if (count == null) {
            return byDefault;
        }
        if (count < 1 || count > max) {
            throw DomainError.invalidField("count", "Bitte 1 bis " + max + " " + what + " wählen.");
        }
        return count;
    }

    /**
     * Start year of the season a match belongs to: 2026 from 1 September 2026 to 31 August 2027. Cup matches in
     * summer, before the championship starts in September or October, count for the season before (E-194).
     */
    public static int seasonOf(Instant startTime) {
        LocalDate day = startTime.atZone(BackendClock.ZONE).toLocalDate();
        return day.getMonthValue() >= SEASON_START_MONTH ? day.getYear() : day.getYear() - 1;
    }

    /** «2026/27» */
    public static String seasonName(int startYear) {
        return startYear + "/" + String.format("%02d", (startYear + 1) % 100);
    }

    /**
     * Whether the match list of one more season before must be asked from swiss unihockey.
     *
     * @param played        played matches loaded so far
     * @param loadedSeasons match lists loaded so far, the current season included
     */
    public static boolean earlierNeeded(Span span, int played, int loadedSeasons) {
        return switch (span.kind()) {
            case MATCHES -> played < span.count() && loadedSeasons <= MAX_BACK;
            case SEASONS -> loadedSeasons < span.count();
            case SEASON -> false;
        };
    }

    /** How many of the matches have a result. */
    public static int playedCount(List<TeamMatch> matches) {
        return (int) matches.stream().filter(m -> AnalysisRules.played(m) != null).count();
    }

    /**
     * The played matches of the time span, the latest first, each match once.
     *
     * @param currentSeason start year of the current season
     */
    public static List<TeamMatch> inSpan(List<TeamMatch> matches, Span span, int currentSeason) {
        Map<Integer, TeamMatch> byId = new LinkedHashMap<>();
        matches.stream()
                .filter(m -> AnalysisRules.played(m) != null)
                .sorted(Comparator.comparing((TeamMatch m) -> m.match().startTime()).reversed()
                        .thenComparing(Comparator.comparing((TeamMatch m) -> m.match().suMatchId()).reversed()))
                .forEach(m -> byId.putIfAbsent(m.match().suMatchId(), m));
        int firstSeason = span.kind() == RangeKind.MATCHES ? Integer.MIN_VALUE : currentSeason - span.count() + 1;
        return byId.values().stream()
                .filter(m -> seasonOf(m.match().startTime()) >= firstSeason)
                .limit(span.kind() == RangeKind.MATCHES ? span.count() : Long.MAX_VALUE)
                .toList();
    }
}
