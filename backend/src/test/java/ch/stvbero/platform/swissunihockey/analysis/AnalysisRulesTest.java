package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.swissunihockey.SuEncounter;
import ch.stvbero.platform.swissunihockey.SuLineup;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SuMatchReport.Goal;
import ch.stvbero.platform.swissunihockey.SuMatchReport.Penalty;
import ch.stvbero.platform.swissunihockey.SuSeasonRecord;
import ch.stvbero.platform.swissunihockey.SuStanding;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.swissunihockey.analysis.TimeSpan.Span;
import ch.stvbero.platform.swissunihockey.analysis.AnalysisRules.TeamMatch;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.RangeKind;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Balance;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.CommonOpponent;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.FirstGoal;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.HeadToHead;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Outcome;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Penalties;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Period;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Reports;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Scorer;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Side;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Streak;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** SUH-17: what the team analysis works out. Our team is «Rot», the analysed team «Blau». */
class AnalysisRulesTest {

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

    private static final Span THIS_SEASON = new Span(RangeKind.SEASON, 1);

    /** A team over the season 2026/27, from one match list. */
    private static Side side(int suTeamId, String name, SuStanding standing, List<SuMatch> matches,
                             Map<Integer, SuMatchReport> reports, Map<Integer, SuLineup> lineups,
                             List<SuSeasonRecord> history, Map<Integer, UUID> events) {
        List<TeamMatch> all = AnalysisRules.teamMatches(matches, name);
        return AnalysisRules.side(suTeamId, name, "3. Liga", "Gruppe 1", standing,
                TimeSpan.inSpan(all, THIS_SEASON, 2026), all, reports, lineups, history, events, NOW);
    }

    private static Side red() {
        return side(100, "Rot", new SuStanding(2, 100, "Rot", 5, 3, 1, 1, 20, 14, 7), RED, REPORTS,
                LINEUPS, List.of(new SuSeasonRecord("2026/27", "3. Liga", "2.", null, "Keine Teilnahme")),
                Map.of(6, MATCH_DAY));
    }

    // ------------------------------------------------------------------ Time span

    @Test
    void suh17WithoutAChoiceTheLastTenMatches() {
        assertEquals(new Span(RangeKind.MATCHES, 10), TimeSpan.span(null, null));
        assertEquals(new Span(RangeKind.MATCHES, 25), TimeSpan.span(RangeKind.MATCHES, 25));
        assertEquals(new Span(RangeKind.SEASONS, 2), TimeSpan.span(RangeKind.SEASONS, null));
        assertEquals(new Span(RangeKind.SEASONS, 5), TimeSpan.span(RangeKind.SEASONS, 5));
        // «Only this season» has no count
        assertEquals(new Span(RangeKind.SEASON, 1), TimeSpan.span(RangeKind.SEASON, 7));
    }

    @Test
    void suh17CountOutOfRangeIsRefused() {
        assertEquals(400, assertThrows(DomainError.class, () -> TimeSpan.span(RangeKind.MATCHES, 0)).status());
        assertEquals(400, assertThrows(DomainError.class, () -> TimeSpan.span(RangeKind.MATCHES, 51)).status());
        assertEquals(400, assertThrows(DomainError.class, () -> TimeSpan.span(RangeKind.SEASONS, 6)).status());
        assertEquals(400, assertThrows(DomainError.class, () -> TimeSpan.span(null, -1)).status());
    }

    @Test
    void suh17ASeasonBeginsOnTheFirstOfSeptember() {
        // Europe/Zurich: 31 August 23:30 is still the season before
        assertEquals(2025, TimeSpan.seasonOf(Instant.parse("2026-08-31T21:30:00Z")));
        assertEquals(2026, TimeSpan.seasonOf(Instant.parse("2026-08-31T22:30:00Z")));
        assertEquals(2026, TimeSpan.seasonOf(Instant.parse("2026-12-31T12:00:00Z")));
        assertEquals(2026, TimeSpan.seasonOf(Instant.parse("2027-03-14T12:00:00Z")));
        // A cup match in summer, before the championship starts
        assertEquals(2025, TimeSpan.seasonOf(Instant.parse("2026-08-22T16:00:00Z")));
        assertEquals("2026/27", TimeSpan.seasonName(2026));
        assertEquals("1999/00", TimeSpan.seasonName(1999));
    }

