package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.Facts.Ev;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.core.team.TeamRole;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static ch.stvbero.platform.achievement.TeamFx.at;
import static ch.stvbero.platform.achievement.TeamFx.id;
import static ch.stvbero.platform.achievement.TeamFx.other;
import static ch.stvbero.platform.achievement.TeamFx.own;
import static ch.stvbero.platform.achievement.TeamFx.people;
import static ch.stvbero.platform.achievement.TeamFx.who;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

/** ERR-22, ERR-28, ERR-29, ERR-35: what happens on the field. */
class FieldRulesTest {

    private static final Instant NOW = at("2026-12-07T06:00");

    @Test
    void theResultGivesEverybodyWhoWasThere() {
        TeamFx fx = new TeamFx().players(1, 2, 3).member(4, TeamRole.PLAYER, "2026-07-01", true);
        Ev day = fx.event(EventType.MATCH_DAY, "2026-11-08T10:00");
        fx.attending(day, 1, 2, 4);
        Facts.Match won = fx.match(day, "UHC Musterdorf", 5, 0);
        Facts.Match lost = fx.match(day, "Red Devils", 2, 11);
        List<Earned> earned = FieldRules.earned(fx.team(), NOW);
        assertThat(people(earned, Achievement.CLEAN_SHEET), contains(1L, 2L, 4L));
        assertThat(people(earned, Achievement.BLIND_SAVE), contains(4L));
        // Eleven goals against give nothing: no «Löli» for a bad day (E-222)
        assertThat(FieldRules.result(lost), org.hamcrest.Matchers.empty());
        assertThat(won.won(), equalTo(true));
        assertThat(lost.won(), equalTo(false));
        // One of two lost: no perfect Sunday
        assertThat(people(earned, Achievement.DOUBLE), empty());
    }

    @Test
    void aMatchDayWithEveryMatchWon() {
        TeamFx fx = new TeamFx().players(1, 2);
        Ev day = fx.event(EventType.MATCH_DAY, "2026-11-08T10:00");
        fx.attending(day, 1);
        fx.match(day, "A", 12, 3);
        fx.match(day, "B", 4, 3);
        List<Earned> earned = FieldRules.earned(fx.team(), NOW);
        assertThat(who(earned, Achievement.DOUBLE), contains("1 " + Periods.event(day.id())));
        assertThat(people(earned, Achievement.TEN_GOALS), contains(1L));
    }

    @Test
    void aMatchWithoutAResultOrOfAMatchDayThatIsNotOverGivesNothing() {
        TeamFx fx = new TeamFx().players(1);
        Ev past = fx.event(EventType.MATCH_DAY, "2026-11-08T10:00");
        Ev future = fx.event(EventType.MATCH_DAY, "2026-12-13T10:00");
        fx.attending(past, 1).attending(future, 1);
        fx.match(past, "A", 4, 0);
        fx.match(past, "B", null, null);
        fx.match(future, "C", 9, 0);
        fx.matches.add(new Facts.Match(id(77), id(78), "Unknown event", past.start(), 3, 0, List.of(), 0));
        List<Earned> earned = FieldRules.earned(fx.team(), NOW);
        assertThat(earned.stream().map(Earned::achievement).toList(), contains(Achievement.CLEAN_SHEET));
    }

