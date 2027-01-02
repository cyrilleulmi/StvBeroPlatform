package ch.stvbero.platform.swissunihockey.mock;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuClubTeam;
import ch.stvbero.platform.swissunihockey.SuLeague;
import ch.stvbero.platform.swissunihockey.SuLineup;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SuNotFound;
import ch.stvbero.platform.swissunihockey.SuStanding;
import ch.stvbero.platform.swissunihockey.SyncRules;
import ch.stvbero.platform.testsupport.ClubSeed;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The mocked swiss unihockey is one consistent world at every moment (E-275). */
class MockWorldTest {

    private static final int DAMEN_1 = 428361;
    private static final int JUNIOREN_A = 428055;

    private static final Instant BEFORE_THE_SEASON = at(2026, 7, 15, 12, 0);
    private static final Instant CHRISTMAS = at(2027, 1, 2, 15, 0);
    private static final Instant SPRING = at(2027, 3, 14, 13, 30);
    private static final Instant END_OF_SEASON = at(2027, 5, 20, 12, 0);
    private static final Instant NEXT_SUMMER = at(2027, 8, 1, 12, 0);

    private static Instant at(int year, int month, int day, int hour, int minute) {
        return LocalDateTime.of(year, month, day, hour, minute).atZone(BackendClock.ZONE).toInstant();
    }

    private static LocalDate day(SuMatch match) {
        return match.startTime().atZone(BackendClock.ZONE).toLocalDate();
    }

    /** All matches of a group as its teams list them, without the cup. */
    private static Map<Integer, SuMatch> championship(SuLeague league, int season, Instant now) {
        Map<Integer, SuMatch> matches = new TreeMap<>();
        for (SuStanding row : league.table()) {
            for (SuMatch match : MockWorld.matches(row.suTeamId(), season, now)) {
                if (!MockWorld.competition(match.suMatchId(), now).contains("Ligacup")) {
                    SuMatch before = matches.put(match.suMatchId(), match);
                    assertTrue(before == null || before.equals(match), "both teams list the same match");
                }
            }
        }
        return matches;
    }

    private static int[] goals(String result) {
        String[] parts = result.split(":");
        return new int[] {Integer.parseInt(parts[0]), Integer.parseInt(parts[1])};
    }

    @Test
    void theClubHasTheTeamsTheDataSetLinks() {
        Map<Integer, String> seed = ClubSeed.TEAMS.stream()
                .collect(Collectors.toMap(ClubSeed.ClubTeam::suTeamId, ClubSeed.ClubTeam::name));
        Map<Integer, String> mock = MockWorld.clubTeams().stream()
                .collect(Collectors.toMap(SuClubTeam::suTeamId, SuClubTeam::name));
        assertEquals(seed, mock);
        // Every team ID belongs to one group
        Set<Integer> ids = new HashSet<>();
        MockGroups.ALL.forEach(g -> g.teams().forEach(t -> assertTrue(ids.add(t.suTeamId()), t.name())));
    }

    @Test
    void theTableFollowsFromTheResultsAtEveryMoment() {
        for (Instant now : List.of(BEFORE_THE_SEASON, CHRISTMAS, SPRING, END_OF_SEASON)) {
            for (MockGroups.Group group : MockGroups.ALL) {
                SuLeague league = MockWorld.league(group.own().suTeamId(), 2026, now);
                Map<String, int[]> expected = new HashMap<>();
                league.table().forEach(row -> expected.put(row.team(), new int[7]));
                for (SuMatch match : championship(league, 2026, now).values()) {
                    if (match.result() != null) {
                        int[] goals = goals(match.result());
                        count(expected.get(match.homeTeam()), goals[0], goals[1]);
                        count(expected.get(match.awayTeam()), goals[1], goals[0]);
                    }
                }
                assertEquals(group.teams().size(), league.table().size());
                int rank = 1;
                double before = Double.MAX_VALUE;
                for (SuStanding row : league.table()) {
                    assertEquals(rank++, row.rank());
                    double quotient = row.matches() == 0 ? 0 : (double) row.points() / row.matches();
                    assertTrue(quotient <= before, "ranked by points per match");
                    before = quotient;
                    int[] e = expected.get(row.team());
                    assertEquals(List.of(e[0], e[1], e[2], e[3], e[4], e[5], e[6]),
                            List.of(row.matches(), row.wins(), row.draws(), row.losses(), row.goalsFor(),
                                    row.goalsAgainst(), row.points()), group.name() + ", " + row.team() + ", " + now);
                }
            }
        }
    }

