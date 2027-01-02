package ch.stvbero.platform.swissunihockey.store;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.Collection;
import java.util.List;

/**
 * When something from swiss unihockey has to be asked for again (SUH-19, E-276): one policy for the sync, the table,
 * the team analysis, the scorers and the achievements. What is stored stays current until a match can have changed it.
 * <ul>
 *   <li><b>No match due:</b> nothing but the match list of a linked team, once a day; once a week if no match is
 *       ahead.</li>
 *   <li><b>Match day:</b> from {@link #DUE_AFTER} after its start a match is due. As long as its result or report is
 *       missing, every {@link #INTERVAL}; after {@link #GIVE_UP_AFTER} only once a day.</li>
 *   <li><b>Corrections:</b> what came in on the match day is asked for once more {@link #AGAIN_AFTER} after the start
 *       and the next morning.</li>
 * </ul>
 */
public final class FreshnessRules {

    /** No match is over sooner than this after its start (two periods of 20 minutes). */
    public static final Duration DUE_AFTER = Duration.ofMinutes(30);

    /** How often results and reports that are missing are asked for on a match day. */
    public static final Duration INTERVAL = Duration.ofMinutes(10);

    /** The first look for corrections. */
    public static final Duration AGAIN_AFTER = Duration.ofHours(3);

    /** A match without a result for so long was forgotten, abandoned or postponed: once a day from now on. */
    public static final Duration GIVE_UP_AFTER = Duration.ofHours(6);

    /** The second look for corrections is the next morning; the daily check of the match lists too. Swiss time. */
    public static final LocalTime MORNING = LocalTime.of(4, 30);

    /** A report without goals (ERR-29, SUH-17) may still be filled in: asked for again after this long … */
    public static final Duration EMPTY = Duration.ofHours(12);

    /** … for so long after the match. */
    public static final Duration FILLED_IN = Duration.ofDays(14);

    /** With no match ahead, the match list is looked at once a week. */
    public static final int BREAK_DAYS = 7;

    /** A failure is not asked for again right away, whoever opens whichever page. */
    public static final Duration FAILED = Duration.ofMinutes(5);

    /** The background tries again after a failure, if no match is due; otherwise after {@link #INTERVAL}. */
    public static final Duration RETRY = Duration.ofHours(3);

    /** A page waits for swiss unihockey no longer than this in all. */
    public static final Duration PAGE = Duration.ofSeconds(20);

    /** A page that waits for answers looks again after this many seconds … */
    static final int RELOAD_LOADING = 10;

    /** … and on a match day after this many. That asks the app, not swiss unihockey. */
    static final int RELOAD_MATCH_DAY = 120;

    private FreshnessRules() {
    }

    // ------------------------------------------------------------------ One match

    /** Whether the match can be over. */
    public static boolean due(Instant start, Instant now) {
        return !start.plus(DUE_AFTER).isAfter(now);
    }

    /** Whether a result that is missing can arrive any minute. */
    public static boolean live(Instant start, Instant now) {
        return due(start, now) && start.plus(GIVE_UP_AFTER).isAfter(now);
    }

    /** Loaded after the last look for corrections that is due by now. */
    public static boolean corrected(Instant start, Instant loadedAt, Instant now) {
        Instant morning = morningAfter(start);
        Instant again = start.plus(AGAIN_AFTER);
        for (Instant look : again.isAfter(morning) ? List.of(again, morning) : List.of(morning, again)) {
            if (!look.isAfter(now)) {
                return !loadedAt.isBefore(look);
            }
        }
        return true;
    }

    /** Whether a match list loaded at {@code loadedAt} says about this match what can be known. */
    public static boolean matchCurrent(SuMatch match, Instant loadedAt, Instant now) {
        Instant start = match.startTime();
        if (!due(start, now)) {
            return true;
        }
        if (match.result() != null) {
            return corrected(start, loadedAt, now);
        }
        if (live(start, now)) {
            return loadedAt.plus(INTERVAL).isAfter(now);
        }
        Instant needed = earlier(lastMorning(now), start.plus(FILLED_IN));
        return !loadedAt.isBefore(needed);
    }

    // ------------------------------------------------------------------ Match lists and tables

    /**
     * The match list of a team that is opened now and then: asked for again only if one of its matches can have
     * changed it, or after a week if no match is ahead.
     *
     * @param matches {@code null}: swiss unihockey knows no such team
     */
    public static boolean listCurrent(List<SuMatch> matches, Instant loadedAt, Instant now) {
        if (matches == null) {
            return loadedAt.plus(EMPTY).isAfter(now);
        }
        return matchesCurrent(matches, loadedAt, now) && (ahead(matches, now) || thisWeek(loadedAt, now));
    }

    /**
     * The match list of a linked team: «are there matches?» once a day, so that a postponed match is noticed. Also
     * for the table of a group whose other matches are not known.
     */
    public static boolean dailyCurrent(List<SuMatch> matches, Instant loadedAt, Instant now) {
        return matchesCurrent(matches, loadedAt, now)
                && (ahead(matches, now) ? !loadedAt.isBefore(lastMorning(now)) : thisWeek(loadedAt, now));
    }

