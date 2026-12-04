package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.Facts.Ev;
import ch.stvbero.platform.attendance.absence.AbsenceReason;
import ch.stvbero.platform.attendance.event.AttendanceStatus;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.attendance.event.ResponseStatus;
import ch.stvbero.platform.core.team.TeamRole;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static ch.stvbero.platform.achievement.TeamFx.at;
import static ch.stvbero.platform.achievement.TeamFx.id;
import static ch.stvbero.platform.achievement.TeamFx.people;
import static ch.stvbero.platform.achievement.TeamFx.who;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;

/** ERR-05, ERR-26, ERR-27: what a member earns by being there. */
class PresenceRulesTest {

    private static final Instant NOW = at("2026-12-07T06:00");
    private static final Instant NEXT_SEASON = at("2027-07-05T06:00");

    /** Practices every Tuesday and Thursday from 3 November 2026. */
    private static List<Ev> practices(TeamFx fx, int count) {
        List<Ev> events = new ArrayList<>();
        LocalDate day = LocalDate.of(2026, 11, 3);
        for (int i = 0; i < count; i++) {
            events.add(fx.practice(day.plusDays(i / 2 * 7L + (i % 2) * 2L) + "T19:00"));
        }
        return events;
    }

    @Test
    void err05BeingThereIsTheAttendanceCheckWhereItWasRecorded() {
        TeamFx fx = new TeamFx().players(1, 2, 3);
        Ev plain = fx.practice("2026-11-03T19:00");
        Ev checked = fx.event(EventType.PRACTICE, "2026-11-05T19:00", false, false, true);
        fx.attending(plain, 1).answer(plain, ResponseStatus.MAYBE, 2)
                .attending(checked, 1, 2).attendance(checked, 1, AttendanceStatus.ABSENT)
                .attendance(checked, 2, AttendanceStatus.PRESENT).attendance(checked, 3, AttendanceStatus.PRESENT);
        Facts.Team team = fx.team();
        assertThat(team.present(plain, id(1)), equalTo(true));
        assertThat(team.present(plain, id(2)), equalTo(false));
        assertThat(team.present(plain, id(3)), equalTo(false));
        // «dabei», but not there; no answer, but there
        assertThat(team.present(checked, id(1)), equalTo(false));
        assertThat(team.present(checked, id(3)), equalTo(true));
    }

    @Test
    void aMonthAtEveryPracticeAndAMonthAtAlmostNone() {
        TeamFx fx = new TeamFx().players(1, 2, 3);
        List<Ev> events = practices(fx, 8);
        events.forEach(e -> fx.attending(e, 1));
        fx.attending(events.get(0), 2);
        // 3 was away with notice for five of them and at none of the other three
        events.subList(0, 5).forEach(e -> fx.away(e, 3, AbsenceReason.INJURY));
        List<Earned> earned = PresenceRules.earned(fx.team(), NOW);
        assertThat(who(earned, Achievement.MONTH_ALL), contains("1 2026-11"));
        // 2: one of eight is less than a quarter. 3: only three practices left to judge
        assertThat(who(earned, Achievement.HALL_ALLERGY), contains("2 2026-11"));
    }

    @Test
    void theRunningMonthAndTooFewPracticesGiveNothing() {
        TeamFx fx = new TeamFx().players(1);
        practices(fx, 3).forEach(e -> fx.attending(e, 1));
        fx.attending(fx.practice("2026-12-01T19:00"), 1);
        assertThat(PresenceRules.earned(fx.team(), NOW), empty());
    }

