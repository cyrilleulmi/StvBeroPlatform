package ch.stvbero.platform.swissunihockey.comparison;

import ch.stvbero.platform.swissunihockey.SuEncounter;
import ch.stvbero.platform.swissunihockey.SuLineup;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SuMatchReport.Goal;
import ch.stvbero.platform.swissunihockey.SuMatchReport.Penalty;
import ch.stvbero.platform.swissunihockey.SuSeasonRecord;
import ch.stvbero.platform.swissunihockey.SuStanding;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Balance;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.CommonOpponent;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.FirstGoal;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.HeadToHead;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Outcome;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Penalties;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Period;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Reports;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Scorer;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Side;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Streak;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/** SUH-17: what the team comparison works out. Our team is «Rot», the opponent «Blau». */
class ComparisonRulesTest {

    private static final Instant NOW = Instant.parse("2026-11-16T05:00:00Z");
    private static final UUID MATCH_DAY = UUID.fromString("40000000-0000-4000-8000-000000000004");

    private static SuMatch match(int id, String day, String home, String away, String result) {
        return new SuMatch(id, Instant.parse(day + "T13:00:00Z"), home, away, "Halle", "Ort", null, null, null, result);
    }

    /** Five played matches of «Rot», the earliest first, and two still to play. */
    private static final List<SuMatch> RED = List.of(
            match(1, "2026-09-05", "Rot", "Gelb", "2:5"),
            match(2, "2026-09-19", "Grün", "Rot", "3:3"),
            match(3, "2026-10-03", "Rot", "Blau", "6:1"),
            match(4, "2026-10-17", "Gelb", "Rot", "1:4"),
            match(5, "2026-11-07", "Rot", "Grün", "5:4"),
            match(6, "2026-11-22", "Blau", "Rot", null),
            match(7, "2026-12-05", "Rot", "Weiss", null));

    private static SuMatchReport report(int id, String result, List<String> periods, List<Goal> goals,
                                        Penalty... penalties) {
        return new SuMatchReport(id, result, periods, goals, List.of(penalties));
    }

    /** Reports of the matches 3, 4 and 5; match 1 has a report without goals, match 2 has none. */
    private static final Map<Integer, SuMatchReport> REPORTS = Map.of(
            1, report(1, "2:5", List.of(), List.of(), new Penalty("Rot", 2, 2)),
            3, report(3, "6:1", List.of("4:0", "2:1", "0:0"), List.of(
                    new Goal(2, "A. Eins", "B. Zwei", 1, 0, true),
                    new Goal(5, "A. Eins", null, 2, 0, true),
                    new Goal(11, "B. Zwei", "A. Eins", 3, 0, true),
                    new Goal(19, null, null, 4, 0, true),
                    new Goal(25, "X. Blau", null, 4, 1, false),
                    new Goal(30, "C. Drei", "A. Eins", 5, 1, true),
                    new Goal(38, "A. Eins", null, 6, 1, true)), new Penalty("Blau", 1, 2)),
            4, report(4, "1:4", List.of("1:1", "0:3", "0:0"), List.of(
                    new Goal(3, "Y. Gelb", null, 1, 0, true),
                    new Goal(9, "B. Zwei", null, 1, 1, false),
                    new Goal(22, "B. Zwei", "C. Drei", 1, 2, false),
                    new Goal(27, "A. Eins", null, 1, 3, false),
                    new Goal(36, "C. Drei", null, 1, 4, false))),
            5, report(5, "5:4", List.of("1:3", "2:1", "2:0"), List.of(
                    new Goal(1, "Z. Grün", null, 0, 1, false),
                    new Goal(4, "B. Zwei", null, 1, 1, true),
                    new Goal(8, "Z. Grün", null, 1, 2, false),
                    new Goal(15, "Z. Grün", null, 1, 3, false),
                    new Goal(24, "B. Zwei", "C. Drei", 2, 3, true),
                    new Goal(29, "Z. Grün", null, 2, 4, false),
                    new Goal(33, "D. Vier", null, 3, 4, true),
                    new Goal(48, "B. Zwei", null, 4, 4, true),
                    new Goal(59, "D. Vier", "B. Zwei", 5, 4, true)),
                    new Penalty("Rot", 1, 2), new Penalty("Rot", 1, 10), new Penalty("Grün", 3, 2)));

    private static SuLineup lineup(int id, String team, Object... numbersAndNames) {
        List<SuLineup.Player> players = new java.util.ArrayList<>();
        for (int i = 0; i < numbersAndNames.length; i += 2) {
            players.add(new SuLineup.Player((Integer) numbersAndNames[i], (String) numbersAndNames[i + 1], null));
        }
        return new SuLineup(id, team, players);
    }

