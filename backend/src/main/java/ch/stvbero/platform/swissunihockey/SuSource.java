package ch.stvbero.platform.swissunihockey;

import ch.stvbero.platform.core.mode.Simulation;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Instance;
import jakarta.inject.Inject;

import java.util.List;

/**
 * The source the app asks (SUH-01): the real swiss unihockey API, or the simulator while the app simulates
 * ({@link Simulation}). In production there is no simulator, so it is always the API.
 */
@ApplicationScoped
public class SuSource implements SwissUnihockeySource {

    @Inject
    Simulation simulation;

    @Inject
    SuApiSource api;

    @Inject
    Instance<SuSimulator> simulator;

    /** The source in use right now. */
    public SwissUnihockeySource current() {
        return simulation.on() && simulator.isResolvable() ? simulator.get() : api;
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
