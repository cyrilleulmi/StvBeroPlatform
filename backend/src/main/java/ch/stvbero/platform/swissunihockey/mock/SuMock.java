package ch.stvbero.platform.swissunihockey.mock;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuClubTeam;
import ch.stvbero.platform.swissunihockey.SuEncounter;
import ch.stvbero.platform.swissunihockey.SuLeague;
import ch.stvbero.platform.swissunihockey.SuLineup;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SuSeasonRecord;
import ch.stvbero.platform.swissunihockey.SwissUnihockeySource;
import io.quarkus.arc.properties.IfBuildProperty;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Typed;
import jakarta.inject.Inject;

import java.util.List;

/**
 * swiss unihockey for the club data set, without asking swiss unihockey (E-275): believable leagues for the ten teams
 * of the club that follow the running clock ({@link MockWorld}). {@code SuSource} uses it in {@code dev} and in the
 * hosted test environments unless {@code STV_SU_LIVE=true}. It is a part of the test support, so it does not exist in
 * production. The test data set has its own simulator with a fixed world ({@code SuSimulator}).
 */
@ApplicationScoped
@Typed(SuMock.class)
@IfBuildProperty(name = "stv.test-support", stringValue = "true")
public class SuMock implements SwissUnihockeySource {

    @Inject
    BackendClock clock;

    /** Is this a match of the mock? Its IDs lie far above those of swiss unihockey. */
    public static boolean isMockMatch(int suMatchId) {
        return MockSeason.isMockId(suMatchId);
    }

    @Override
    public List<SuMatch> matches(int suTeamId, int season) {
        return MockWorld.matches(suTeamId, season, clock.now());
    }

    @Override
    public SuLeague league(int suTeamId, int season) {
        return MockWorld.league(suTeamId, season, clock.now());
    }

    @Override
    public List<SuClubTeam> clubTeams(int season) {
        return MockWorld.clubTeams();
    }

    @Override
    public SuMatchReport report(int suMatchId) {
        return MockWorld.report(suMatchId, clock.now());
    }

    @Override
    public SuLineup lineup(int suMatchId, boolean home) {
        return MockWorld.lineup(suMatchId, home, clock.now());
    }

    @Override
    public String competition(int suMatchId) {
        return MockWorld.competition(suMatchId, clock.now());
    }

    @Override
    public List<SuEncounter> encounters(int suMatchId) {
        return MockWorld.encounters(suMatchId, clock.now());
    }

    @Override
    public List<SuSeasonRecord> history(int suTeamId) {
        return MockWorld.history(suTeamId, clock.now());
    }
}
