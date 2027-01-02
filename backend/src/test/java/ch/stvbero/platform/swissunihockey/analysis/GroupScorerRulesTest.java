package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SuMatchReport.Goal;
import ch.stvbero.platform.swissunihockey.SuNotFound;
import ch.stvbero.platform.swissunihockey.SuUnavailable;
import ch.stvbero.platform.swissunihockey.league.LeagueDto;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** SUH-18: who scores in the group. Our team is «Rot». */
class GroupScorerRulesTest {

    private static LeagueDto.Row row(int rank, String team, int matches) {
        return new LeagueDto.Row(rank, team, matches, 0, 0, 0, 0, 0, 0, team.equals("Rot"), 100 + rank);
    }

    private static SuMatch match(int id, String home, String away, String result) {
        return new SuMatch(id, Instant.parse("2026-10-03T13:00:00Z"), home, away, "Halle", "Ort", null, null, null,
                result);
    }

    private static final SuMatch RED_BLUE = match(1, "Rot", "Blau", "2:1");
    private static final SuMatch BLUE_GREEN = match(2, "Blau", "Grün", "1:1");
    private static final SuMatch TO_PLAY = match(3, "Grün", "Rot", null);
    private static final SuMatch OTHER_GROUP = match(4, "Rot", "Fremd", "9:0");
    private static final SuMatch CUP = match(5, "Blau", "Rot", "4:3");

    private static final List<LeagueDto.Row> TABLE = List.of(row(1, "Rot", 1), row(2, "Blau", 2), row(3, "Grün", 1));

    @Test
    void suh18EveryPlayedMatchOfTheGroupOnce() {
        List<SuMatch> played = GroupScorerRules.played(TABLE,
                List.of(List.of(RED_BLUE, TO_PLAY, OTHER_GROUP), List.of(BLUE_GREEN, RED_BLUE)));
        assertEquals(List.of(RED_BLUE, BLUE_GREEN), played);
        assertEquals(3, GroupScorerRules.goals(RED_BLUE));
    }

    @Test
    void suh18OnlyMatchesAboveTheTableMayBeCup() {
        assertEquals(List.of(), GroupScorerRules.maybeCup(TABLE, List.of(RED_BLUE, BLUE_GREEN)));
        // One too many for «Rot» and «Blau»: both matches between the two are asked for, the one of «Grün» is not
        assertEquals(List.of(RED_BLUE, CUP), GroupScorerRules.maybeCup(TABLE, List.of(RED_BLUE, BLUE_GREEN, CUP)));
    }

    @Test
    void suh18AForfeitIsKeptAsAnEmptyReportAndAnOutageStaysOne() {
        SuMatchReport empty = GroupScorerRules.reportOrEmpty(7, () -> {
            throw new SuNotFound("Only for finished games");
        });
        assertEquals(new SuMatchReport(7, null, List.of(), List.of(), List.of()), empty);
        assertThrows(SuUnavailable.class, () -> GroupScorerRules.reportOrEmpty(7, () -> {
            throw new SuUnavailable("not reachable");
        }));
    }

    @Test
    void suh18PointsThenGoalsAndTheSameRankForTheSame() {
        Map<Integer, SuMatchReport> reports = Map.of(
                1, new SuMatchReport(1, "2:1", List.of(), List.of(
                        new Goal(1, "A. Muster", "B. Zwei", 1, 0, true),
                        new Goal(2, "A. Muster", null, 1, 1, false),
                        new Goal(3, null, null, 2, 1, true)), List.of()),
                2, new SuMatchReport(2, "1:1", List.of(), List.of(
                        new Goal(4, "C. Drei", "A. Muster", 1, 0, true),
                        new Goal(5, "D. Vier", null, 1, 1, false)), List.of()));

        List<LeagueScorersDto.Row> scorers = GroupScorerRules.scorers(TABLE, List.of(RED_BLUE, BLUE_GREEN), reports);

        assertEquals(List.of(
                // The same name in two teams: two players
                new LeagueScorersDto.Row(1, "A. Muster", "Blau", 102, false, 1, 1, 2),
                new LeagueScorersDto.Row(2, "A. Muster", "Rot", 101, true, 1, 0, 1),
                new LeagueScorersDto.Row(2, "C. Drei", "Blau", 102, false, 1, 0, 1),
                new LeagueScorersDto.Row(2, "D. Vier", "Grün", 103, false, 1, 0, 1),
                new LeagueScorersDto.Row(5, "B. Zwei", "Rot", 101, true, 0, 1, 1)), scorers);
    }
}
