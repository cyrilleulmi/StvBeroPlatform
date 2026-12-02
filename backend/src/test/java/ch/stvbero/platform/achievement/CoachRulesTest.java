package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.Facts.Ev;
import ch.stvbero.platform.attendance.event.AttendanceStatus;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.attendance.event.ResponseStatus;
import ch.stvbero.platform.core.team.TeamRole;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static ch.stvbero.platform.achievement.TeamFx.at;
import static ch.stvbero.platform.achievement.TeamFx.id;
import static ch.stvbero.platform.achievement.TeamFx.who;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;

/** What leading a team gives (ERR-30). People 1 and 2 are coaches, 3 to 6 players. */
class CoachRulesTest {

    static final Instant NOW = at("2026-11-30T08:00");

    private static TeamFx fx() {
        return new TeamFx().coaches(1, 2).players(3, 4, 5, 6);
    }

    private static int value(List<Counted> counted, int person, Achievement achievement) {
        return counted.stream().filter(c -> c.person().equals(id(person)) && c.achievement() == achievement)
                .mapToInt(Counted::value).findFirst().orElse(-1);
    }

    @Test
    void err30ACoachCountsThePracticesShePromisedAndThatAreOver() {
        TeamFx fx = fx();
        Ev first = fx.practice("2026-11-03T19:00");
        Ev second = fx.practice("2026-11-10T19:00");
        Ev voluntary = fx.event(EventType.PRACTICE, "2026-11-12T19:00", true, false, false);
        Ev matchDay = fx.event(EventType.MATCH_DAY, "2026-11-15T10:00");
        Ev coming = fx.practice("2026-12-01T19:00");
        fx.attending(first, 1, 2, 3).attending(second, 1).answer(second, ResponseStatus.DECLINED, 2)
                .attending(voluntary, 1).attending(matchDay, 1, 2).attending(coming, 1, 2);
        List<Counted> counted = CoachRules.counted(fx.team(), NOW);
        // A voluntary practice is led too; a match day is no practice; what is still to come does not count
        assertThat(value(counted, 1, Achievement.COACH_PRACTICES), equalTo(3));
        assertThat(value(counted, 2, Achievement.COACH_PRACTICES), equalTo(1));
        // A player counts her practices as «Hallenkilometer», not here
        assertThat(value(counted, 3, Achievement.COACH_PRACTICES), equalTo(-1));
    }

    @Test
    void err30TheAttendanceCheckSaysNothingAboutACoach() {
        TeamFx fx = fx();
        Ev checked = fx.event(EventType.PRACTICE, "2026-11-03T19:00", false, false, true);
        fx.attending(checked, 1, 3).attendance(checked, 3, AttendanceStatus.PRESENT);
        // The check lists the players only (PRS-05): for a coach her answer stands
        assertThat(value(CoachRules.counted(fx.team(), NOW), 1, Achievement.COACH_PRACTICES), equalTo(1));
    }

    @Test
    void err30ACoachCountsTheMatchesWonWithHerAtTheMatchDay() {
        TeamFx fx = fx();
        Ev sunday = fx.event(EventType.MATCH_DAY, "2026-11-08T10:00");
        fx.match(sunday, "STV Hügelwil", 5, 3);
        fx.match(sunday, "UH Talmatt", 2, 2);
        Ev later = fx.event(EventType.MATCH_DAY, "2026-11-22T10:00");
        fx.match(later, "Floorball Seetal", 4, 1);
        fx.match(later, "STV Hügelwil", 1, 6);
        Ev noResult = fx.event(EventType.MATCH_DAY, "2026-11-29T10:00");
        fx.match(noResult, "UH Talmatt", null, null);
        fx.attending(sunday, 1, 2, 3).attending(later, 1).answer(later, ResponseStatus.MAYBE, 2).attending(noResult, 1, 2);
        List<Counted> counted = CoachRules.counted(fx.team(), NOW);
        // A draw, a defeat and a match without a result are no wins
        assertThat(value(counted, 1, Achievement.COACH_WINS), equalTo(2));
        // «Vielleicht» is not being there
        assertThat(value(counted, 2, Achievement.COACH_WINS), equalTo(1));
        assertThat(Achievement.COACH_WINS.starsFor(1), equalTo(1));
        assertThat(Achievement.COACH_PRACTICES.starsFor(9), equalTo(0));
    }

