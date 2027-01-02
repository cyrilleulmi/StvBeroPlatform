package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.analysis.GroupRules.TeamList;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** SUH-19: the matches of a group from the lists of its teams. */
class GroupRulesTest {

    private static final List<String> TABLE = List.of("Rot", "Blau", "Grün", "Gelb");
    private static final Instant OLD = Instant.parse("2026-12-01T04:00:00Z");
    private static final Instant START = Instant.parse("2026-12-05T13:00:00Z");
    private static final Instant DUE = START.plusSeconds(3600);

    private static SuMatch match(int id, Instant start, String home, String away, String result) {
        return new SuMatch(id, start, home, away, "Halle", null, null, null, null, result);
    }

    private static TeamList list(int id, Instant loadedAt, SuMatch... matches) {
        return new TeamList(id, TABLE.get(id - 1), List.of(matches), loadedAt);
    }

    private static final SuMatch RED_BLUE = match(1, START, "Rot", "Blau", null);
    private static final SuMatch GREEN_YELLOW = match(2, START, "Grün", "Gelb", null);
    private static final SuMatch RED_GREEN = match(3, START.plusSeconds(1800), "Rot", "Grün", null);
    private static final SuMatch LATER = match(4, START.plusSeconds(864000), "Blau", "Gelb", null);

    @Test
    void eachMatchOnceAsTheNewestListSaysAndOnlyOfTheGroup() {
        SuMatch result = match(1, START, "Rot", "Blau", "3:1");
        SuMatch other = match(9, START, "Rot", "Fremd", "9:0");
        assertEquals(List.of(result), GroupRules.matches(TABLE,
                List.of(list(1, DUE, result, other), list(2, OLD, RED_BLUE))).stream().map(GroupRules.Seen::match).toList());
    }

    @Test
    void aMatchTheNewerListNoLongerHasWasCancelled() {
        assertEquals(List.of(), GroupRules.matches(TABLE, List.of(list(1, DUE), list(2, OLD, RED_BLUE))));
        // A result stays
        assertEquals(1, GroupRules.matches(TABLE, List.of(list(1, DUE),
                list(2, OLD, match(1, START, "Rot", "Blau", "3:1")))).size());
    }

    @Test
    void firstTimeEveryListAndThenNone() {
        List<TeamList> none = List.of(new TeamList(1, "Rot", null, null), list(2, OLD, RED_BLUE, LATER));
        assertEquals(Set.of(1), GroupRules.toAsk(TABLE, none, OLD));
        assertEquals(Set.of(), GroupRules.toAsk(TABLE, all(OLD), START));
    }

    @Test
    void asFewListsAsBringTheNewsOfAllMatches() {
        // Rot plays Blau and Grün, Grün plays Gelb: two lists for three matches
        Set<Integer> ask = GroupRules.toAsk(TABLE, all(OLD), DUE);
        assertEquals(2, ask.size());
        assertEquals(Set.of(1, 3), ask);
    }

    @Test
    void aListWithoutAnyMatchAheadIsLookedAtOnceAWeekWhileTheGroupPlays() {
        List<TeamList> lists = List.of(list(1, OLD), list(2, OLD, LATER), list(4, OLD, LATER));
        assertEquals(Set.of(), GroupRules.toAsk(TABLE, lists, OLD.plusSeconds(5 * 86400)));
        assertEquals(Set.of(1), GroupRules.toAsk(TABLE, lists, OLD.plusSeconds(7 * 86400)));
    }

    private static List<TeamList> all(Instant loadedAt) {
        return List.of(list(1, loadedAt, RED_BLUE, RED_GREEN), list(2, loadedAt, RED_BLUE, LATER),
                list(3, loadedAt, RED_GREEN, GREEN_YELLOW), list(4, loadedAt, GREEN_YELLOW, LATER));
    }
}