    private static void count(int[] row, int own, int other) {
        row[0]++;
        row[own > other ? 1 : own == other ? 2 : 3]++;
        row[4] += own;
        row[5] += other;
        row[6] += own > other ? 2 : own == other ? 1 : 0;
    }

    @Test
    void reportsAddUpToTheResultAndNameOnlyWhoPlayed() {
        int reports = 0;
        int forfeits = 0;
        for (MockGroups.Group group : MockGroups.ALL) {
            SuLeague league = MockWorld.league(group.own().suTeamId(), 2026, END_OF_SEASON);
            for (SuMatch match : championship(league, 2026, END_OF_SEASON).values()) {
                int id = match.suMatchId();
                int[] result = goals(match.result());
                if (MockWorld.lineup(id, true, END_OF_SEASON).players().isEmpty()) {
                    // A forfeit counts in the table, has no line-up and never a report
                    assertEquals("5:0", match.result());
                    assertThrows(SuNotFound.class, () -> MockWorld.report(id, END_OF_SEASON));
                    forfeits++;
                    continue;
                }
                SuMatchReport report = MockWorld.report(id, END_OF_SEASON);
                reports++;
                assertEquals(match.result(), report.result());
                assertEquals(result[0] + result[1], report.goals().size());
                assertEquals(result[0], report.goals().stream().filter(SuMatchReport.Goal::homeScored).count());
                assertEquals(result[0], report.periods().stream().mapToInt(p -> goals(p)[0]).sum());
                assertEquals(result[1], report.periods().stream().mapToInt(p -> goals(p)[1]).sum());
                if (!report.goals().isEmpty()) {
                    SuMatchReport.Goal last = report.goals().get(report.goals().size() - 1);
                    assertEquals(match.result(), last.home() + ":" + last.away());
                }
                for (boolean home : new boolean[] {true, false}) {
                    SuLineup lineup = MockWorld.lineup(id, home, END_OF_SEASON);
                    assertEquals(home ? match.homeTeam() : match.awayTeam(), lineup.team());
                    Set<String> names = lineup.players().stream()
                            .map(p -> p.name().charAt(0) + "." + p.name().substring(p.name().indexOf(' ')))
                            .collect(Collectors.toSet());
                    assertEquals(lineup.players().size(), names.size(), "every name stands for one player");
                    assertEquals(lineup.players().size(),
                            lineup.players().stream().map(SuLineup.Player::number).distinct().count());
                    for (SuMatchReport.Goal goal : report.goals()) {
                        if (goal.homeScored() == home) {
                            assertTrue(names.contains(goal.scorer()), goal.scorer());
                            assertTrue(goal.assist() == null || names.contains(goal.assist()), goal.assist());
                        }
                    }
                }
            }
        }
        assertEquals(1, forfeits);
        assertTrue(reports > 600, "the test sees the reports: " + reports);
    }

    @Test
    void matchDaysAreTournamentsInOneHallWithoutCollisions() {
        Map<String, Integer> hallOfDay = new HashMap<>();
        for (MockGroups.Group group : MockGroups.ALL) {
            SuLeague league = MockWorld.league(group.own().suTeamId(), 2026, BEFORE_THE_SEASON);
            for (SuStanding row : league.table()) {
                List<SuMatch> matches = championship(league, 2026, BEFORE_THE_SEASON).values().stream()
                        .filter(m -> m.homeTeam().equals(row.team()) || m.awayTeam().equals(row.team())).toList();
                assertEquals(2 * (group.teams().size() - 1), matches.size());
                assertEquals(matches.size() / 2, matches.stream().filter(m -> m.homeTeam().equals(row.team())).count());
                SyncRules.groupByDayAndHall(matches).values().forEach(day -> {
                    assertEquals(2, day.size());
                    assertTrue(Duration.between(day.get(0).startTime(), day.get(1).startTime()).toMinutes() >= 110);
                });
                // Everybody meets everybody at home and away
                assertEquals(matches.size(),
                        matches.stream().map(m -> m.homeTeam() + " - " + m.awayTeam()).distinct().count());
                // The app recognises the own team from the names alone
                assertEquals(row.team().toLowerCase(), SyncRules.ownTeam(matches, null));
            }
            for (SuMatch match : championship(league, 2026, BEFORE_THE_SEASON).values()) {
                assertNotNull(match.latitude());
                assertNotNull(match.longitude());
                Integer other = hallOfDay.put(day(match) + " " + match.hall(), group.nr());
                assertTrue(other == null || other == group.nr(), match.hall() + " taken on " + day(match));
                assertFalse(day(match).isBefore(LocalDate.of(2026, 9, 1)) || day(match).isAfter(LocalDate.of(2027, 4, 30)));
            }
        }
    }