    /**
     * The line-ups of «Rot» in the matches 3, 4 and 5: «Bea Zwei» changes from the 8 to the 18 after match 3, the
     * sisters «Dora» and «Dina Vier» share «D. Vier», «Cleo Drei» has no number.
     */
    private static final Map<Integer, SuLineup> LINEUPS = Map.of(
            3, lineup(3, "Rot", 7, "Anna Eins", 8, "Bea Zwei", null, "Cleo Drei"),
            4, lineup(4, "Rot", 7, "Anna Eins", 18, "Bea Zwei", null, "Cleo Drei"),
            5, lineup(5, "Rot", 18, "Bea Zwei", null, "Cleo Drei", 4, "Dora Vier", 5, "Dina Vier"));

    private static Side red() {
        return ComparisonRules.side(100, "Rot", new SuStanding(2, 100, "Rot", 5, 3, 1, 1, 20, 14, 7), RED, REPORTS,
                LINEUPS, List.of(new SuSeasonRecord("2026/27", "3. Liga", "2.", null, "Keine Teilnahme")),
                Map.of(6, MATCH_DAY), NOW);
    }

    // ------------------------------------------------------------------ Balance, form, streak

    @Test
    void suh17BalanceOverAllAndHomeAndAway() {
        Side side = red();

        assertEquals(new Balance(5, 3, 1, 1, 20, 14), side.total());
        assertEquals(new Balance(3, 2, 0, 1, 13, 10), side.home());
        assertEquals(new Balance(2, 1, 1, 0, 7, 4), side.away());
        assertEquals(2, side.standing().rank());
        assertEquals(7, side.standing().points());
    }

    @Test
    void suh17FormIsTheLastFiveLatestFirstFromTheViewOfTheTeam() {
        Side side = red();

        assertEquals(List.of(5, 4, 3, 2, 1), side.form().stream().map(m -> m.suMatchId()).toList());
        assertEquals(List.of(Outcome.WIN, Outcome.WIN, Outcome.WIN, Outcome.DRAW, Outcome.LOSS),
                side.form().stream().map(m -> m.outcome()).toList());
        // Away at «Gelb»: 1:4 for the home team is 4:1 for us
        assertEquals("Gelb", side.form().get(1).opponent());
        assertEquals(false, side.form().get(1).home());
        assertEquals(4, side.form().get(1).goalsFor());
        assertEquals(1, side.form().get(1).goalsAgainst());
        assertEquals(new Streak(Outcome.WIN, 3), side.streak());
        assertEquals(5, side.results().size());
    }

    @Test
    void suh17HighestWinAndLossByMargin() {
        Side side = red();

        assertEquals(3, side.highestWin().suMatchId());
        assertEquals(1, side.highestLoss().suMatchId());
        assertNull(ComparisonRules.side(1, "Niemand", null, RED, Map.of(), Map.of(), List.of(), Map.of(), NOW)
                .highestWin());
    }

    @Test
    void suh17UpcomingMatchesWithTheMatchDayInTheApp() {
        Side side = red();

        assertEquals(List.of(6, 7), side.upcoming().stream().map(m -> m.suMatchId()).toList());
        assertEquals("Blau", side.upcoming().get(0).opponent());
        assertEquals(false, side.upcoming().get(0).home());
        assertEquals(MATCH_DAY, side.upcoming().get(0).eventId());
        assertNull(side.upcoming().get(1).eventId());
    }

    @Test
    void suh17OnlyTheLatestFiveSeasons() {
        List<SuSeasonRecord> seasons = java.util.stream.IntStream.range(0, 8)
                .mapToObj(i -> new SuSeasonRecord((2026 - i) + "/" + (27 - i), "3. Liga", "1.", null, null)).toList();

        Side side = ComparisonRules.side(1, "Rot", null, RED, Map.of(), Map.of(), seasons, Map.of(), NOW);

        assertEquals(List.of("2026/27", "2025/26", "2024/25", "2023/24", "2022/23"),
                side.history().stream().map(h -> h.season()).toList());
    }

    @Test
    void suh17TeamWithoutMatchesHasNothing() {
        Side side = ComparisonRules.side(1, "Niemand", null, List.of(), Map.of(), Map.of(), List.of(), Map.of(),
                NOW);

        assertEquals(new Balance(0, 0, 0, 0, 0, 0), side.total());
        assertNull(side.streak());
        assertNull(side.standing());
        assertEquals(new Reports(0, 0), side.reports());
        assertEquals(List.of(), side.scorers());
        assertEquals(List.of(), side.periods());
    }

    // ------------------------------------------------------------------ From the reports

