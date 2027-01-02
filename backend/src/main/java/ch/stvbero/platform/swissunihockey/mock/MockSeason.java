package ch.stvbero.platform.swissunihockey.mock;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.mock.MockGroups.Group;
import ch.stvbero.platform.swissunihockey.mock.MockGroups.Hall;
import ch.stvbero.platform.swissunihockey.mock.MockGroups.Team;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Random;

/**
 * The matches of a group in a season: everybody plays everybody at home and away, two rounds on every match day, and
 * the whole group meets in one hall (tournament form, SUH-04). Made up by a fixed rule from season and group alone,
 * never from today: match IDs, dates and results are the same after every restart and on every day. What of it is
 * already visible is decided by {@link MockWorld}.
 */
final class MockSeason {

    /** Match IDs of the mock: {@code 7SSGGNNN}, season, group and number. Real ones have seven digits (2026). */
    private static final int BASE = 700_000_000;
    private static final int PER_SEASON = 100_000;
    private static final int PER_GROUP = 1_000;
    private static final int CUP_NR = 900;

    /** How long after its start a match has its result. */
    static final Duration UNTIL_RESULT = Duration.ofMinutes(50);
    /** How long before its start the cancelled match disappears from the match list. */
    static final Duration CANCELLED_BEFORE = Duration.ofDays(14);

    private static final Duration SLOT = Duration.ofMinutes(55);

    /** Weeks of the match days after the first one in September, with a break over Christmas and New Year. */
    private static final int[] WEEKS_OF_TEN = {0, 3, 6, 9, 12, 17, 20, 24, 29};
    private static final int[] WEEKS_OF_EIGHT = {0, 4, 8, 12, 18, 23, 29};

    /** Which match day is in the hall of the club, by group: no two in the same week. */
    private static final int[] HOME_DAYS = {2, 1, 5, 3, 5, 2, 3, 3, 2, 4};

    /** The group with the forfeit (second match day, two opponents) and the one with the cancelled match (fifth). */
    private static final int FORFEIT_GROUP = 3;
    private static final int CANCELLED_GROUP = 5;

    enum Kind {
        CHAMPIONSHIP, CUP, FORFEIT, CANCELLED
    }

    /** A match with the result it has or will have. {@code round}: 1 to 18, 0 in the cup. */
    record Fixture(int suMatchId, Instant start, Team home, Team away, Hall hall, int round, Kind kind, int homeGoals,
                   int awayGoals) {

        boolean of(int suTeamId) {
            return home.suTeamId() == suTeamId || away.suTeamId() == suTeamId;
        }

        boolean cup() {
            return kind == Kind.CUP;
        }

        String result() {
            return homeGoals + ":" + awayGoals;
        }

        /** Over and with a result at this moment. */
        boolean played(Instant now) {
            return kind != Kind.CANCELLED && !start.plus(UNTIL_RESULT).isAfter(now);
        }

        /** In the match list at this moment: a cancelled match is missing there as soon as it is cancelled. */
        boolean listed(Instant now) {
            return kind != Kind.CANCELLED || start.minus(CANCELLED_BEFORE).isAfter(now);
        }
    }

    private MockSeason() {
    }

    static boolean isMockId(int suMatchId) {
        return suMatchId >= BASE && suMatchId < BASE + 100 * PER_SEASON;
    }

    static int seasonOf(int suMatchId) {
        return 2000 + (suMatchId - BASE) / PER_SEASON;
    }

    static Group groupOf(int suMatchId) {
        return isMockId(suMatchId) ? MockGroups.byNr((suMatchId - BASE) % PER_SEASON / PER_GROUP) : null;
    }

    /** All matches of a group in a season, the earliest first. */
    static List<Fixture> of(Group group, int season) {
        List<Team> teams = group.teams();
        int n = teams.size();
        int perRound = n / 2;
        int days = n - 1;
        int firstId = BASE + (season - 2000) * PER_SEASON + group.nr() * PER_GROUP;
        List<Fixture> fixtures = new ArrayList<>();
        if (group.cup()) {
            fixtures.add(cup(group, season, firstId + CUP_NR));
        }
        int nr = 1;
        for (int day = 0; day < days; day++) {
            List<Team[]> pairs = new ArrayList<>(firstOfDay(round(teams, 2 * day, season), day));
            pairs.addAll(secondOfDay(round(teams, 2 * day + 1, season), pairs));
            LocalDate date = date(group, season, day);
            Hall hall = hall(group, day);
            boolean forfeitOpen = group.nr() == FORFEIT_GROUP && day == 1;
            boolean cancelledOpen = group.nr() == CANCELLED_GROUP && day == 4;
            for (int slot = 0; slot < pairs.size(); slot++) {
                Team home = pairs.get(slot)[0];
                Team away = pairs.get(slot)[1];
                boolean own = home == group.own() || away == group.own();
                Kind kind = Kind.CHAMPIONSHIP;
                if (forfeitOpen && !own) {
                    kind = Kind.FORFEIT;
                    forfeitOpen = false;
                } else if (cancelledOpen && own) {
                    kind = Kind.CANCELLED;
                    cancelledOpen = false;
                }
                Instant start = at(date, LocalTime.of(9, 0)).plus(SLOT.multipliedBy(slot));
                int round = 2 * day + (slot < perRound ? 1 : 2);
                fixtures.add(fixture(firstId + nr++, group, season, start, home, away, hall, round, kind));
            }
        }
        return fixtures;
    }

