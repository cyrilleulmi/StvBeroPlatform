package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.SeriesRules.State;
import ch.stvbero.platform.achievement.SeriesRules.Week;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;

/** ERR-10 to ERR-14: the series of answering on time and the enum of the achievements. */
class SeriesRulesTest {

    @Test
    void err11EighteenLevelsTake174Weeks() {
        assertThat(SeriesRules.TOP, equalTo(18));
        assertThat(SeriesRules.STEPS.stream().mapToInt(Integer::intValue).sum(), equalTo(174));
        assertThat(SeriesRules.weeksToNext(0), equalTo(1));
        assertThat(SeriesRules.weeksToNext(3), equalTo(2));
        assertThat(SeriesRules.weeksToNext(12), equalTo(20));
        assertThat(SeriesRules.weeksToNext(18), nullValue());
    }

    @Test
    void err11AWeekIsOnTimeMissedOrEmpty() {
        assertThat(SeriesRules.week(List.of()), equalTo(Week.EMPTY));
        assertThat(SeriesRules.week(List.of(true, true)), equalTo(Week.ON_TIME));
        assertThat(SeriesRules.week(List.of(true, false)), equalTo(Week.MISSED));
    }

    @Test
    void err11OnTimeWeeksClimbTheLadder() {
        State state = State.START;
        state = SeriesRules.next(state, Week.ON_TIME);
        assertThat(state, equalTo(new State(1, 0, 1, 1)));
        state = SeriesRules.next(SeriesRules.next(state, Week.ON_TIME), Week.ON_TIME);
        assertThat(state, equalTo(new State(3, 0, 3, 3)));
        // Level 4 takes two weeks
        state = SeriesRules.next(state, Week.ON_TIME);
        assertThat(state, equalTo(new State(3, 1, 3, 4)));
        assertThat(SeriesRules.next(state, Week.ON_TIME), equalTo(new State(4, 0, 4, 5)));
    }

    @Test
    void err12OnTheShortStepsAMissedWeekCostsOneLevelAndTheWayBeginsAgain() {
        assertThat(SeriesRules.next(new State(7, 3, 8, 30), Week.MISSED), equalTo(new State(6, 0, 8, 30)));
        // Level 8 is the last one whose next level takes fewer than ten weeks
        assertThat(SeriesRules.next(new State(8, 4, 8, 30), Week.MISSED), equalTo(new State(7, 0, 8, 30)));
        assertThat(SeriesRules.next(new State(0, 0, 2, 5), Week.MISSED), equalTo(new State(0, 0, 2, 5)));
    }

    @Test
    void err12OnTheLongStepsAMissedWeekCostsFiveWeeks() {
        // Enough of the way walked: the level stays
        assertThat(SeriesRules.next(new State(9, 7, 9, 40), Week.MISSED), equalTo(new State(9, 2, 9, 40)));
        assertThat(SeriesRules.next(new State(13, 5, 14, 90), Week.MISSED), equalTo(new State(13, 0, 14, 90)));
        // Fewer than five weeks walked: the rest is taken from the level below
        assertThat(SeriesRules.next(new State(9, 2, 9, 40), Week.MISSED), equalTo(new State(8, 2, 9, 40)));
        assertThat(SeriesRules.next(new State(9, 0, 9, 40), Week.MISSED), equalTo(new State(8, 0, 9, 40)));
        assertThat(SeriesRules.next(new State(10, 3, 10, 50), Week.MISSED), equalTo(new State(9, 8, 10, 50)));
        assertThat(SeriesRules.next(new State(13, 4, 13, 90), Week.MISSED), equalTo(new State(12, 19, 13, 90)));
    }

    @Test
    void err12TheTopIsHeldNotSavedUp() {
        assertThat(SeriesRules.next(new State(18, 30, 18, 300), Week.MISSED), equalTo(new State(17, 15, 18, 300)));
    }

    @Test
    void err11AWeekWithoutDeadlineChangesNothing() {
        State state = new State(7, 3, 8, 30);
        assertThat(SeriesRules.next(state, Week.EMPTY), equalTo(state));
    }

    @Test
    void err11AtTheTopTheWeeksKeepCounting() {
        assertThat(SeriesRules.next(new State(18, 4, 18, 200), Week.ON_TIME), equalTo(new State(18, 5, 18, 201)));
    }

    @Test
    void err20TheCatalogueSaysWhatDecides() {
        assertThat(Achievement.GERMAN_RAIL.secret(), equalTo(true));
        assertThat(Achievement.GERMAN_RAIL.loeli(), equalTo(true));
        assertThat(Achievement.GERMAN_RAIL.enabledByDefault(), equalTo(false));
        assertThat(Achievement.NIGHT_OWL.secret(), equalTo(true));
        assertThat(Achievement.WEEK_DONE.secret(), equalTo(false));
        assertThat(Achievement.WEEK_DONE.enabledByDefault(), equalTo(true));
        assertThat(Achievement.RESCUE.enabledByDefault(), equalTo(true));
        assertThat(Achievement.LIGHTNING.secret(), equalTo(true));
        assertThat(Achievement.LIGHTNING.computed(), equalTo(true));
        assertThat(Achievement.RESCUE.computed(), equalTo(false));
        assertThat(Achievement.WEEK_DONE.computed(), equalTo(true));
        assertThat(Achievement.TENTH_GOAL.defaultLook(Audience.ACTIVE), equalTo(0));
        assertThat(Achievement.TENTH_GOAL.defaultLook(Audience.JUNIOR), equalTo(1));
        assertThat(Achievement.FIRST.defaultLook(Audience.JUNIOR), equalTo(0));
        assertThat(Achievement.PRACTICES.stars(), equalTo(List.of(10, 25, 50, 100, 250)));
        assertThat(Achievement.PRACTICES.starsFor(9), equalTo(0));
        assertThat(Achievement.PRACTICES.starsFor(25), equalTo(2));
        assertThat(Achievement.PRACTICES.starsFor(999), equalTo(5));
        assertThat(Audience.of(true), equalTo(Audience.JUNIOR));
        assertThat(Token.LEVEL_UP.achievement, equalTo(Achievement.TOKEN_LEVEL_UP));
        assertThat(Achievement.WEEK_DONE.points(), equalTo(10));
        assertThat(Achievement.MIP.points(), equalTo(100));
        assertThat(Achievement.NO_SHOW.points(), equalTo(-20));
    }
}
