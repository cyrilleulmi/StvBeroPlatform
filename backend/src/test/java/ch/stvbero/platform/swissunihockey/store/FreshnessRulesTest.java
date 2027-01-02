package ch.stvbero.platform.swissunihockey.store;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

import static ch.stvbero.platform.swissunihockey.store.FreshnessRules.dailyCurrent;
import static ch.stvbero.platform.swissunihockey.store.FreshnessRules.listCurrent;
import static ch.stvbero.platform.swissunihockey.store.FreshnessRules.matchCurrent;
import static ch.stvbero.platform.swissunihockey.store.FreshnessRules.reportCurrent;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** SUH-19: when swiss unihockey is asked again. Match day is Saturday, 05.12.2026, match at 14:00. */
class FreshnessRulesTest {

    private static Instant at(int day, int hour, int minute) {
        return LocalDateTime.of(2026, 12, 1, hour, minute).plusDays(day - 1).atZone(BackendClock.ZONE).toInstant();
    }

    private static SuMatch match(Instant start, String result) {
        return new SuMatch(1, start, "Rot", "Blau", "Halle", null, null, null, null, result);
    }

    private static final Instant START = at(5, 14, 0);
    private static final SuMatch OPEN = match(START, null);
    private static final SuMatch PLAYED = match(START, "4:2");
    private static final SuMatch NEXT = match(at(19, 14, 0), null);

    private static final SuMatchReport EMPTY = new SuMatchReport(1, "4:2", List.of(), List.of(), List.of());
    private static final SuMatchReport GOALS = new SuMatchReport(1, "4:2", List.of(),
            List.of(new SuMatchReport.Goal(1, "A. Muster", null, 1, 0, true)), List.of());

    @Test
    void weekdayWithoutAMatch() {
        // Whoever opens a page: nothing, however old
        assertTrue(listCurrent(List.of(OPEN), at(-20, 9, 0), at(4, 20, 0)));
        // The linked team: once a day, from 04:30 on
        assertTrue(dailyCurrent(List.of(OPEN), at(2, 4, 30), at(3, 4, 29)));
        assertFalse(dailyCurrent(List.of(OPEN), at(2, 4, 30), at(3, 4, 30)));
    }

    @Test
    void matchDayBeforeDuringAndAfter() {
        Instant morning = at(5, 4, 30);
        assertTrue(matchCurrent(OPEN, morning, at(5, 14, 29)), "nothing can be over yet");
        assertFalse(matchCurrent(OPEN, morning, at(5, 14, 30)));
        assertTrue(matchCurrent(OPEN, at(5, 14, 30), at(5, 14, 39)));
        assertFalse(matchCurrent(OPEN, at(5, 14, 30), at(5, 14, 40)), "every ten minutes");
        // The result is there: once more three hours after the start and the next morning, then never again
        assertTrue(matchCurrent(PLAYED, at(5, 15, 10), at(5, 16, 59)));
        assertFalse(matchCurrent(PLAYED, at(5, 15, 10), at(5, 17, 0)));
        assertTrue(matchCurrent(PLAYED, at(5, 17, 0), at(6, 4, 29)));
        assertFalse(matchCurrent(PLAYED, at(5, 17, 0), at(6, 4, 30)));
        assertTrue(matchCurrent(PLAYED, at(6, 4, 30), at(300, 12, 0)));
    }

    @Test
    void lateResultAndMatchWithoutOne() {
        assertFalse(matchCurrent(OPEN, at(5, 19, 40), at(5, 19, 50)), "still every ten minutes in the evening");
        // Six hours after the start: only once a day
        assertTrue(matchCurrent(OPEN, at(5, 19, 55), at(5, 20, 30)));
        assertTrue(matchCurrent(OPEN, at(5, 19, 55), at(6, 4, 29)));
        assertFalse(matchCurrent(OPEN, at(5, 19, 55), at(6, 4, 30)));
        assertTrue(matchCurrent(OPEN, at(6, 4, 30), at(6, 23, 0)));
        // After two weeks not any more
        assertFalse(matchCurrent(OPEN, at(18, 4, 30), at(19, 14, 0)));
        assertTrue(matchCurrent(OPEN, at(19, 14, 0), at(40, 14, 0)));
        // A late result gets its two looks as well
        assertFalse(matchCurrent(PLAYED, at(5, 16, 59), at(5, 21, 0)));
    }

    @Test
    void postponedMatchIsNoLongerDue() {
        // The list of 14:30 says the match is on the 19th
        assertTrue(matchCurrent(NEXT, at(5, 14, 30), at(5, 15, 0)));
        assertTrue(listCurrent(List.of(NEXT), at(5, 14, 30), at(18, 12, 0)));
    }