    /** «Rot» over three seasons: a cup match in August 2026, two matches of 2025/26, one of 2024/25. */
    private static List<TeamMatch> redOverTheSeasons() {
        List<TeamMatch> all = new java.util.ArrayList<>(AnalysisRules.teamMatches(RED, "Rot"));
        all.addAll(AnalysisRules.teamMatches(List.of(
                match(20, "2026-08-22", "Rot", "Cupteam", "9:0"),
                match(21, "2026-03-07", "Blau", "Rot", "2:2"),
                match(22, "2025-10-11", "Rot", "Gelb", "0:1"),
                match(23, "2025-01-18", "Rot", "Blau", "3:3")), "Rot"));
        return all;
    }

    private static List<Integer> ids(List<TeamMatch> matches) {
        return matches.stream().map(m -> m.match().suMatchId()).toList();
    }

    @Test
    void suh17TheLastMatchesReachOverTheSeasons() {
        List<TeamMatch> all = redOverTheSeasons();

        // Only played matches, the latest first
        assertEquals(List.of(5, 4, 3), ids(TimeSpan.inSpan(all, new Span(RangeKind.MATCHES, 3), 2026)));
        assertEquals(List.of(5, 4, 3, 2, 1, 20, 21),
                ids(TimeSpan.inSpan(all, new Span(RangeKind.MATCHES, 7), 2026)));
        assertEquals(9, TimeSpan.inSpan(all, new Span(RangeKind.MATCHES, 50), 2026).size());
    }

    @Test
    void suh17OnlyThisSeasonLeavesOutTheCupMatchOfTheSummer() {
        assertEquals(List.of(5, 4, 3, 2, 1), ids(TimeSpan.inSpan(redOverTheSeasons(), THIS_SEASON, 2026)));
    }

    @Test
    void suh17TheLastSeasonsCountTheSummerForTheSeasonBefore() {
        List<TeamMatch> all = redOverTheSeasons();

        assertEquals(List.of(5, 4, 3, 2, 1),
                ids(TimeSpan.inSpan(all, new Span(RangeKind.SEASONS, 1), 2026)));
        // 2025/26 with the cup match of August 2026
        assertEquals(List.of(5, 4, 3, 2, 1, 20, 21, 22),
                ids(TimeSpan.inSpan(all, new Span(RangeKind.SEASONS, 2), 2026)));
        assertEquals(List.of(5, 4, 3, 2, 1, 20, 21, 22, 23),
                ids(TimeSpan.inSpan(all, new Span(RangeKind.SEASONS, 3), 2026)));
    }

    @Test
    void suh17AMatchOfTwoListsCountsOnce() {
        List<TeamMatch> twice = new java.util.ArrayList<>(AnalysisRules.teamMatches(RED, "Rot"));
        twice.addAll(AnalysisRules.teamMatches(RED, "Rot"));

        assertEquals(List.of(5, 4, 3, 2, 1), ids(TimeSpan.inSpan(twice, new Span(RangeKind.MATCHES, 10), 2026)));
    }

    @Test
    void suh17EarlierSeasonsAreAskedOnlyAsFarAsNeeded() {
        Span ten = new Span(RangeKind.MATCHES, 10);
        assertTrue(TimeSpan.earlierNeeded(ten, 6, 1));
        assertFalse(TimeSpan.earlierNeeded(ten, 10, 1));
        // A team with few matches: not further back than five seasons before the current one
        assertTrue(TimeSpan.earlierNeeded(ten, 6, TimeSpan.MAX_BACK));
        assertFalse(TimeSpan.earlierNeeded(ten, 6, TimeSpan.MAX_BACK + 1));
        Span three = new Span(RangeKind.SEASONS, 3);
        assertTrue(TimeSpan.earlierNeeded(three, 100, 2));
        assertFalse(TimeSpan.earlierNeeded(three, 0, 3));
        assertFalse(TimeSpan.earlierNeeded(THIS_SEASON, 0, 1));
    }