    @Test
    void suh17ScorersByPointsThenGoalsOnlyOfTheOwnTeam() {
        Side side = red();

        // Three of five played matches have goals in the report
        assertEquals(new Reports(5, 3), side.reports());
        // B. Zwei: 6 goals, 2 assists in 3 matches; A. Eins: 4 goals, 2 assists in 2 matches
        assertEquals(List.of("B. Zwei", "A. Eins", "C. Drei", "D. Vier"),
                side.scorers().stream().map(Scorer::name).toList());
        assertEquals(List.of(6, 4, 2, 2), side.scorers().stream().map(Scorer::goals).toList());
        assertEquals(List.of(2, 2, 2, 0), side.scorers().stream().map(Scorer::assists).toList());
        assertEquals(List.of(8, 6, 4, 2), side.scorers().stream().map(Scorer::points).toList());
        assertEquals(List.of(3, 2, 3, 1), side.scorers().stream().map(Scorer::matches).toList());
        assertEquals(List.of(6, 4, 2, 2), side.scorers().stream().map(Scorer::recentGoals).toList());
    }

    // ------------------------------------------------------------------ Jersey numbers from the line-ups

    @Test
    void suh17ScorersGetFullNameAndTheNumberOfTheirLatestMatch() {
        List<Scorer> scorers = red().scorers();

        // Changed after match 3: the 18 counts, the 8 is the number before
        assertEquals("Bea Zwei", scorers.get(0).fullName());
        assertEquals(18, scorers.get(0).number());
        assertEquals(List.of(8), scorers.get(0).earlierNumbers());
        // Always the 7; not in the line-up of the last match
        assertEquals("Anna Eins", scorers.get(1).fullName());
        assertEquals(7, scorers.get(1).number());
        assertEquals(List.of(), scorers.get(1).earlierNumbers());
        // In the line-ups without a number
        assertEquals("Cleo Drei", scorers.get(2).fullName());
        assertNull(scorers.get(2).number());
    }

    @Test
    void suh17TwoPlayersThatFitTheNameOfTheReportGetNoNumber() {
        // «D. Vier» is Dora or Dina: better no number than a wrong one
        Scorer four = red().scorers().get(3);

        assertEquals("D. Vier", four.name());
        assertNull(four.fullName());
        assertNull(four.number());
        assertEquals(List.of(), four.earlierNumbers());
    }

    @Test
    void suh17JerseyOfANameWithSeveralFirstNamesAndWords() {
        List<SuLineup> lineups = List.of(
                lineup(1, "Rot", 19, "Mara Sienna Müller", 9, "Michelle Dal Din", 3, "Bea Pfiffner-Scherrer"),
                lineup(2, "Rot", 19, "Mara Sienna Müller", 10, "Michelle Dal Din", 3, "Bea Pfiffner-Scherrer"),
                lineup(3, "Rot", 19, "Mara Sienna Müller", 9, "Michelle Dal Din", 3, "Bea Pfiffner-Scherrer"));

        assertEquals(new ReportRules.Jersey("Mara Sienna Müller", 19, List.of()),
                ReportRules.jersey("M. Müller", lineups));
        // Back to the 9 after one match with the 10
        assertEquals(new ReportRules.Jersey("Michelle Dal Din", 9, List.of(10)),
                ReportRules.jersey("M. Dal Din", lineups));
        assertEquals(3, ReportRules.jersey("B. Pfiffner-Scherrer", lineups).number());
        // Not in a line-up, and no name of a report
        assertEquals(ReportRules.Jersey.UNKNOWN, ReportRules.jersey("X. Niemand", lineups));
        assertEquals(ReportRules.Jersey.UNKNOWN, ReportRules.jersey("Eigentor", lineups));
    }

    @Test
    void suh17LineUpOfAnotherTeamIsNotUsed() {
        // The line-up kept for match 3 names the other team: no numbers from it
        Map<Integer, SuLineup> wrong = Map.of(3, lineup(3, "Blau", 99, "Anna Eins"));

        Side side = ComparisonRules.side(100, "Rot", null, RED, REPORTS, wrong, List.of(), Map.of(), NOW);

        assertNull(side.scorers().stream().filter(s -> s.name().equals("A. Eins")).findFirst().orElseThrow().number());
    }

    @Test
    void suh17RecentGoalsCountOnlyTheLastThreeMatchesWithAReport() {
        List<SuMatch> four = List.of(match(3, "2026-10-03", "Rot", "Blau", "6:1"),
                match(4, "2026-10-17", "Gelb", "Rot", "1:4"), match(5, "2026-11-07", "Rot", "Grün", "5:4"),
                match(8, "2026-11-14", "Rot", "Gelb", "1:0"));
        Map<Integer, SuMatchReport> reports = new java.util.HashMap<>(REPORTS);
        reports.put(8, report(8, "1:0", List.of("1:0"), List.of(new Goal(7, "A. Eins", null, 1, 0, true))));

        Scorer one = ReportRules.scorers(four, reports, "rot", List.of()).stream()
                .filter(s -> s.name().equals("A. Eins")).findFirst().orElseThrow();

        // 3 goals in match 3 are older than the last three matches
        assertEquals(5, one.goals());
        assertEquals(2, one.recentGoals());
    }