    @Test
    void breakWithoutAMatchAheadIsLookedAtOnceAWeek() {
        List<SuMatch> over = List.of(PLAYED);
        assertTrue(dailyCurrent(over, at(7, 4, 30), at(13, 23, 59)));
        assertFalse(dailyCurrent(over, at(7, 4, 30), at(14, 4, 30)));
        assertTrue(listCurrent(over, at(7, 4, 30), at(13, 12, 0)));
        assertFalse(listCurrent(over, at(7, 4, 30), at(14, 0, 0)));
        assertFalse(dailyCurrent(List.of(), at(1, 4, 30), at(8, 4, 30)), "no match at all yet");
        // A team swiss unihockey does not know
        assertTrue(listCurrent(null, at(7, 8, 0), at(7, 19, 59)));
        assertFalse(listCurrent(null, at(7, 8, 0), at(7, 20, 0)));
    }

    @Test
    void tableFollowsTheResults() {
        Instant result = at(5, 15, 10);
        assertTrue(FreshnessRules.tableCounts(OPEN, at(5, 15, 0), at(1, 4, 30), at(5, 15, 0)), "no result, no change");
        assertFalse(FreshnessRules.tableCounts(PLAYED, result, at(5, 15, 9), result));
        assertTrue(FreshnessRules.tableCounts(PLAYED, result, result, at(5, 16, 0)));
        assertFalse(FreshnessRules.tableCounts(PLAYED, result, result, at(5, 17, 0)));
        assertFalse(FreshnessRules.tableCounts(PLAYED, at(5, 17, 0), at(5, 17, 0), at(6, 4, 30)));
        // Days later only the corrections count, not when a list was loaded
        assertTrue(FreshnessRules.tableCounts(PLAYED, at(9, 8, 0), at(6, 4, 30), at(9, 8, 0)));
    }

    @Test
    void reportWithGoalsIsCorrectedTwiceThenKept() {
        assertTrue(reportCurrent(GOALS, at(5, 15, 10), START, at(5, 16, 59)));
        assertFalse(reportCurrent(GOALS, at(5, 15, 10), START, at(5, 17, 0)));
        assertFalse(reportCurrent(GOALS, at(5, 17, 0), START, at(6, 4, 30)));
        assertTrue(reportCurrent(GOALS, at(6, 4, 30), START, at(300, 4, 30)));
        // Opened for the first time weeks later: asked once
        assertTrue(reportCurrent(GOALS, at(25, 4, 30), START, at(25, 4, 31)));
    }

    @Test
    void reportWithoutGoalsOrNoneAtAll() {
        for (SuMatchReport none : new SuMatchReport[]{EMPTY, null}) {
            assertTrue(reportCurrent(none, at(5, 15, 10), START, at(5, 15, 19)));
            assertFalse(reportCurrent(none, at(5, 15, 10), START, at(5, 15, 20)), "may come any minute");
            // Later as before: every twelve hours for two weeks
            assertTrue(reportCurrent(none, at(7, 8, 0), START, at(7, 19, 59)));
            assertFalse(reportCurrent(none, at(7, 8, 0), START, at(7, 20, 0)));
            assertTrue(reportCurrent(none, at(7, 8, 0), START, at(19, 14, 0)));
        }
    }

    @Test
    void failuresAreNotAskedForAgainRightAway() {
        assertFalse(FreshnessRules.failedJustNow(null, START));
        assertTrue(FreshnessRules.failedJustNow(START, START.plusSeconds(299)));
        assertFalse(FreshnessRules.failedJustNow(START, START.plusSeconds(300)));
        assertTrue(FreshnessRules.tryAgain(null, false, START));
        assertFalse(FreshnessRules.tryAgain(START, true, START.plusSeconds(599)));
        assertTrue(FreshnessRules.tryAgain(START, true, START.plusSeconds(600)));
        assertFalse(FreshnessRules.tryAgain(START, false, at(5, 16, 59)));
        assertTrue(FreshnessRules.tryAgain(START, false, at(5, 17, 0)));
    }

    @Test
    void openPageLooksAgainOnAMatchDay() {
        List<Instant> starts = List.of(START, at(5, 18, 0), at(19, 14, 0));
        assertEquals(10, FreshnessRules.reloadAfter(true, true, starts, at(5, 15, 0)));
        assertEquals(120, FreshnessRules.reloadAfter(false, true, starts, at(5, 15, 0)));
        assertEquals(3600, FreshnessRules.reloadAfter(false, false, starts, at(5, 17, 30)), "the match at 18:00");
        assertEquals(120, FreshnessRules.reloadAfter(false, false, starts, at(5, 18, 29)));
        assertNull(FreshnessRules.reloadAfter(false, false, starts, at(5, 21, 0)));
        assertNull(FreshnessRules.reloadAfter(false, false, starts, at(8, 12, 0)));
    }
}