    @Test
    void err30ACoachCountsOnlyFromTheDaySheJoined() {
        TeamFx fx = new TeamFx().member(1, TeamRole.COACH, "2026-11-05", false).players(3);
        Ev before = fx.practice("2026-11-03T19:00");
        Ev after = fx.practice("2026-11-10T19:00");
        fx.attending(before, 1).attending(after, 1);
        assertThat(value(CoachRules.counted(fx.team(), NOW), 1, Achievement.COACH_PRACTICES), equalTo(1));
    }

    @Test
    void err30APlayerLeadsAPracticeNoCoachIsAt() {
        TeamFx fx = fx();
        Ev practice = fx.practice("2026-11-03T19:00");
        fx.grant(practice, 3).attending(practice, 3, 4).answer(practice, ResponseStatus.DECLINED, 1);
        // Coach 2 has not answered: she is not there either
        assertThat(who(CoachRules.earned(fx.team(), NOW), Achievement.LEAD), contains("3 event:" + practice.id()));
    }

    @Test
    void err30WithACoachInTheHallThePermissionIsNoLead() {
        TeamFx fx = fx();
        Ev practice = fx.practice("2026-11-03T19:00");
        fx.grant(practice, 3).attending(practice, 2, 3);
        assertThat(CoachRules.earned(fx.team(), NOW), empty());
    }

    @Test
    void err30TheLeadNeedsThePermissionBeingThereAndAPracticeThatIsOver() {
        TeamFx fx = fx();
        Ev withoutHer = fx.practice("2026-11-03T19:00");
        Ev noGrant = fx.practice("2026-11-05T19:00");
        Ev matchDay = fx.event(EventType.MATCH_DAY, "2026-11-08T10:00");
        Ev coming = fx.practice("2026-12-01T19:00");
        Ev two = fx.practice("2026-11-10T19:00");
        fx.grant(withoutHer, 3).answer(withoutHer, ResponseStatus.DECLINED, 3).attending(withoutHer, 4);
        fx.attending(noGrant, 3, 4);
        fx.grant(matchDay, 3).attending(matchDay, 3);
        fx.grant(coming, 3).attending(coming, 3);
        // Two players share the lead; a coach with a permission is a coach, and somebody outside the team gets nothing
        fx.grant(two, 4, 5, 1, 99).attending(two, 4, 5).answer(two, ResponseStatus.MAYBE, 1);
        List<Earned> earned = CoachRules.earned(fx.team(), NOW);
        assertThat(who(earned, Achievement.LEAD), contains("4 event:" + two.id(), "5 event:" + two.id()));
        assertThat(earned.size(), equalTo(2));
    }

    @Test
    void err30WhereTheCheckWasRecordedItDecidesWhetherThePlayerWasThere() {
        TeamFx fx = fx();
        Ev checked = fx.event(EventType.PRACTICE, "2026-11-03T19:00", false, false, true);
        fx.grant(checked, 3, 4).attending(checked, 3, 4).attendance(checked, 3, AttendanceStatus.PRESENT)
                .attendance(checked, 4, AttendanceStatus.ABSENT);
        assertThat(who(CoachRules.earned(fx.team(), NOW), Achievement.LEAD), contains("3 event:" + checked.id()));
    }

    @Test
    void err30WhoCanEarnWhat() {
        assertThat(Achievement.COACH_PRACTICES.earnedBy(), equalTo(TeamRole.COACH));
        assertThat(Achievement.COACH_WINS.earnedBy(), equalTo(TeamRole.COACH));
        assertThat(Achievement.LEAD.earnedBy(), equalTo(TeamRole.PLAYER));
        assertThat(Achievement.PRACTICES.earnedBy(), equalTo(null));
    }
}