    @Test
    void err28ADrawCountsForWhoWasThereAndIsNoWin() {
        // Lea (3) joined the team on 10.11.; Mia (4) was at no match day
        TeamFx fx = new TeamFx().players(1, 2).member(3, TeamRole.PLAYER, "2026-11-10", false).players(4).coaches(5);
        Ev october = fx.event(EventType.MATCH_DAY, "2026-10-04T10:00");
        Ev november = fx.event(EventType.MATCH_DAY, "2026-11-22T10:00");
        Ev coming = fx.event(EventType.MATCH_DAY, "2026-12-13T10:00");
        fx.attending(october, 1, 2, 3, 5).attending(november, 1, 3).attending(coming, 1);
        Facts.Match first = fx.match(october, "Wild Goose", 4, 4);
        fx.match(october, "Red Devils", 5, 3);
        fx.match(november, "Wild Goose", 0, 0);
        fx.match(november, "Red Devils", 2, 6);
        fx.match(november, "UHC Musterdorf", null, null);
        // A match day that is not over counts nothing yet
        fx.match(coming, "Wild Goose", 1, 1);
        List<Counted> counted = FieldRules.draws(fx.team(), NOW);
        assertThat(counted, containsInAnyOrder(new Counted(id(1), Achievement.DRAWS, 2),
                new Counted(id(2), Achievement.DRAWS, 1),
                // The draw of October was before Lea joined (ERR-06)
                new Counted(id(3), Achievement.DRAWS, 1), new Counted(id(4), Achievement.DRAWS, 0),
                new Counted(id(5), Achievement.DRAWS, 1)));
        // Nobody won and nobody lost: a draw is no win, so it beats nobody (ERR-35) and is no win of a coach (ERR-30)
        assertThat(first.drawn(), equalTo(true));
        assertThat(first.won(), equalTo(false));
        assertThat(FieldRules.result(first), empty());
        assertThat(CoachRules.counted(fx.team(), NOW), hasItem(new Counted(id(5), Achievement.COACH_WINS, 1)));
        // One draw among the matches of a day: no perfect Sunday
        assertThat(people(FieldRules.earned(fx.team(), NOW), Achievement.DOUBLE), empty());
        // Without a result nothing is drawn
        assertThat(new Facts.Match(id(1), id(2), "A", NOW, null, null, List.of(), 0).drawn(), equalTo(false));
    }

    @Test
    void err28TheStarsOfTheDrawsAreAtOneTwoFourSevenAndTen() {
        assertThat(Achievement.DRAWS.stars(), contains(1, 2, 4, 7, 10));
        assertThat(Achievement.DRAWS.starsFor(0), equalTo(0));
        assertThat(Achievement.DRAWS.starsFor(1), equalTo(1));
        assertThat(Achievement.DRAWS.starsFor(2), equalTo(2));
        assertThat(Achievement.DRAWS.starsFor(3), equalTo(2));
        assertThat(Achievement.DRAWS.starsFor(4), equalTo(3));
        assertThat(Achievement.DRAWS.starsFor(6), equalTo(3));
        assertThat(Achievement.DRAWS.starsFor(7), equalTo(4));
        assertThat(Achievement.DRAWS.starsFor(9), equalTo(4));
        assertThat(Achievement.DRAWS.starsFor(10), equalTo(5));
        assertThat(Achievement.DRAWS.starsFor(25), equalTo(5));
    }

    @Test
    void err35AWinOfTheSeasonGivesTheBannerOfTheOpponentAlsoToWhoJoinedLater() {
        // Lea (3) joined the team on 10.11.; Mia (4) was in the team all along
        TeamFx fx = new TeamFx().players(1, 2).member(3, TeamRole.PLAYER, "2026-11-10", false).players(4);
        Facts.Win first = win(31, " Wild Goose ", "2026-09-20", 1, 2);
        Facts.Win second = win(32, "Wild Goose", "2026-11-22", 1);
        Facts.Win third = win(33, "Red Devils", "2026-11-10", 3);
        List<Earned> earned = FieldRules.beaten(fx.team(), List.of(first, second, third), NOW);
        // The award names the opponent and the season: 2026 for the season that begins on 1.7.2026
        assertThat(earned, hasItem(new Earned(id(1), Achievement.BEATEN, Periods.match(id(31)), "Wild Goose", 2026)));
        // Who was in the team gets a win she was at: Mia was at none
        assertThat(who(earned, Achievement.BEATEN), contains(
                "1 " + Periods.match(id(31)), "1 " + Periods.match(id(32)), "2 " + Periods.match(id(31)),
                // Lea joined later: the win before her time is hers too (E-254) ...
                "3 " + Periods.match(id(31)),
                // ... and from the day she joined, she has to be there like everybody: on 10.11. she was, on 22.11. not
                "3 " + Periods.match(id(33))));
        // A match day that is not over, and a match without an opponent, give nothing
        Facts.Win running = new Facts.Win(id(34), "Wild Goose", LocalDate.parse("2026-12-07"), at("2026-12-07T16:00"),
                Set.of(id(1)));
        Facts.Win nameless = win(35, " ", "2026-11-22", 1);
        assertThat(FieldRules.beaten(fx.team(), List.of(running, nameless), NOW), empty());
    }

