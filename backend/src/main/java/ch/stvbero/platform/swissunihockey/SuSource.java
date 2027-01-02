package ch.stvbero.platform.swissunihockey;

import ch.stvbero.platform.core.mode.Simulation;
import ch.stvbero.platform.swissunihockey.mock.SuMock;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Instance;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.util.List;
import java.util.Optional;

/**
 * The source the app asks (SUH-01, E-275):
 * <ul>
 *   <li>the simulator while the app simulates ({@link Simulation}: the test data set);</li>
 *   <li>otherwise, with test support (club data set), the mock: no requests to swiss unihockey. With
 *       {@code stv.swiss-unihockey.live=true} ({@code STV_SU_LIVE}) the real API instead;</li>
 *   <li>in production always the real API: simulator and mock do not exist there, and the setting changes nothing.</li>
 * </ul>
 */
@ApplicationScoped
public class SuSource implements SwissUnihockeySource {

    @Inject
    Simulation simulation;

    @Inject
    SuApiSource api;

    @Inject
    Instance<SuSimulator> simulator;

    @Inject
    Instance<SuMock> mock;

    /** Real requests in an environment with test support. An empty variable counts as not set. */
    @ConfigProperty(name = "stv.swiss-unihockey.live")
    Optional<Boolean> live;

    /** Where the data of swiss unihockey comes from. */
    @Schema(name = "SuSourceKind")
    public enum Kind {
        SIMULATOR, MOCK, LIVE
    }

    /** Which source is in use right now. */
    public Kind kind() {
        if (simulation.on() && simulator.isResolvable()) {
            return Kind.SIMULATOR;
        }
        return mock.isResolvable() && !live.orElse(false) ? Kind.MOCK : Kind.LIVE;
    }

    /** The source in use right now. */
    public SwissUnihockeySource current() {
        return switch (kind()) {
            case SIMULATOR -> simulator.get();
            case MOCK -> mock.get();
            case LIVE -> api;
        };
    }

    @Override
    public List<SuMatch> matches(int suTeamId, int season) {
        return current().matches(suTeamId, season);
    }

    @Override
    public SuLeague league(int suTeamId, int season) {
        return current().league(suTeamId, season);
    }

    @Override
    public SuLeague league(int suTeamId, int season, List<SuMatch> matches) {
        return current().league(suTeamId, season, matches);
    }

    @Override
    public List<SuClubTeam> clubTeams(int season) {
        return current().clubTeams(season);
    }

    @Override
    public SuMatchReport report(int suMatchId) {
        return current().report(suMatchId);
    }

    @Override
    public SuLineup lineup(int suMatchId, boolean home) {
        return current().lineup(suMatchId, home);
    }

    @Override
    public String competition(int suMatchId) {
        return current().competition(suMatchId);
    }

    @Override
    public List<SuEncounter> encounters(int suMatchId) {
        return current().encounters(suMatchId);
    }

    @Override
    public List<SuSeasonRecord> history(int suTeamId) {
        return current().history(suTeamId);
    }
}
