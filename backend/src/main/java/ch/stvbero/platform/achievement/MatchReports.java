package ch.stvbero.platform.achievement;

import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.store.Reports;
import ch.stvbero.platform.swissunihockey.store.SuStore.Visit;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.jboss.logging.Logger;

import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * The match reports of played matches (SUH-17), from the store the team analysis and the scorers fill too; when one is
 * asked for again says {@code FreshnessRules} (SUH-19). Achievements never fail because of swiss unihockey: a match
 * without a report simply has no goals (ERR-29).
 */
@ApplicationScoped
public class MatchReports {

    private static final Logger LOG = Logger.getLogger(MatchReports.class);

    @Inject
    Reports reports;

    /** The reports that are known, by the number of the match. Must run outside of a database transaction. */
    public Map<Integer, SuMatchReport> load(Collection<FactsLoader.Played> played) {
        Map<Integer, Instant> starts = new LinkedHashMap<>();
        played.forEach(match -> starts.put(match.suMatchId(), match.start()));
        try {
            return reports.load(Visit.page(), starts).reports();
        } catch (RuntimeException e) {
            LOG.warnf("achievements: match reports not loaded: %s", e.getMessage());
            return Map.of();
        }
    }
}
