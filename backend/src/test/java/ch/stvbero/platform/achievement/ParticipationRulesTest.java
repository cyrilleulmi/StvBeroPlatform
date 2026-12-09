package ch.stvbero.platform.achievement;

import org.junit.jupiter.api.Test;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.equalTo;

/** Who takes part in the achievements (ERR-78, ERR-79). */
class ParticipationRulesTest {

    @Test
    void err79APersonTakesPartWhileTheClubSheAndOneOfHerTeamsDo() {
        assertThat(Participation.takesPart(true, true, 1, 1), equalTo(true));
        // In two teams, one of them is off: she still takes part
        assertThat(Participation.takesPart(true, true, 2, 1), equalTo(true));
        // Every team of hers is off (ERR-78)
        assertThat(Participation.takesPart(true, true, 2, 0), equalTo(false));
        // In no team at all, e.g. an admin: what belongs to the club is hers
        assertThat(Participation.takesPart(true, true, 0, 0), equalTo(true));
        // She switched it off herself
        assertThat(Participation.takesPart(true, false, 1, 1), equalTo(false));
        // The club has achievements off (ERR-01)
        assertThat(Participation.takesPart(false, true, 1, 1), equalTo(false));
    }
}