    @Test
    void onAMatchDayTheResultsAppearOneAfterTheOther() {
        // The next match day of «Damen KF 1. Liga» after Christmas
        LocalDate day = MockWorld.matches(DAMEN_1, 2026, CHRISTMAS).stream().filter(m -> m.result() == null)
                .map(MockWorldTest::day).findFirst().orElseThrow();
        int before = -1;
        List<Integer> counts = new ArrayList<>();
        for (int hour = 8; hour <= 20; hour++) {
            Instant now = at(day.getYear(), day.getMonthValue(), day.getDayOfMonth(), hour, 0);
            SuLeague league = MockWorld.league(DAMEN_1, 2026, now);
            int played = league.table().stream().mapToInt(SuStanding::matches).sum() / 2;
            long results = championship(league, 2026, now).values().stream().filter(m -> m.result() != null).count();
            assertEquals(results, played);
            assertTrue(played >= before);
            before = played;
            counts.add(played);
        }
        assertEquals(10, counts.get(12) - counts.get(0), "ten matches on the day");
        assertTrue(new HashSet<>(counts).size() >= 9, "bit by bit: " + counts);

        // A running match has neither result nor report nor line-up; fifty minutes after its start it has all three
        SuMatch match = MockWorld.matches(DAMEN_1, 2026, CHRISTMAS).stream().filter(m -> day(m).equals(day))
                .findFirst().orElseThrow();
        Instant running = match.startTime().plus(Duration.ofMinutes(49));
        assertNull(result(match.suMatchId(), running));
        assertThrows(SuNotFound.class, () -> MockWorld.report(match.suMatchId(), running));
        assertTrue(MockWorld.lineup(match.suMatchId(), true, running).players().isEmpty());
        Instant over = match.startTime().plus(Duration.ofMinutes(50));
        assertEquals(result(match.suMatchId(), over), MockWorld.report(match.suMatchId(), over).result());
        assertFalse(MockWorld.lineup(match.suMatchId(), true, over).players().isEmpty());
    }

    private static String result(int suMatchId, Instant now) {
        return MockWorld.matches(DAMEN_1, 2026, now).stream().filter(m -> m.suMatchId() == suMatchId).findFirst()
                .orElseThrow().result();
    }

    @Test
    void matchesStayTheSameFromDayToDayAndOnlyGetTheirResult() {
        for (MockGroups.Group group : MockGroups.ALL) {
            int team = group.own().suTeamId();
            Map<Integer, SuMatch> later = MockWorld.matches(team, 2026, END_OF_SEASON).stream()
                    .collect(Collectors.toMap(SuMatch::suMatchId, m -> m));
            for (Instant now : List.of(BEFORE_THE_SEASON, CHRISTMAS, SPRING)) {
                for (SuMatch match : MockWorld.matches(team, 2026, now)) {
                    assertTrue(SuMock.isMockMatch(match.suMatchId()));
                    boolean over = !match.startTime().plus(Duration.ofMinutes(50)).isAfter(now);
                    assertEquals(over, match.result() != null, "played before now, not after");
                    SuMatch end = later.get(match.suMatchId());
                    if (end != null) {
                        assertEquals(end.startTime(), match.startTime());
                        assertEquals(end.homeTeam() + end.awayTeam() + end.hall(),
                                match.homeTeam() + match.awayTeam() + match.hall());
                        assertTrue(match.result() == null || match.result().equals(end.result()));
                    }
                }
            }
        }
        // Fixed for a database that keeps its data: an ID that changes would double the match days
        SuMatch first = MockWorld.matches(DAMEN_1, 2026, CHRISTMAS).get(1);
        assertEquals(LocalDate.of(2026, 9, 20), day(first));
        assertEquals(702603, first.suMatchId() / 1000);
        assertFalse(SuMock.isMockMatch(1107371), "a real match");
        assertFalse(SuMock.isMockMatch(990000001), "the invented match of the warnings");
    }