    /** A win on this day that is over, with who was there. */
    private static Facts.Win win(int match, String opponent, String day, Integer... there) {
        return new Facts.Win(id(match), opponent, LocalDate.parse(day), at(day + "T16:00"),
                java.util.Arrays.stream(there).map(TeamFx::id).collect(java.util.stream.Collectors.toSet()));
    }

    @Test
    void whatTheReportOfAMatchSays() {
        // Behind 0:1, then won: a turnaround. Ten penalty minutes.
        Facts.Match match = new Facts.Match(id(1), id(2), "A", NOW, 2, 1,
                List.of(other(3, 0, 1), own(9, 1, null, 1, 1), own(20, 1, null, 2, 1)), 10);
        assertThat(FieldRules.result(match),
                contains(Achievement.TURNAROUND, Achievement.PENALTY_BOX));
        Facts.Match lost = new Facts.Match(id(1), id(2), "A", NOW, 1, 2, List.of(other(3, 0, 1)), 4);
        assertThat(FieldRules.result(lost), empty());
    }

    @Test
    void whatTheGoalsGiveTheScorers() {
        Facts.Match match = new Facts.Match(id(1), id(2), "A", NOW, 10, 2, List.of(
                own(1, 1, 2, 1, 0), other(5, 1, 1), other(7, 1, 2), own(8, 2, 1, 2, 2), own(9, 1, null, 3, 2),
                own(10, null, null, 4, 2), own(11, 1, null, 5, 2), own(12, 3, null, 6, 2), own(13, 3, null, 7, 2),
                own(14, 3, null, 8, 2), own(15, 3, null, 9, 2), own(16, 2, null, 10, 2)), 0);
        Map<UUID, List<Achievement>> scorers = FieldRules.scorers(match);
        // 1: the first goal of the match, in the first minute, and three goals
        assertThat(scorers.get(id(1)), contains(Achievement.PARTY_STARTED, Achievement.MEEP, Achievement.HATTRICK));
        // 2: levels right after the other team took the lead, and scores the tenth
        assertThat(scorers.get(id(2)), contains(Achievement.NO_YOU_DONT, Achievement.TENTH_GOAL));
        assertThat(scorers.get(id(3)), contains(Achievement.HATTRICK));
    }

    @Test
    void levellingLaterOrAfterAnEqualiserIsNothingSpecial() {
        Facts.Match match = new Facts.Match(id(1), id(2), "A", NOW, 2, 2, List.of(
                other(5, 0, 1), own(8, 1, null, 1, 1), own(20, 2, null, 2, 1), other(30, 2, 2)), 0);
        assertThat(FieldRules.scorers(match), equalTo(Map.of()));
    }

    @Test
    void theFirstGoalOfTheSeasonAndTheScorerAchievementsBecomeAwards() {
        TeamFx fx = new TeamFx().players(1, 2);
        Ev first = fx.event(EventType.MATCH_DAY, "2026-10-04T10:00");
        Ev second = fx.event(EventType.MATCH_DAY, "2026-11-08T10:00");
        fx.match(first, "A", 1, 3, other(2, 0, 1), own(9, 1, 2, 1, 1));
        fx.match(second, "B", 2, 0, own(1, 1, null, 1, 0), own(5, 2, null, 2, 0));
        List<Earned> earned = FieldRules.earned(fx.team(), NOW);
        assertThat(who(earned, Achievement.FIRST_GOAL), contains("1 " + Periods.season(TeamFx.SEASON.id()),
                "2 " + Periods.season(TeamFx.SEASON.id())));
        assertThat(people(earned, Achievement.PARTY_STARTED), contains(1L));
        // Nobody answered «dabei»: the team achievements go to nobody, the goals still count
        assertThat(people(earned, Achievement.CLEAN_SHEET), empty());
    }