    @Test
    void thePracticesAndPreTrainingsBehindTheStars() {
        TeamFx fx = new TeamFx().players(1, 2).member(3, TeamRole.PLAYER, "2026-11-10", false);
        Ev plain = fx.practice("2026-11-03T19:00");
        Ev withPre = fx.event(EventType.PRACTICE, "2026-11-05T19:00", false, true, false);
        Ev voluntary = fx.event(EventType.PRACTICE, "2026-11-06T19:00", true, false, false);
        Ev matchDay = fx.event(EventType.MATCH_DAY, "2026-11-08T10:00");
        Ev future = fx.practice("2026-12-10T19:00");
        fx.attending(plain, 1, 2, 3).attending(withPre, 1, 2).attending(voluntary, 1).attending(matchDay, 1)
                .attending(future, 1).preTraining(withPre, 1, ResponseStatus.ATTENDING)
                .preTraining(withPre, 2, ResponseStatus.DECLINED);
        List<Counted> counted = PresenceRules.counted(fx.team(), NOW);
        assertThat(counted, hasItem(new Counted(id(1), Achievement.PRACTICES, 3)));
        assertThat(counted, hasItem(new Counted(id(1), Achievement.PRE_TRAINING, 1)));
        assertThat(counted, hasItem(new Counted(id(2), Achievement.PRACTICES, 2)));
        assertThat(counted, hasItem(new Counted(id(2), Achievement.PRE_TRAINING, 0)));
        // Joined after all of them
        assertThat(counted, hasItem(new Counted(id(3), Achievement.PRACTICES, 0)));
    }

    @Test
    void aVoluntaryPracticeAndAnEventOfTheTeam() {
        TeamFx fx = new TeamFx().players(1, 2);
        Ev voluntary = fx.event(EventType.PRACTICE, "2026-11-06T19:00", true, false, false);
        Ev dinner = fx.event(EventType.OTHER, "2026-11-07T19:00");
        fx.attending(voluntary, 1).attending(dinner, 1).answer(dinner, ResponseStatus.DECLINED, 2);
        List<Earned> earned = PresenceRules.earned(fx.team(), NOW);
        assertThat(who(earned, Achievement.VOLUNTARY), contains("1 " + Periods.event(voluntary.id())));
        assertThat(who(earned, Achievement.SOCIAL), contains("1 " + Periods.event(dinner.id())));
    }

    @Test
    void onlyTheHighestPracticeBannerOfASeason() {
        TeamFx fx = new TeamFx().players(1, 2, 3, 4);
        List<Ev> events = practices(fx, 20);
        events.forEach(e -> fx.attending(e, 1));
        events.subList(0, 18).forEach(e -> fx.attending(e, 2));
        events.subList(0, 16).forEach(e -> fx.attending(e, 3));
        events.subList(0, 15).forEach(e -> fx.attending(e, 4));
        // While the season runs, nothing
        assertThat(people(PresenceRules.earned(fx.team(), at("2027-06-01T06:00")), Achievement.SEASON_95), empty());
        List<Earned> earned = PresenceRules.earned(fx.team(), NEXT_SEASON);
        assertThat(people(earned, Achievement.SEASON_95), contains(1L));
        assertThat(people(earned, Achievement.SEASON_90), contains(2L));
        assertThat(people(earned, Achievement.SEASON_80), contains(3L));
    }

    @Test
    void everyMatchDayOfASeason() {
        TeamFx fx = new TeamFx().players(1, 2);
        for (String day : List.of("2026-10-04", "2026-11-08", "2026-12-06")) {
            Ev matchDay = fx.event(EventType.MATCH_DAY, day + "T10:00");
            fx.attending(matchDay, 1);
            if (!day.endsWith("06")) {
                fx.attending(matchDay, 2);
            }
        }
        assertThat(people(PresenceRules.earned(fx.team(), NEXT_SEASON), Achievement.MATCH_DAYS), contains(1L));

        TeamFx few = new TeamFx().players(1);
        few.attending(few.event(EventType.MATCH_DAY, "2026-10-04T10:00"), 1);
        assertThat(people(PresenceRules.earned(few.team(), NEXT_SEASON), Achievement.MATCH_DAYS), empty());
    }

