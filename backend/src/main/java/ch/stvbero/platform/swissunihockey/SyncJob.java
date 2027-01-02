package ch.stvbero.platform.swissunihockey;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.swissunihockey.analysis.SuRefresh;
import ch.stvbero.platform.swissunihockey.league.LeagueService;
import ch.stvbero.platform.swissunihockey.store.MatchLists;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.jboss.logging.Logger;

import java.time.Duration;
import java.util.UUID;

/**
 * Keeps everything from swiss unihockey current in the background (SUH-03, SUH-19). Every few minutes
 * ({@code stv.swiss-unihockey.sync.cron}) {@link SuRefresh} looks whether something is due; mostly nothing is, and
 * swiss unihockey is not asked. In the {@code test} profile the scheduler is off and tests call
 * {@link SuRefresh#run()} directly.
 */
@ApplicationScoped
public class SyncJob {

    private static final Logger LOG = Logger.getLogger(SyncJob.class);

    @Inject
    SuSync sync;

    @Inject
    LeagueService league;

    @Inject
    SuRefresh refresh;

    @Inject
    BackendClock clock;

    @Scheduled(identity = "swiss-unihockey-sync", cron = "{stv.swiss-unihockey.sync.cron}",
            timeZone = "Europe/Zurich", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
    void scheduled() {
        // The test data set has a clock that stands still; whoever moves it does not expect changes by the way
        if (!clock.isFixed()) {
            refresh.run();
        }
    }

    /**
     * Loads matches and league of one team right now, e.g. after it was linked (SUH-02). Never throws: if swiss
     * unihockey cannot be reached, the link stays and the failure is noted on it (SUH-09, SUH-13).
     *
     * @return {@code true} if the matches were synced
     */
    public boolean load(UUID team) {
        boolean synced = false;
        try {
            sync.sync(team);
            synced = true;
        } catch (DomainError e) {
            LOG.warnf("Sync for team %s not possible: %s", team, e.getMessage());
        } catch (RuntimeException e) {
            LOG.errorf(e, "Sync for team %s failed", team);
        }
        try {
            // The match list has just been loaded for the sync
            league.refresh(team, synced ? MatchLists.ANY_AGE : Duration.ZERO);
        } catch (RuntimeException e) {
            LOG.warnf("League of team %s not loaded: %s", team, e.getMessage());
        }
        return synced;
    }
}