    @Test
    void theLongestRunOfMatchesWithAPoint() {
        TeamFx fx = new TeamFx().players(1, 2, 3);
        Ev day = fx.event(EventType.MATCH_DAY, "2026-10-04T10:00");
        fx.match(day, "A", 1, 0, own(1, 1, 2, 1, 0));
        fx.match(day, "B", 1, 0, own(1, 1, null, 1, 0));
        // A match without goals in the report neither continues nor ends a run
        fx.match(day, "C", 3, 0);
        fx.match(day, "D", 1, 0, own(1, 2, 1, 1, 0));
        fx.match(day, "E", 1, 1, own(1, 2, null, 1, 0), other(2, 1, 1));
        List<Counted> counted = FieldRules.counted(fx.team());
        assertThat(counted, containsInAnyOrder(new Counted(id(1), Achievement.HOT_STICK, 3),
                new Counted(id(2), Achievement.HOT_STICK, 2)));
    }

    @Test
    void err22WhoLeadsTheChallengeTrophies() {
        TeamFx fx = new TeamFx().players(1, 2, 3);
        Ev day = fx.event(EventType.MATCH_DAY, "2026-10-04T10:00");
        fx.match(day, "A", 3, 0, own(1, 1, 2, 1, 0), own(2, 1, 2, 2, 0), own(3, 2, null, 3, 0));
        fx.match(day, "B", 2, 0, own(1, 2, 3, 1, 0), own(2, 3, null, 2, 0));
        Map<Achievement, Map<UUID, Integer>> leaders = FieldRules.leaders(fx.team());
        // Two goals each: they share the trophy
        assertThat(leaders.get(Achievement.TOP_SCORER), equalTo(Map.of(id(1), 2, id(2), 2)));
        assertThat(leaders.get(Achievement.ASSISTS), equalTo(Map.of(id(2), 2)));
        assertThat(leaders.get(Achievement.GOAL_RECORD), equalTo(Map.of(id(1), 2)));
        // Without goals nobody holds anything
        assertThat(FieldRules.leaders(new TeamFx().players(1).team()).get(Achievement.TOP_SCORER), equalTo(Map.of()));
        // Who has switched the achievements off holds no trophy: who is next does (ERR-79)
        Map<Achievement, Map<UUID, Integer>> withoutOne = FieldRules.leaders(fx.team(), id(1)::equals);
        assertThat(withoutOne.get(Achievement.TOP_SCORER), equalTo(Map.of(id(2), 2)));
        assertThat(withoutOne.get(Achievement.GOAL_RECORD), equalTo(Map.of()));
        Map<Achievement, Map<UUID, Integer>> withoutTwo = FieldRules.leaders(fx.team(), id(2)::equals);
        assertThat(withoutTwo.get(Achievement.TOP_SCORER), equalTo(Map.of(id(1), 2)));
        assertThat(withoutTwo.get(Achievement.ASSISTS), equalTo(Map.of(id(3), 1)));
    }

    @Test
    void aNameOfTheReportStandsForOneMemberOrNobody() {
        Map<UUID, String[]> names = new LinkedHashMap<>();
        names.put(id(1), new String[] {"Anna", "Muster"});
        names.put(id(2), new String[] {"Andrea", "Muster"});
        names.put(id(3), new String[] {"Lea", "Graf"});
        names.put(id(4), new String[] {"", "Leer"});
        assertThat(FieldRules.member("L. Graf", names), equalTo(id(3)));
        assertThat(FieldRules.member("  l.  graf ", names), equalTo(id(3)));
        assertThat(FieldRules.member("Lea Graf", names), equalTo(id(3)));
        // Two fit: nobody gets the goal
        assertThat(FieldRules.member("A. Muster", names), nullValue());
        assertThat(FieldRules.member("X. Fremd", names), nullValue());
        assertThat(FieldRules.member(null, names), nullValue());
    }

