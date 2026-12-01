package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SuSource;
import ch.stvbero.platform.swissunihockey.analysis.SuStore;
import com.fasterxml.jackson.core.type.TypeReference;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.jboss.logging.Logger;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Supplier;

/**
 * The match reports of played matches (SUH-17), from the store the team analysis fills too. A report with goals
 * never changes; one without is asked for again for two weeks, then it stays as it is. Achievements never fail
 * because of swiss unihockey: a match without a report simply has no goals (ERR-29).
 */
@ApplicationScoped
public class MatchReports {

    private static final Logger LOG = Logger.getLogger(MatchReports.class);
    private static final TypeReference<SuMatchReport> REPORT = new TypeReference<>() {
    };
    static final Duration KEPT = Duration.ofDays(400);
    static final Duration ASKED_AGAIN_AFTER = Duration.ofHours(12);
    static final Duration STILL_FILLED_IN = Duration.ofDays(14);

    @Inject
    SuStore store;

    @Inject
    SuSource source;

    @Inject
    BackendClock clock;

    /** The reports that are known, by the number of the match. Must run outside of a database transaction. */
    public Map<Integer, SuMatchReport> load(Collection<FactsLoader.Played> played) {
        Map<Integer, SuMatchReport> reports = new HashMap<>();
        if (played.isEmpty()) {
            return reports;
        }
        Instant now = clock.now();
        Map<Integer, Instant> starts = new HashMap<>();
        Map<String, Supplier<SuMatchReport>> requests = new LinkedHashMap<>();
        for (FactsLoader.Played match : played) {
            int id = match.suMatchId();
            starts.put(id, match.start());
            requests.putIfAbsent("report:" + id, () -> source.report(id));
        }
        try {
            store.load(requests, REPORT, report -> fresh(report, starts.get(report.suMatchId()), now)).values().values()
                    .forEach(report -> reports.put(report.suMatchId(), report));
        } catch (RuntimeException e) {
            LOG.warnf("achievements: match reports not loaded: %s", e.getMessage());
        }
        return reports;
    }

    static Duration fresh(SuMatchReport report, Instant start, Instant now) {
        boolean stillFilledIn = start != null && start.plus(STILL_FILLED_IN).isAfter(now);
        return report.goals().isEmpty() && stillFilledIn ? ASKED_AGAIN_AFTER : KEPT;
    }
}
