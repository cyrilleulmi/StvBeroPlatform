package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.Facts.Ev;
import ch.stvbero.platform.achievement.ClubRules.Item;
import ch.stvbero.platform.attendance.absence.AbsenceReason;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.attendance.event.ResponseStatus;
import ch.stvbero.platform.core.team.TeamRole;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static ch.stvbero.platform.achievement.TeamFx.at;
import static ch.stvbero.platform.achievement.TeamFx.id;
import static ch.stvbero.platform.achievement.TeamFx.who;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;

/** ERR-11, ERR-25: the weeks of the series and what a person earns for the whole club. */
class ClubRulesTest {

    private static final UUID ME = id(1);
    private static final Instant NOW = at("2026-12-07T06:00");

    private static List<Earned> earned(TeamFx fx, Instant now) {
        return ClubRules.earned(ME, ClubRules.items(ME, List.of(fx.team())), fx.absences, now);
    }

    @Test
    void anEventOfTwoTeamsCountsOnceAndIsExpectedIfOneTeamIs() {
        TeamFx one = new TeamFx().players(1);
        Ev shared = one.event(EventType.PRACTICE, "2026-11-10T19:00", true, false, false);
        one.attending(shared, 1);
        TeamFx two = new TeamFx().players(1);
        two.events.add(new Ev(shared.id(), shared.type(), shared.start(), shared.end(), shared.deadline(), false,
                false, false));
        two.attending(shared, 1);
        Ev own = two.practice("2026-11-05T19:00");

        List<Item> items = ClubRules.items(ME, List.of(one.team(), two.team()));
        assertThat(items.stream().map(i -> i.event().id()).toList(), contains(own.id(), shared.id()));
        assertThat(items.get(1).expected(), equalTo(true));
        assertThat(items.get(1).onTime(), equalTo(true));
        // The other order of the teams gives the same
        assertThat(ClubRules.items(ME, List.of(two.team(), one.team())).get(1).expected(), equalTo(true));
        // Only invited: listed, not expected
        assertThat(ClubRules.items(ME, List.of(one.team())).get(0).expected(), equalTo(false));
        assertThat(ClubRules.items(id(9), List.of(one.team())), empty());
    }

    @Test
    void err23LightningForAnOwnAnswerWithinAnHourAfterAnAnlassWasCreated() {
        TeamFx fx = new TeamFx().players(1);
        // Created Monday 9.11. at 18:00, answered 59 minutes later: once in that week
        Ev quick = fx.created(EventType.OTHER, "2026-11-28T19:00", "2026-11-09T18:00");
        fx.answerAt(quick, 1, ResponseStatus.ATTENDING, at("2026-11-09T18:59"));
        Ev also = fx.created(EventType.OTHER, "2026-11-29T19:00", "2026-11-10T08:00");
        fx.answerAt(also, 1, ResponseStatus.DECLINED, at("2026-11-10T08:30"));
        // Too late: one minute over the hour
        Ev slow = fx.created(EventType.OTHER, "2026-12-05T19:00", "2026-11-16T18:00");
        fx.answerAt(slow, 1, ResponseStatus.ATTENDING, at("2026-11-16T19:01"));
        // Only an «Anlass»: a practice or a match day created on its own does not count
        Ev practice = fx.created(EventType.PRACTICE, "2026-12-01T19:00", "2026-11-23T18:00");
        fx.answerAt(practice, 1, ResponseStatus.ATTENDING, at("2026-11-23T18:05"));
        // Without the moment it was created (a series, swiss unihockey, before V47): nothing
        Ev series = fx.event(EventType.OTHER, "2026-12-10T19:00");
        fx.answerAt(series, 1, ResponseStatus.ATTENDING, series.start().minus(java.time.Duration.ofDays(20)));
        // A coach entered it on her behalf, or her absence answered: not her own answer
        Ev byCoach = fx.created(EventType.OTHER, "2026-12-12T19:00", "2026-11-30T18:00");
        fx.answerAt(byCoach, 1, ResponseStatus.ATTENDING, at("2026-11-30T18:10"))
                .change(byCoach, 1, a -> new Facts.Answer(a.status(), a.firstAnsweredAt(), false, null, null, true, null, null));

        // Two in the week of 9.11.: awards are stored per period, so that is one
        assertThat(earned(fx, NOW).stream().filter(e -> e.achievement() == Achievement.LIGHTNING)
                .map(Earned::period).toList(), contains("2026-W46", "2026-W46"));
    }

    @Test
    void eventsBeforeSheJoinedDoNotCount() {
        TeamFx fx = new TeamFx().member(1, TeamRole.PLAYER, "2026-11-08", false);
        fx.practice("2026-11-05T19:00");
        Ev after = fx.practice("2026-11-10T19:00");
        assertThat(ClubRules.items(ME, List.of(fx.team())).stream().map(i -> i.event().id()).toList(),
                contains(after.id()));
    }

    @Test
    void err11AWeekBelongsToTheDeadlineOfItsEvents() {
        TeamFx fx = new TeamFx().players(1);
        // Deadline Sunday 8 November for the practice of Monday 9 November: the week before
        Ev monday = fx.practice("2026-11-09T19:00");
        Ev thursday = fx.practice("2026-11-12T19:00");
        Ev invited = fx.event(EventType.PRACTICE, "2026-11-18T19:00", true, false, false);
        fx.attending(monday, 1).answerAt(thursday, 1, ResponseStatus.ATTENDING, thursday.start());
        assertThat(invited.voluntary(), equalTo(true));
        Map<LocalDate, SeriesRules.Week> weeks = ClubRules.weeks(ClubRules.items(ME, List.of(fx.team())),
                LocalDate.of(2026, 11, 2), LocalDate.of(2026, 11, 23));
        assertThat(weeks, equalTo(Map.of(LocalDate.of(2026, 11, 2), SeriesRules.Week.ON_TIME,
                LocalDate.of(2026, 11, 9), SeriesRules.Week.MISSED,
                // Only an invitation: no deadline to meet
                LocalDate.of(2026, 11, 16), SeriesRules.Week.EMPTY)));
    }