    @Test
    void aResultIsReadFromTheOwnSide() {
        assertThat(FieldRules.goals("5:3", true), equalTo(new int[] {5, 3}));
        assertThat(FieldRules.goals(" 5 : 3 ", false), equalTo(new int[] {3, 5}));
        assertThat(FieldRules.goals(null, true), nullValue());
        assertThat(FieldRules.goals("n.V.", true), nullValue());
    }

    @Test
    void theGoalsAndPenaltiesOfAReportSeenFromTheOwnTeam() {
        SuMatchReport report = new SuMatchReport(7, "1:2", List.of(), List.of(
                new SuMatchReport.Goal(3, "L. Graf", "A. Muster", 1, 0, true),
                new SuMatchReport.Goal(9, "X. Fremd", null, 1, 1, false),
                new SuMatchReport.Goal(12, "Y. Fremd", null, 1, 2, false)),
                List.of(new SuMatchReport.Penalty("STV Beromünster", 2, 2), new SuMatchReport.Penalty("UHC Musterdorf", 1, 10),
                        new SuMatchReport.Penalty("STV Beromünster", 1, 5)));
        Map<UUID, String[]> names = Map.of(id(3), new String[] {"Lea", "Graf"}, id(1), new String[] {"Anna", "Muster"});
        assertThat(FactsLoader.goals(report, true, names), contains(
                new Facts.Goal(3, id(3), id(1), true, 1, 0), new Facts.Goal(9, null, null, false, 1, 1),
                new Facts.Goal(12, null, null, false, 1, 2)));
        // As the away team the first goal is the opponent's
        assertThat(FactsLoader.goals(report, false, names).get(0), equalTo(new Facts.Goal(3, null, null, false, 0, 1)));
        assertThat(FactsLoader.penaltyMinutes(report, "UHC Musterdorf"), equalTo(9));
        assertThat(FactsLoader.penaltyMinutes(report, null), equalTo(0));
        assertThat(earnedNothing(), not(hasItem(Achievement.PENALTY_BOX)));
    }

    @Test
    void err06AGoalBeforeTheDayOfJoiningIsNobodys() {
        Map<UUID, String[]> names = new LinkedHashMap<>();
        names.put(id(1), new String[] {"Anna", "Muster"});
        names.put(id(3), new String[] {"Lea", "Graf"});
        List<Facts.Member> members = List.of(new Facts.Member(id(1), TeamRole.PLAYER, LocalDate.parse("2026-07-01"), false),
                new Facts.Member(id(3), TeamRole.PLAYER, LocalDate.parse("2026-11-10"), false));
        // The day before she joined Lea is not looked for, on the day itself she is
        assertThat(FactsLoader.joined(names, members, LocalDate.parse("2026-11-09")).keySet(), contains(id(1)));
        assertThat(FactsLoader.joined(names, members, LocalDate.parse("2026-11-10")).keySet(), contains(id(1), id(3)));
        SuMatchReport report = new SuMatchReport(7, "1:0", List.of(),
                List.of(new SuMatchReport.Goal(3, "L. Graf", "A. Muster", 1, 0, true)), List.of());
        assertThat(FactsLoader.goals(report, true, FactsLoader.joined(names, members, LocalDate.parse("2026-11-09"))),
                contains(new Facts.Goal(3, null, id(1), true, 1, 0)));
    }

    private static List<Achievement> earnedNothing() {
        return FieldRules.result(new Facts.Match(id(1), id(2), "A", NOW, 0, 0, List.of(), 9));
    }
}