    @Test
    void suh17PeriodsWithoutTheEmptyOnesAtTheEnd() {
        // Match 3 and 4 are filled up with «0:0», match 5 has goals in the third period
        assertEquals(List.of(new Period(1, 6, 4), new Period(2, 7, 2), new Period(3, 2, 0)), red().periods());

        List<SuMatch> two = List.of(match(3, "2026-10-03", "Rot", "Blau", "6:1"),
                match(4, "2026-10-17", "Gelb", "Rot", "1:4"));
        assertEquals(List.of(new Period(1, 5, 1), new Period(2, 5, 1)), ReportRules.periods(two, REPORTS, "rot"));
    }

    @Test
    void suh17FirstGoalAndWhatBecameOfIt() {
        // Match 3: scored first, won. Match 4 and 5: conceded first, won both
        assertEquals(new FirstGoal(3, 1, 1, 2, 2), red().firstGoal());
    }

    @Test
    void suh17PenaltiesAlsoFromReportsWithoutGoals() {
        // Reports of the matches 1, 3, 4, 5; against us 2×2, 1×2, 1×10; against the opponents 1×2, 3×2
        assertEquals(new Penalties(4, 4, 16, 4, 8), red().penalties());
    }

    // ------------------------------------------------------------------ The two teams

    @Test
    void suh17HeadToHeadMergesThisSeasonAndTheSeasonsBeforeFromOurView() {
        List<SuEncounter> encounters = List.of(
                new SuEncounter(3, Instant.parse("2026-10-03T13:00:00Z"), "Rot", "Blau", "6:1"),
                new SuEncounter(90, Instant.parse("2026-02-01T10:00:00Z"), "Blau", "Rot", "4:4"),
                // The own team had another name then: it is the one that is not the opponent
                new SuEncounter(80, Instant.parse("2025-03-01T10:00:00Z"), "Rot-Weiss", "Blau", "2:7"),
                // No result, and a match of other teams: left out
                new SuEncounter(70, Instant.parse("2025-01-01T10:00:00Z"), "Blau", "Rot", null),
                new SuEncounter(60, Instant.parse("2024-01-01T10:00:00Z"), "Gelb", "Grün", "1:0"));

        HeadToHead headToHead = ComparisonRules.headToHead(encounters, RED, "Rot", "Blau");

        assertEquals(List.of(3, 90, 80), headToHead.matches().stream().map(m -> m.suMatchId()).toList());
        assertEquals(new Balance(3, 1, 1, 1, 12, 12), headToHead.total());
        assertEquals(Outcome.LOSS, headToHead.matches().get(2).outcome());
        assertEquals(true, headToHead.matches().get(2).home());
    }

    @Test
    void suh17HeadToHeadWithoutEncountersStillHasThisSeason() {
        HeadToHead headToHead = ComparisonRules.headToHead(List.of(), RED, "Rot", "Blau");

        assertEquals(List.of(3), headToHead.matches().stream().map(m -> m.suMatchId()).toList());
    }

    @Test
    void suh17CommonOpponentsInTheOrderOfTheTable() {
        List<SuMatch> blue = List.of(
                match(11, "2026-09-06", "Blau", "Grün", "2:2"),
                match(12, "2026-09-20", "Gelb", "Blau", "7:0"),
                match(3, "2026-10-03", "Rot", "Blau", "6:1"),
                match(13, "2026-10-18", "Blau", "Schwarz", "9:0"));
        Side own = red();
        Side opponent = ComparisonRules.side(200, "Blau", null, blue, Map.of(), Map.of(), List.of(), Map.of(), NOW);

        List<CommonOpponent> common = ComparisonRules.commonOpponents(own.results(), opponent.results(), "Rot", "Blau",
                Map.of("gelb", 1, "grün", 4));

        // Not each other, not «Schwarz» (only «Blau» played it)
        assertEquals(List.of("Gelb", "Grün"), common.stream().map(CommonOpponent::team).toList());
        assertEquals(1, common.get(0).rank());
        // We played «Gelb» twice, the latest first
        assertEquals(List.of(4, 1), common.get(0).own().stream().map(m -> m.suMatchId()).toList());
        assertEquals(Outcome.LOSS, common.get(0).opponent().get(0).outcome());
        assertEquals(0, common.get(0).opponent().get(0).goalsFor());
    }
}