    @Test
    void everyCompleteWeekOnTimeIsABanner() {
        TeamFx fx = new TeamFx().players(1);
        fx.attending(fx.practice("2026-11-10T19:00"), 1);
        fx.practice("2026-11-17T19:00");
        fx.attending(fx.practice("2026-12-08T19:00"), 1);
        // The week of 9 November on time, the next one missed, the running one not counted yet
        assertThat(who(earned(fx, NOW), Achievement.WEEK_DONE), contains("1 2026-W46"));
        assertThat(ClubRules.earned(ME, List.of(), List.of(), NOW), empty());
    }

    @Test
    void aMonthWithoutAReminderNeedsFourDeadlines() {
        TeamFx fx = new TeamFx().players(1);
        for (String day : List.of("2026-10-06", "2026-10-13", "2026-10-20", "2026-10-27")) {
            fx.attending(fx.practice(day + "T19:00"), 1);
        }
        for (String day : List.of("2026-11-03", "2026-11-10", "2026-11-17", "2026-11-24")) {
            Ev event = fx.practice(day + "T19:00");
            fx.attending(event, 1);
            if (day.endsWith("17")) {
                fx.reminded(event, 1);
            }
        }
        // December is not over, and has too few deadlines anyway
        fx.attending(fx.practice("2026-12-03T19:00"), 1);
        assertThat(who(earned(fx, NOW), Achievement.NO_REMINDER), contains("1 2026-10"));
    }

    @Test
    void aSeasonWithoutAMissedDeadlineAndWithoutALateCancellation() {
        TeamFx fx = new TeamFx().players(1);
        for (int i = 0; i < 10; i++) {
            fx.attending(fx.practice(LocalDate.of(2026, 9, 1).plusWeeks(i) + "T19:00"), 1);
        }
        Instant nextSeason = at("2027-07-05T06:00");
        String season = Periods.season(TeamFx.SEASON.id());
        // While the season runs, nothing
        assertThat(who(earned(fx, NOW), Achievement.CLOCKWORK), empty());
        assertThat(who(earned(fx, nextSeason), Achievement.CLOCKWORK), contains("1 " + season));
        assertThat(who(earned(fx, nextSeason), Achievement.WORD_KEPT), contains("1 " + season));

        fx.late(fx.events.get(3), 1);
        fx.answers.get(fx.events.get(4).id()).clear();
        assertThat(who(earned(fx, nextSeason), Achievement.CLOCKWORK), empty());
        assertThat(who(earned(fx, nextSeason), Achievement.WORD_KEPT), empty());
    }

    @Test
    void aShortSeasonGivesNothing() {
        TeamFx fx = new TeamFx().players(1);
        fx.attending(fx.practice("2026-09-01T19:00"), 1);
        assertThat(who(earned(fx, at("2027-07-05T06:00")), Achievement.CLOCKWORK), empty());
    }

    @Test
    void theSecretsOfSpecialDays() {
        TeamFx fx = new TeamFx().players(1);
        Ev friday13 = fx.practice("2026-11-13T19:00");
        Ev santa = fx.practice("2026-12-06T10:00");
        Ev carnival = fx.event(EventType.MATCH_DAY, "2027-02-07T10:00");
        Ev otherFriday = fx.practice("2026-11-20T19:00");
        Ev missed = fx.practice("2027-08-13T19:00");
        fx.attending(friday13, 1).attending(santa, 1).attending(carnival, 1).attending(otherFriday, 1)
                .answer(missed, ResponseStatus.DECLINED, 1);
        List<Earned> earned = earned(fx, at("2027-09-01T06:00"));
        assertThat(who(earned, Achievement.FRIDAY_13), contains("1 " + Periods.event(friday13.id())));
        assertThat(who(earned, Achievement.SANTA), contains("1 2026"));
        assertThat(who(earned, Achievement.CARNIVAL), contains("1 2027"));
        // Not over yet: nothing
        assertThat(who(earned(fx, at("2026-11-13T12:00")), Achievement.FRIDAY_13), empty());
    }

    @Test
    void carnivalSundayIs49DaysBeforeEaster() {
        assertThat(ClubRules.easter(2027), equalTo(LocalDate.of(2027, 3, 28)));
        assertThat(ClubRules.easter(2026), equalTo(LocalDate.of(2026, 4, 5)));
        assertThat(ClubRules.carnivalSunday(2027), equalTo(LocalDate.of(2027, 2, 7)));
    }

    @Test
    void anAbsenceEnteredAMonthAhead() {
        TeamFx fx = new TeamFx().players(1);
        fx.absence(1, AbsenceReason.VACATION, "2027-02-01", "2027-02-07", "2026-12-01")
                .absence(1, AbsenceReason.VACATION, "2026-12-20", "2026-12-27", "2026-12-01")
                .absence(2, AbsenceReason.VACATION, "2027-02-01", "2027-02-07", "2026-11-01");
        assertThat(who(earned(fx, NOW), Achievement.PLANNER), contains("1 2026-12"));
    }
}