    /** Whether no match of the list can have changed since it was loaded. */
    public static boolean matchesCurrent(Collection<SuMatch> matches, Instant loadedAt, Instant now) {
        return matches.stream().allMatch(match -> matchCurrent(match, loadedAt, now));
    }

    /** Whether the list names a match that is still to be played. */
    public static boolean ahead(Collection<SuMatch> matches, Instant now) {
        return matches.stream().anyMatch(match -> !due(match.startTime(), now));
    }

    /** Whether one of the matches can get its result any minute. */
    public static boolean anyLive(Collection<SuMatch> matches, Instant now) {
        return matches.stream().anyMatch(match -> match.result() == null && live(match.startTime(), now));
    }

    /**
     * Whether the table counts a match whose result was loaded at {@code resultAt}: on the match day the table has to
     * be newer than the result, later it only has to have seen the corrections.
     */
    public static boolean tableCounts(SuMatch match, Instant resultAt, Instant tableAt, Instant now) {
        Instant start = match.startTime();
        if (match.result() == null || !due(start, now)) {
            return true;
        }
        return corrected(start, tableAt, now) && !(today(match, now) && tableAt.isBefore(resultAt));
    }

    /** Whether the match was played in the last 24 hours. */
    public static boolean today(SuMatch match, Instant now) {
        return due(match.startTime(), now) && match.startTime().plus(Duration.ofDays(1)).isAfter(now);
    }

    // ------------------------------------------------------------------ Reports and the rest

    /**
     * The report of a played match.
     *
     * @param report {@code null}: swiss unihockey has none (yet, or never for a forfeit)
     */
    public static boolean reportCurrent(SuMatchReport report, Instant loadedAt, Instant start, Instant now) {
        return report != null && !report.goals().isEmpty() ? corrected(start, loadedAt, now)
                : emptyCurrent(loadedAt, start, now);
    }

    /** What can still be filled in after a match: a report without goals, a line-up without players. */
    public static boolean emptyCurrent(Instant loadedAt, Instant start, Instant now) {
        if (!corrected(start, loadedAt, now)) {
            return false;
        }
        if (start.plus(AGAIN_AFTER).isAfter(now)) {
            return loadedAt.plus(INTERVAL).isAfter(now);
        }
        return !start.plus(FILLED_IN).isAfter(now) || loadedAt.plus(EMPTY).isAfter(now);
    }

    /** What only changes with a match that was played: seasons of a team, earlier matches of two teams. */
    public static boolean nothingPlayedSince(Instant loadedAt, Collection<Instant> starts, Instant now) {
        return starts.stream().allMatch(start -> corrected(start, loadedAt, now));
    }

    // ------------------------------------------------------------------ Failures and pages

    /** Whether the last request failed so recently that nobody asks again. */
    public static boolean failedJustNow(Instant failedAt, Instant now) {
        return failedAt != null && failedAt.plus(FAILED).isAfter(now);
    }

    /** Whether the background tries again after a failure. */
    public static boolean tryAgain(Instant failedAt, boolean live, Instant now) {
        return failedAt == null || !failedAt.plus(live ? INTERVAL : RETRY).isAfter(now);
    }

    /**
     * After how many seconds an open page looks again, or {@code null} if nothing new is expected today.
     *
     * @param loading whether answers are still on the way
     * @param missing whether a result or a report of a match of today is missing
     * @param starts  when the matches start that are still to be played
     */
    public static Integer reloadAfter(boolean loading, boolean missing, Collection<Instant> starts, Instant now) {
        if (loading) {
            return RELOAD_LOADING;
        }
        if (missing) {
            return RELOAD_MATCH_DAY;
        }
        Instant midnight = now.atZone(BackendClock.ZONE).toLocalDate().plusDays(1).atStartOfDay(BackendClock.ZONE)
                .toInstant();
        return starts.stream().map(start -> start.plus(DUE_AFTER))
                .filter(due -> due.isAfter(now) && due.isBefore(midnight)).min(Instant::compareTo)
                .map(due -> (int) Math.max(RELOAD_MATCH_DAY, Duration.between(now, due).toSeconds())).orElse(null);
    }

    // ------------------------------------------------------------------ Days

    static Instant lastMorning(Instant now) {
        ZonedDateTime today = now.atZone(BackendClock.ZONE);
        ZonedDateTime morning = today.with(MORNING);
        return (morning.isAfter(today) ? morning.minusDays(1) : morning).toInstant();
    }

    private static Instant morningAfter(Instant start) {
        return start.atZone(BackendClock.ZONE).plusDays(1).with(MORNING).toInstant();
    }

    private static boolean thisWeek(Instant loadedAt, Instant now) {
        return loadedAt.atZone(BackendClock.ZONE).toLocalDate().plusDays(BREAK_DAYS)
                .isAfter(now.atZone(BackendClock.ZONE).toLocalDate());
    }

    private static Instant earlier(Instant a, Instant b) {
        return a.isBefore(b) ? a : b;
    }
}