    @Test
    void theCancelledMatchDisappearsTwoWeeksBefore() {
        List<Integer> early = ids(MockWorld.matches(JUNIOREN_A, 2026, at(2026, 12, 15, 12, 0)));
        List<Integer> late = ids(MockWorld.matches(JUNIOREN_A, 2026, END_OF_SEASON));
        assertEquals(14, early.size());
        assertEquals(13, late.size());
        early.removeAll(late);
        int cancelled = early.get(0);
        assertThrows(SuNotFound.class, () -> MockWorld.report(cancelled, END_OF_SEASON));
        long fewer = MockWorld.league(JUNIOREN_A, 2026, END_OF_SEASON).table().stream().filter(r -> r.matches() == 13)
                .count();
        assertEquals(2, fewer, "both teams have a match less");
    }

    private static List<Integer> ids(List<SuMatch> matches) {
        return new ArrayList<>(matches.stream().map(SuMatch::suMatchId).toList());
    }

    @Test
    void inSummerTheSeasonIsOverAndTheNextOneIsKnown() {
        // A club that is still in the season 2026/27 sees its final table
        SuLeague over = MockWorld.league(DAMEN_1, 2026, NEXT_SUMMER);
        assertTrue(over.matches().stream().allMatch(m -> m.result() != null));
        assertTrue(over.table().stream().allMatch(r -> r.matches() == 18));
        assertEquals(over, MockWorld.league(DAMEN_1, 2026, END_OF_SEASON));
        // The next season has its matches and an empty table, and not before June
        SuLeague next = MockWorld.league(DAMEN_1, 2027, NEXT_SUMMER);
        assertEquals(19, next.matches().size());
        assertTrue(next.matches().stream().allMatch(m -> m.result() == null && m.startTime().isAfter(NEXT_SUMMER)));
        assertTrue(next.table().stream().allMatch(r -> r.matches() == 0));
        assertTrue(MockWorld.matches(DAMEN_1, 2027, END_OF_SEASON).isEmpty());
        // The analysis still has the seasons before
        assertEquals("2026/27", MockWorld.history(DAMEN_1, NEXT_SUMMER).get(0).season());
    }

    @Test
    void earlierSeasonsAndEncountersFitTheTables() {
        SuLeague before = MockWorld.league(DAMEN_1, 2025, CHRISTMAS);
        assertTrue(before.matches().stream().allMatch(m -> m.result() != null));
        assertNotEquals(ids(before.matches()), ids(MockWorld.matches(DAMEN_1, 2026, CHRISTMAS)));
        int rank = before.table().stream().filter(r -> r.suTeamId() == DAMEN_1).findFirst().orElseThrow().rank();
        var history = MockWorld.history(DAMEN_1, CHRISTMAS);
        assertEquals(List.of("2026/27", "2025/26", "2024/25", "2023/24", "2022/23"),
                history.stream().map(r -> r.season()).toList());
        assertEquals(rank + ".", history.get(1).rank());

        SuMatch next = MockWorld.matches(DAMEN_1, 2026, CHRISTMAS).stream().filter(m -> m.result() == null)
                .findFirst().orElseThrow();
        var encounters = MockWorld.encounters(next.suMatchId(), CHRISTMAS);
        assertTrue(encounters.size() >= 8, "two in each of four seasons: " + encounters.size());
        encounters.forEach(e -> {
            assertEquals(Set.of(next.homeTeam(), next.awayTeam()), Set.of(e.homeTeam(), e.awayTeam()));
            assertEquals(e.result(), MockWorld.report(e.suMatchId(), CHRISTMAS).result());
        });
        assertTrue(MockWorld.matches(DAMEN_1, 2021, CHRISTMAS).isEmpty());
        assertThrows(SuNotFound.class, () -> MockWorld.matches(123456, 2026, CHRISTMAS));
    }

    @Test
    void theNamesAreNotThoseOfThePeopleInTheApp() {
        Set<String> app = Set.copyOf(ClubSeed.LAST_NAMES);
        for (MockGroups.Group group : MockGroups.ALL) {
            for (MockGroups.Team team : group.teams()) {
                MockRosters.squad(team, group.women(), 2026)
                        .forEach(p -> assertFalse(app.contains(p.lastName()), p.lastName()));
            }
        }
    }
}
