package ch.stvbero.platform.swissunihockey;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.attendance.event.EventRules;
import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Typed;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.net.URI;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.Optional;

/**
 * The real swiss unihockey API. Address: {@code stv.swiss-unihockey.url} (default the free interface
 * {@code https://wc.swissunihockey.ch}, E-83), club: {@code stv.swiss-unihockey.club-id}. Used in
 * production; with test support only if {@code STV_SU_LIVE=true} asks for it, otherwise {@link SuSource} picks the
 * {@link SuSimulator} or the mock (E-275).
 */
@ApplicationScoped
@Typed(SuApiSource.class)
public class SuApiSource implements SwissUnihockeySource {

    @ConfigProperty(name = "stv.swiss-unihockey.url")
    URI url;

    @ConfigProperty(name = "stv.swiss-unihockey.timeout", defaultValue = "PT20S")
    Duration timeout;

    @ConfigProperty(name = "stv.swiss-unihockey.club-id")
    int clubId;

    /** Directory for cached responses (SUH-14); empty: no cache. */
    @ConfigProperty(name = "stv.swiss-unihockey.cache-dir")
    Optional<String> cacheDir;

    @ConfigProperty(name = "stv.swiss-unihockey.cache-ttl", defaultValue = "PT1H")
    Duration cacheTtl;

    @Inject
    BackendClock clock;

    private SuApi api;

    @PostConstruct
    void start() {
        api = new SuApi(url, timeout, cacheDir.filter(dir -> !dir.isBlank()).map(Path::of).orElse(null), cacheTtl);
    }

    @Override
    public List<SuMatch> matches(int suTeamId, int season) {
        return api.matches(suTeamId, season, EventRules.date(clock.now()));
    }

    @Override
    public SuLeague league(int suTeamId, int season) {
        return league(suTeamId, season, matches(suTeamId, season));
    }

    @Override
    public SuLeague league(int suTeamId, int season, List<SuMatch> matches) {
        return api.league(suTeamId, season, matches);
    }

    @Override
    public List<SuClubTeam> clubTeams(int season) {
        return api.clubTeams(clubId, season);
    }

    @Override
    public SuMatchReport report(int suMatchId) {
        return api.report(suMatchId);
    }

    @Override
    public SuLineup lineup(int suMatchId, boolean home) {
        return api.lineup(suMatchId, home);
    }

    @Override
    public String competition(int suMatchId) {
        return api.competition(suMatchId);
    }

    @Override
    public List<SuEncounter> encounters(int suMatchId) {
        return api.encounters(suMatchId, EventRules.date(clock.now()));
    }

    @Override
    public List<SuSeasonRecord> history(int suTeamId) {
        return api.history(suTeamId);
    }
}