    // ------------------------------------------------------------------ Who meets whom

    /** A round of the circle method: everybody plays once. The second half of the season turns home and away. */
    private static List<Team[]> round(List<Team> teams, int round, int season) {
        int m = teams.size() - 1;
        int r = (round + season) % m;
        boolean secondLeg = round >= m;
        List<Team[]> pairs = new ArrayList<>();
        for (int i = 0; i < teams.size() / 2; i++) {
            Team a = teams.get((r + i) % m);
            Team b = i == 0 ? teams.get(m) : teams.get((r - i + m) % m);
            boolean turned = (i == 0 ? r : i) % 2 == 1 ^ secondLeg;
            pairs.add(turned ? new Team[] {b, a} : new Team[] {a, b});
        }
        return pairs;
    }

    /** Not always the same pair begins. */
    private static List<Team[]> firstOfDay(List<Team[]> pairs, int day) {
        List<Team[]> turned = new ArrayList<>(pairs);
        java.util.Collections.rotate(turned, day);
        return turned;
    }

    /** Who played last in the first round plays last in the second one: nobody has two matches in a row. */
    private static List<Team[]> secondOfDay(List<Team[]> pairs, List<Team[]> first) {
        List<Team[]> sorted = new ArrayList<>(pairs);
        sorted.sort(Comparator.comparingInt(pair -> Math.max(slotOf(pair[0], first), slotOf(pair[1], first))));
        return sorted;
    }

    private static int slotOf(Team team, List<Team[]> pairs) {
        for (int i = 0; i < pairs.size(); i++) {
            if (Arrays.asList(pairs.get(i)).contains(team)) {
                return i;
            }
        }
        throw new IllegalStateException(team.name());
    }

    // ------------------------------------------------------------------ When and where

    private static LocalDate date(Group group, int season, int day) {
        LocalDate first = LocalDate.of(season, 9, 10).with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
        return first.plusWeeks(week(group, day));
    }

    private static int week(Group group, int day) {
        return (group.teams().size() == 10 ? WEEKS_OF_TEN : WEEKS_OF_EIGHT)[day] + group.shift();
    }

    /** One match day is at home, the others are in the halls of the region, no two groups in one hall on a day. */
    private static Hall hall(Group group, int day) {
        if (day == HOME_DAYS[group.nr() - 1]) {
            return MockGroups.HOME;
        }
        // More halls than groups: in the same week every group has another one
        return MockGroups.AWAY.get((group.nr() + week(group, day) * 3) % MockGroups.AWAY.size());
    }

    private static Instant at(LocalDate day, LocalTime time) {
        return day.atTime(time).atZone(BackendClock.ZONE).toInstant();
    }

    // ------------------------------------------------------------------ Results

    private static Fixture cup(Group group, int season, int id) {
        Team opponent = group.teams().get(1 + season % (group.teams().size() - 1));
        LocalDate day = LocalDate.of(season, 8, 31).with(TemporalAdjusters.previousOrSame(DayOfWeek.SATURDAY));
        return fixture(id, group, season, at(day, LocalTime.of(18, 0)), group.own(), opponent, MockGroups.HOME, 0,
                Kind.CUP);
    }

    private static Fixture fixture(int id, Group group, int season, Instant start, Team home, Team away, Hall hall,
                                   int round, Kind kind) {
        Random random = new Random(id);
        double better = strength(home, season) - strength(away, season);
        int homeGoals = goals(random, group.goals() * StrictMath.exp(0.1 * better));
        int awayGoals = goals(random, group.goals() * StrictMath.exp(-0.1 * better));
        if (kind == Kind.FORFEIT) {
            homeGoals = 5;
            awayGoals = 0;
        } else if (kind == Kind.CUP && homeGoals == awayGoals) {
            // A cup match has a winner
            homeGoals++;
        }
        return new Fixture(id, start, home, away, hall, round, kind, homeGoals, awayGoals);
    }

    /** A team is a bit better or worse from season to season. */
    private static double strength(Team team, int season) {
        return team.strength() + new Random(team.suTeamId() * 131L + season).nextInt(3) - 1;
    }

    /** Goals as they fall in real matches (Poisson distribution), at most 19. */
    private static int goals(Random random, double expected) {
        double limit = StrictMath.exp(-expected);
        double product = random.nextDouble();
        int goals = 0;
        while (product > limit && goals < 19) {
            goals++;
            product *= random.nextDouble();
        }
        return goals;
    }
}