    @Test
    void suh17TheTeamOfAMatchListIsTheNameInEveryMatch() {
        // An earlier season under another name: the name of the table does not fit, the name in every match does
        List<TeamMatch> earlier = AnalysisRules.teamMatches(List.of(
                match(30, "2025-10-04", "Rot-Weiss", "Gelb", "3:1"),
                match(31, "2025-10-18", "Blau", "Rot-Weiss", "2:0")), "Rot");

        assertEquals(List.of(true, false), earlier.stream().map(TeamMatch::home).toList());
        assertEquals(List.of("Gelb", "Blau"), earlier.stream().map(TeamMatch::opponent).toList());
        assertEquals("Rot-Weiss", earlier.get(1).name());
        // One match only: the known name decides
        assertEquals(false, AnalysisRules.teamMatches(List.of(match(32, "2025-10-04", "Gelb", "Rot", "3:1")), "Rot")
                .get(0).home());
        assertEquals(List.of(), AnalysisRules.teamMatches(List.of(), "Rot"));
        assertEquals(java.util.Set.of("rot", "rot-weiss"), AnalysisRules.names("Rot", earlier));
    }

    // ------------------------------------------------------------------ Balance, form, streak

    @Test
    void suh17BalanceOverAllMatches() {
        Side side = red();

        assertEquals(new Balance(5, 3, 1, 1, 20, 14), side.total());
        // One match a day: no first and no second match of a day
        assertEquals(new Balance(0, 0, 0, 0, 0, 0), side.firstOfDay());
        assertEquals(new Balance(0, 0, 0, 0, 0, 0), side.secondOfDay());
        assertEquals(2, side.standing().rank());
        assertEquals(7, side.standing().points());
    }

    private static SuMatch at(int id, String time, String home, String away, String result) {
        return new SuMatch(id, Instant.parse(time), home, away, "Halle", "Ort", null, null, null, result);
    }

    @Test
    void suh17FirstAndSecondMatchOfADayWithSeveral() {
        List<SuMatch> matches = List.of(
                // A day with two: won the first, lost the second
                at(1, "2026-09-13T12:30:00Z", "Gelb", "Rot", "2:3"),
                at(2, "2026-09-13T15:15:00Z", "Rot", "Blau", "6:7"),
                // A cup match on a day of its own: neither
                at(3, "2026-09-20T18:00:00Z", "Rot", "Weiss", "9:1"),
                // Another day with two: a draw first, then a win
                at(4, "2026-10-11T13:25:00Z", "Rot", "Grün", "4:4"),
                at(5, "2026-10-11T15:15:00Z", "Rot", "Gelb", "8:5"),
                // The first is played, the second not yet: the first still is the first of two
                at(6, "2026-11-15T08:00:00Z", "Blau", "Rot", "1:2"),
                at(7, "2026-11-15T10:00:00Z", "Rot", "Grün", null));
        List<TeamMatch> all = AnalysisRules.teamMatches(matches, "Rot");
        List<TeamMatch> played = all.stream().filter(m -> m.match().result() != null).toList();

        assertEquals(new Balance(3, 2, 1, 0, 9, 7), AnalysisRules.ofDay(played, all, 0));
        assertEquals(new Balance(2, 1, 0, 1, 14, 12), AnalysisRules.ofDay(played, all, 1));

        // A time span that holds only the second match of a day knows it is the second
        List<TeamMatch> onlySecond = played.stream().filter(m -> m.match().suMatchId() == 5).toList();
        assertEquals(new Balance(0, 0, 0, 0, 0, 0), AnalysisRules.ofDay(onlySecond, all, 0));
        assertEquals(new Balance(1, 1, 0, 0, 8, 5), AnalysisRules.ofDay(onlySecond, all, 1));
    }

