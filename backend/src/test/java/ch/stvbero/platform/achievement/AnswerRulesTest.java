package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.Facts.Ev;
import ch.stvbero.platform.attendance.absence.AbsenceReason;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.attendance.event.ResponseStatus;
import ch.stvbero.platform.core.team.TeamRole;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static ch.stvbero.platform.achievement.TeamFx.at;
import static ch.stvbero.platform.achievement.TeamFx.people;
import static ch.stvbero.platform.achievement.TeamFx.who;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;

/** ERR-24: what a team earns with its answers. */
class AnswerRulesTest {

    private static final Instant NOW = at("2026-11-30T06:00");

    /** Practices on consecutive days from 2 November 2026, each with its deadline the day before. */
    private static List<Ev> practices(TeamFx fx, int count) {
        List<Ev> events = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            events.add(fx.practice(LocalDate.of(2026, 11, 2).plusDays(i) + "T19:00"));
        }
        return events;
    }

    @Test
    void firstIsWhoeverAnsweredHerselfFirst() {
        TeamFx fx = new TeamFx().players(1, 2, 3);
        Ev event = fx.practice("2026-11-10T19:00");
        fx.answerAt(event, 1, ResponseStatus.ATTENDING, at("2026-11-05T12:00"))
                .answerAt(event, 2, ResponseStatus.DECLINED, at("2026-11-04T08:00"))
                // Entered by a coach and by an absence: earlier, but not answered herself
                .answerAt(event, 3, ResponseStatus.ATTENDING, at("2026-11-01T08:00")).byCoach(event, 3);
        assertThat(who(AnswerRules.first(fx.team()), Achievement.FIRST), contains("2 2026-W45"));

        fx.away(event, 3, AbsenceReason.VACATION);
        assertThat(who(AnswerRules.first(fx.team()), Achievement.FIRST), contains("2 2026-W45"));
    }

    @Test
    void firstIsSharedAtTheSameMomentAndNeedsATeam() {
        TeamFx fx = new TeamFx().players(1, 2);
        Ev event = fx.practice("2026-11-10T19:00");
        Ev voluntary = fx.event(EventType.PRACTICE, "2026-11-11T19:00", true, false, false);
        Instant moment = at("2026-11-04T08:00");
        fx.answerAt(event, 1, ResponseStatus.ATTENDING, moment).answerAt(event, 2, ResponseStatus.MAYBE, moment)
                .answerAt(voluntary, 1, ResponseStatus.ATTENDING, moment);
        assertThat(people(AnswerRules.first(fx.team()), Achievement.FIRST), contains(1L, 2L));

        TeamFx alone = new TeamFx().players(1);
        alone.answerAt(alone.practice("2026-11-10T19:00"), 1, ResponseStatus.ATTENDING, moment);
        assertThat(AnswerRules.first(alone.team()), empty());
    }

    @Test
    void firstCountsOnlyWhoWasInTheTeam() {
        TeamFx fx = new TeamFx().players(1).member(2, TeamRole.PLAYER, "2026-11-20", false);
        Ev event = fx.practice("2026-11-10T19:00");
        fx.answerAt(event, 2, ResponseStatus.ATTENDING, at("2026-11-01T08:00"))
                .answerAt(event, 1, ResponseStatus.ATTENDING, at("2026-11-05T08:00"));
        assertThat(people(AnswerRules.first(fx.team()), Achievement.FIRST), contains(1L));
    }

    @Test
    void dueAreTheEventsExpectedAtWhoseDeadlineHasPassed() {
        TeamFx fx = new TeamFx().players(1).member(2, TeamRole.PLAYER, "2026-11-12", false);
        Ev past = fx.practice("2026-11-10T19:00");
        Ev later = fx.practice("2026-11-17T19:00");
        fx.event(EventType.PRACTICE, "2026-11-11T19:00", true, false, false);
        fx.practice("2026-12-08T19:00");
        assertThat(AnswerRules.due(fx.team(), fx.members.get(0), NOW), contains(past, later));
        assertThat(AnswerRules.due(fx.team(), fx.members.get(1), NOW), contains(later));
    }

    @Test
    void aStreakBeginsAgainAfterItIsComplete() {
        TeamFx fx = new TeamFx();
        List<Ev> events = practices(fx, 7);
        assertThat(AnswerRules.streaks(events, e -> true, 3), contains(events.get(2), events.get(5)));
        assertThat(AnswerRules.streaks(events, e -> e != events.get(1), 3), contains(events.get(4)));
        assertThat(AnswerRules.streaks(events, e -> false, 3), empty());
    }

    @Test
    void lastIsWhoAnsweredAfterEverybodyElse() {
        TeamFx fx = new TeamFx().players(1, 2, 3);
        Ev event = fx.practice("2026-11-10T19:00");
        fx.answerAt(event, 1, ResponseStatus.ATTENDING, at("2026-11-08T12:00"))
                .answerAt(event, 2, ResponseStatus.ATTENDING, at("2026-11-07T12:00"));
        // Only two answers say nothing
        assertThat(AnswerRules.last(fx.team(), event, fx.members.get(0)), equalTo(false));
        fx.answerAt(event, 3, ResponseStatus.DECLINED, at("2026-11-06T12:00"));
        assertThat(AnswerRules.last(fx.team(), event, fx.members.get(0)), equalTo(true));
        assertThat(AnswerRules.last(fx.team(), event, fx.members.get(1)), equalTo(false));
    }

    @Test
    void lastIsAlsoWhoIsTheOnlyOneWithoutAnAnswer() {
        TeamFx fx = new TeamFx().players(1, 2, 3, 4);
        Ev event = fx.practice("2026-11-10T19:00");
        fx.attending(event, 2, 3, 4);
        assertThat(AnswerRules.last(fx.team(), event, fx.members.get(0)), equalTo(true));
        // Someone else has not answered either
        assertThat(AnswerRules.last(fx.team(), event, fx.members.get(1)), equalTo(false));

        TeamFx alone = new TeamFx().players(1);
        assertThat(AnswerRules.last(alone.team(), alone.practice("2026-11-10T19:00"), alone.members.get(0)),
                equalTo(false));
    }

    @Test
    void fiveTimesLastInARowIsALoeliOfTheMonth() {
        TeamFx fx = new TeamFx().players(1, 2, 3, 4);
        for (Ev event : practices(fx, 5)) {
            fx.attending(event, 2, 3, 4);
        }
        assertThat(who(AnswerRules.earned(fx.team(), NOW), Achievement.LAST_ONE), contains("1 2026-11"));
    }

    @Test
    void fiveRemindersInARowAndTenMissedDeadlines() {
        TeamFx fx = new TeamFx().players(1, 2);
        List<Ev> events = practices(fx, 10);
        for (int i = 0; i < events.size(); i++) {
            // 1 never answers; 2 answers every time, after the reminder for the first five
            fx.answerAt(events.get(i), 2, ResponseStatus.ATTENDING, events.get(i).deadline().minus(Duration.ofHours(1)));
            if (i < 5) {
                fx.reminded(events.get(i), 2);
            }
        }
        List<Earned> earned = AnswerRules.earned(fx.team(), NOW);
        String season = Periods.season(TeamFx.SEASON.id());
        assertThat(who(earned, Achievement.REMINDER_SUB), contains("2 " + season));
        assertThat(who(earned, Achievement.GERMAN_RAIL), contains("1 " + season));
    }

    @Test
    void fourRemindersOrNineMissedDeadlinesAreNotEnough() {
        TeamFx fx = new TeamFx().players(1, 2);
        List<Ev> events = practices(fx, 9);
        for (int i = 0; i < 4; i++) {
            fx.answerAt(events.get(i), 2, ResponseStatus.ATTENDING, events.get(i).deadline()).reminded(events.get(i), 2);
        }
        List<Earned> earned = AnswerRules.earned(fx.team(), NOW);
        assertThat(who(earned, Achievement.REMINDER_SUB), empty());
        assertThat(people(earned, Achievement.GERMAN_RAIL), empty());
    }

    @Test
    void threeLateCancellationsInASeason() {
        TeamFx fx = new TeamFx().players(1, 2);
        List<Ev> events = practices(fx, 3);
        events.forEach(e -> fx.attending(e, 1, 2).late(e, 1));
        fx.late(events.get(0), 2);
        assertThat(people(AnswerRules.earned(fx.team(), NOW), Achievement.NO_SHOW), contains(1L));
    }

    @Test
    void aWeekInWhichTheWholeTeamAnsweredOnTime() {
        TeamFx fx = new TeamFx().players(1, 2, 3);
        Ev tuesday = fx.practice("2026-11-10T19:00");
        Ev thursday = fx.practice("2026-11-12T19:00");
        fx.attending(tuesday, 1, 2, 3).attending(thursday, 1, 2, 3);
        assertThat(who(AnswerRules.allAnswered(fx.team(), NOW), Achievement.ALL_ANSWERED),
                contains("1 2026-W46", "2 2026-W46", "3 2026-W46"));

        // One answer after the deadline spoils the week
        fx.answerAt(thursday, 3, ResponseStatus.ATTENDING, thursday.start());
        assertThat(AnswerRules.allAnswered(fx.team(), NOW), empty());
    }

    @Test
    void theRunningWeekAndASmallTeamGiveNothing() {
        TeamFx fx = new TeamFx().players(1, 2, 3);
        fx.attending(fx.practice("2026-12-02T19:00"), 1, 2, 3);
        assertThat(AnswerRules.allAnswered(fx.team(), NOW), empty());

        TeamFx small = new TeamFx().players(1, 2);
        small.attending(small.practice("2026-11-10T19:00"), 1, 2);
        assertThat(AnswerRules.allAnswered(small.team(), NOW), empty());
    }
}