    @Test
    void err27BackAfterAPause() {
        TeamFx fx = new TeamFx().players(1, 2, 3, 4, 5);
        List<Ev> events = practices(fx, 12);
        Ev first = events.get(0);
        Ev back = events.get(10);
        // Everybody is at the first practice and again at the eleventh, five weeks later
        for (int person = 1; person <= 5; person++) {
            fx.attending(first, person).attending(back, person);
        }
        fx.absence(1, AbsenceReason.INJURY, "2026-11-05", "2026-12-05", "2026-11-04")
                .absence(2, AbsenceReason.VACATION, "2026-11-10", "2026-11-20", "2026-10-01")
                .absence(3, AbsenceReason.OTHER, "2026-11-10", "2026-11-20", "2026-10-01");
        // 5 was at a practice in between: no pause
        fx.attending(events.get(5), 5);
        List<Earned> earned = PresenceRules.earned(fx.team(), at("2027-01-10T06:00"));
        String period = Periods.event(back.id());
        assertThat(who(earned, Achievement.COMEBACK), contains("1 " + period));
        assertThat(who(earned, Achievement.HOLIDAY_RETURN), contains("2 " + period));
        // 3 was away for another reason: nothing. 4 said nothing: the «Löli»
        assertThat(who(earned, Achievement.GHOST_RETURN), contains("4 " + period));
    }

    @Test
    void err27AShortPauseIsNoPause() {
        TeamFx fx = new TeamFx().players(1);
        List<Ev> events = practices(fx, 6);
        fx.attending(events.get(0), 1).attending(events.get(5), 1);
        List<Earned> earned = PresenceRules.earned(fx.team(), at("2027-01-10T06:00"));
        assertThat(people(earned, Achievement.GHOST_RETURN), empty());
    }

    @Test
    void aFullHouseAndAHardCore() {
        TeamFx fx = new TeamFx().players(1, 2, 3, 4, 5, 6, 7).member(8, TeamRole.COACH, "2026-07-01", false);
        Ev full = fx.practice("2026-11-03T19:00");
        Ev thin = fx.practice("2026-11-05T19:00");
        Ev notQuite = fx.practice("2026-11-10T19:00");
        fx.attending(full, 1, 2, 3, 4, 5, 6, 8).away(full, 7, AbsenceReason.VACATION)
                .attending(thin, 1, 2).answer(thin, ResponseStatus.DECLINED, 3, 4, 5, 6, 7, 8)
                .attending(notQuite, 1, 2, 3, 4, 5, 6).answer(notQuite, ResponseStatus.DECLINED, 7);
        // Only one there, or somebody without an answer: no hard core
        Ev alone = fx.practice("2026-11-12T19:00");
        Ev unanswered = fx.practice("2026-11-17T19:00");
        fx.attending(alone, 1).answer(alone, ResponseStatus.DECLINED, 2, 3, 4, 5, 6, 7, 8)
                .attending(unanswered, 1, 2).answer(unanswered, ResponseStatus.DECLINED, 3, 4, 5, 6, 7);
        List<Earned> earned = PresenceRules.earned(fx.team(), NOW);
        // The coach was there and gets it too; who was away with notice does not stand in the way
        assertThat(who(earned, Achievement.FULL_HOUSE), contains("1 2026-W45", "2 2026-W45", "3 2026-W45",
                "4 2026-W45", "5 2026-W45", "6 2026-W45", "8 2026-W45"));
        assertThat(who(earned, Achievement.HARD_CORE),
                contains("1 " + Periods.event(thin.id()), "2 " + Periods.event(thin.id())));
    }

    @Test
    void aSmallTeamHasNoFullHouseAndNoHardCore() {
        TeamFx fx = new TeamFx().players(1, 2, 3);
        fx.attending(fx.practice("2026-11-03T19:00"), 1, 2, 3);
        List<Earned> earned = PresenceRules.earned(fx.team(), NOW);
        assertThat(people(earned, Achievement.FULL_HOUSE), empty());
        assertThat(people(earned, Achievement.HARD_CORE), empty());
        assertThat(earned.stream().map(Earned::achievement).toList(), not(hasItem(Achievement.MONTH_ALL)));
    }
}