    @Test
    void e201ACupIsKnownByTheNameOfTheCompetition() {
        assertEquals(true, AnalysisRules.cup("Mobiliar Ligacup Männer 1/64-Final 2026/27"));
        assertEquals(true, AnalysisRules.cup("Mobiliar Unihockey Cup Frauen 1/8-Final 2026/27"));
        assertEquals(false, AnalysisRules.cup("Herren KF 3. Liga Gruppe 6 Runde 1 2026/27"));
        assertEquals(false, AnalysisRules.cup(""));
        assertEquals(false, AnalysisRules.cup(null));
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
        assertNull(side(1, "Niemand", null, List.of(), Map.of(), Map.of(), List.of(), Map.of()).highestWin());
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

        Side side = side(1, "Rot", null, RED, Map.of(), Map.of(), seasons, Map.of());

        assertEquals(List.of("2026/27", "2025/26", "2024/25", "2023/24", "2022/23"),
                side.history().stream().map(h -> h.season()).toList());
    }

    @Test
    void suh17TeamWithoutMatchesHasNothing() {
        Side side = side(1, "Niemand", null, List.of(), Map.of(), Map.of(), List.of(), Map.of());

        assertEquals(new Balance(0, 0, 0, 0, 0, 0), side.total());
        assertNull(side.streak());
        assertNull(side.standing());
        assertEquals(new Reports(0, 0), side.reports());
        assertEquals(List.of(), side.scorers());
        assertEquals(List.of(), side.periods());
        assertEquals("3. Liga", side.league());
        assertEquals("Gruppe 1", side.group());
    }

    @Test
    void suh17FiguresCountOnlyTheMatchesOfTheTimeSpan() {
        List<TeamMatch> all = AnalysisRules.teamMatches(RED, "Rot");
        Side side = AnalysisRules.side(100, "Rot", null, null, null,
                TimeSpan.inSpan(all, new Span(RangeKind.MATCHES, 2), 2026), all, REPORTS, LINEUPS, List.of(),
                Map.of(), NOW);

        // Match 5 and 4 only
        assertEquals(new Balance(2, 2, 0, 0, 9, 5), side.total());
        assertEquals(new Reports(2, 2), side.reports());
        assertEquals(new FirstGoal(2, 0, 0, 2, 2, 2, 2), side.firstGoal());
        assertEquals(new Penalties(2, 2, 12, 3, 6), side.penalties());
        assertEquals(4, side.highestWin().suMatchId());
        assertNull(side.highestLoss());
        // The next matches do not depend on the time span
        assertEquals(List.of(6, 7), side.upcoming().stream().map(m -> m.suMatchId()).toList());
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
        // In the line-ups of 3, 4 and 5; A. Eins is missing in 5; «D. Vier» fits two players: unknown
        assertEquals(java.util.Arrays.asList(3, 2, 3, null), side.scorers().stream().map(Scorer::played).toList());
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

        assertEquals(new ReportRules.Jersey("Mara Sienna Müller", 19, List.of(), java.util.Set.of(1, 2, 3)),
                ReportRules.jersey("M. Müller", lineups));
        // Back to the 9 after one match with the 10
        assertEquals(new ReportRules.Jersey("Michelle Dal Din", 9, List.of(10), java.util.Set.of(1, 2, 3)),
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

        Side side = side(100, "Rot", null, RED, REPORTS, wrong, List.of(), Map.of());

        assertNull(side.scorers().stream().filter(s -> s.name().equals("A. Eins")).findFirst().orElseThrow().number());
    }

    @Test
    void e201SheAlsoPlayedWhereSheHasAPointAndNoLineUpNamesHer() {
        List<SuMatch> four = List.of(match(3, "2026-10-03", "Rot", "Blau", "6:1"),
                match(4, "2026-10-17", "Gelb", "Rot", "1:4"), match(5, "2026-11-07", "Rot", "Grün", "5:4"),
                match(8, "2026-11-14", "Rot", "Gelb", "1:0"));
        Map<Integer, SuMatchReport> reports = new java.util.HashMap<>(REPORTS);
        reports.put(8, report(8, "1:0", List.of("1:0"), List.of(new Goal(7, "A. Eins", null, 1, 0, true))));

        // The line-ups of the matches 3 and 4 name her; match 8 has none, but she scored in it
        List<Scorer> scorers = ReportRules.scorers(AnalysisRules.teamMatches(four, "Rot"), reports,
                List.of(LINEUPS.get(3), LINEUPS.get(4)));
        Scorer one = scorers.stream().filter(s -> s.name().equals("A. Eins")).findFirst().orElseThrow();

        assertEquals(5, one.goals());
        assertEquals(3, one.played());
        // No line-up at all: nobody is known, so no count
        assertEquals(null, ReportRules.scorers(AnalysisRules.teamMatches(four, "Rot"), reports, List.of()).get(0)
                .played());
    }

    @Test
    void suh17PeriodsWithTheMatchesThatHadThem() {
        // Match 3 and 4 are filled up with «0:0», match 5 has goals in the third period: only it had a third one
        assertEquals(List.of(new Period(1, 6, 4, 3), new Period(2, 7, 2, 3), new Period(3, 2, 0, 1)),
                red().periods());

        List<SuMatch> two = List.of(match(3, "2026-10-03", "Rot", "Blau", "6:1"),
                match(4, "2026-10-17", "Gelb", "Rot", "1:4"));
        assertEquals(List.of(new Period(1, 5, 1, 2), new Period(2, 5, 1, 2)),
                ReportRules.periods(AnalysisRules.teamMatches(two, "Rot"), REPORTS));
        // A goal of the stoppage time of a match of two periods («41.») is booked into the third field: it belongs
        // to the second period (seen live: «4:6 (1:4, 3:1, 0:1)»)
        List<SuMatch> late = List.of(match(10, "2026-11-22", "Blau", "Rot", "1:2"));
        assertEquals(List.of(new Period(1, 1, 1, 1), new Period(2, 1, 0, 1)),
                ReportRules.periods(AnalysisRules.teamMatches(late, "Rot"), Map.of(10,
                        report(10, "1:2", List.of("1:1", "0:0", "0:1"), List.of(
                                new Goal(4, "X. Blau", null, 1, 0, true),
                                new Goal(12, "A. Eins", null, 1, 1, false),
                                new Goal(41, "A. Eins", null, 1, 2, false))))));
        // A goal well into a third period makes it one
        assertEquals(3, ReportRules.periods(AnalysisRules.teamMatches(late, "Rot"), Map.of(10,
                report(10, "1:2", List.of("1:1", "0:0", "0:1"), List.of(
                        new Goal(4, "X. Blau", null, 1, 0, true),
                        new Goal(12, "A. Eins", null, 1, 1, false),
                        new Goal(52, "A. Eins", null, 1, 2, false))))).size());
        // A second period without a goal is still a period that was played
        List<SuMatch> one = List.of(match(9, "2026-11-21", "Rot", "Blau", "2:0"));
        assertEquals(List.of(new Period(1, 2, 0, 1), new Period(2, 0, 0, 1)),
                ReportRules.periods(AnalysisRules.teamMatches(one, "Rot"), Map.of(9,
                        report(9, "2:0", List.of("2:0", "0:0", "0:0"), List.of(new Goal(3, "A. Eins", null, 1, 0, true))))));
    }

    @Test
    void suh17FirstGoalAndWhatBecameOfIt() {
        // Match 3: scored first, won, never behind. Match 4 and 5: conceded first, behind, won both
        assertEquals(new FirstGoal(3, 1, 1, 2, 2, 2, 2), red().firstGoal());
    }

    @Test
    void suh17BehindAtAnyTimeIsNotOnlyAfterTheFirstGoal() {
        // Match 8: 1:0, then 1:2, won 4:2 (scored first and came back). Match 9: away, 0:1, then 2:1, lost 2:3
        List<SuMatch> two = List.of(match(8, "2026-11-14", "Rot", "Gelb", "4:2"),
                match(9, "2026-11-21", "Blau", "Rot", "3:2"));
        Map<Integer, SuMatchReport> reports = Map.of(
                8, report(8, "4:2", List.of("4:2"), List.of(
                        new Goal(3, "A. Eins", null, 1, 0, true),
                        new Goal(9, "Y. Gelb", null, 1, 1, false),
                        new Goal(14, "Y. Gelb", null, 1, 2, false),
                        new Goal(30, "B. Zwei", null, 2, 2, true),
                        new Goal(41, "B. Zwei", null, 3, 2, true),
                        new Goal(55, "A. Eins", null, 4, 2, true))),
                9, report(9, "3:2", List.of("3:2"), List.of(
                        new Goal(5, "X. Blau", null, 1, 0, true),
                        new Goal(20, "A. Eins", null, 1, 1, false),
                        new Goal(31, "A. Eins", null, 1, 2, false),
                        new Goal(44, "X. Blau", null, 2, 2, true),
                        new Goal(58, "X. Blau", null, 3, 2, true))));

        FirstGoal first = ReportRules.firstGoal(AnalysisRules.teamMatches(two, "Rot"), reports);

        assertEquals(new FirstGoal(2, 1, 1, 1, 0, 2, 1), first);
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

        HeadToHead headToHead = AnalysisRules.headToHead(encounters, AnalysisRules.teamMatches(RED, "Rot"),
                java.util.Set.of("blau"));

        assertEquals(List.of(3, 90, 80), headToHead.matches().stream().map(m -> m.suMatchId()).toList());
        assertEquals(new Balance(3, 1, 1, 1, 12, 12), headToHead.total());
        assertEquals(Outcome.LOSS, headToHead.matches().get(2).outcome());
        assertEquals(true, headToHead.matches().get(2).home());
    }

    @Test
    void suh17HeadToHeadWithoutEncountersStillHasThisSeason() {
        HeadToHead headToHead = AnalysisRules.headToHead(List.of(), AnalysisRules.teamMatches(RED, "Rot"),
                java.util.Set.of("blau"));

        assertEquals(List.of(3), headToHead.matches().stream().map(m -> m.suMatchId()).toList());
    }

    @Test
    void suh17HeadToHeadKnowsTheOtherTeamUnderItsEarlierName() {
        List<SuEncounter> encounters = List.of(
                new SuEncounter(85, Instant.parse("2025-03-01T10:00:00Z"), "Rot", "Blau-Gelb", "5:2"));

        HeadToHead headToHead = AnalysisRules.headToHead(encounters, AnalysisRules.teamMatches(RED, "Rot"),
                java.util.Set.of("blau", "blau-gelb"));

        assertEquals(List.of(3, 85), headToHead.matches().stream().map(m -> m.suMatchId()).toList());
        assertEquals(Outcome.WIN, headToHead.matches().get(1).outcome());
    }

    @Test
    void suh17CommonOpponentsInTheOrderOfTheTable() {
        List<SuMatch> blue = List.of(
                match(11, "2026-09-06", "Blau", "Grün", "2:2"),
                match(12, "2026-09-20", "Gelb", "Blau", "7:0"),
                match(3, "2026-10-03", "Rot", "Blau", "6:1"),
                match(13, "2026-10-18", "Blau", "Schwarz", "9:0"));
        Side own = red();
        Side team = side(200, "Blau", null, blue, Map.of(), Map.of(), List.of(), Map.of());

        List<CommonOpponent> common = AnalysisRules.commonOpponents(team.results(), own.results(),
                java.util.Set.of("rot", "blau"), Map.of("gelb", 1, "grün", 4));

        // Not each other, not «Schwarz» (only «Blau» played it)
        assertEquals(List.of("Gelb", "Grün"), common.stream().map(CommonOpponent::name).toList());
        assertEquals(1, common.get(0).rank());
        // We played «Gelb» twice, the latest first
        assertEquals(List.of(4, 1), common.get(0).own().stream().map(m -> m.suMatchId()).toList());
        assertEquals(Outcome.LOSS, common.get(0).team().get(0).outcome());
        assertEquals(0, common.get(0).team().get(0).goalsFor());
    }
}
