package ch.stvbero.platform.swissunihockey.store;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SwissUnihockeySource;
import ch.stvbero.platform.swissunihockey.store.SuStore.Ask;
import ch.stvbero.platform.swissunihockey.store.SuStore.Loaded;
import ch.stvbero.platform.swissunihockey.store.SuStore.Visit;
import com.fasterxml.jackson.core.type.TypeReference;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;

/** The match reports (SUH-17), kept once for the team analysis, the scorers and the achievements (SUH-19). */
@ApplicationScoped
public class Reports {

    private static final TypeReference<SuMatchReport> REPORT = new TypeReference<>() {
    };

    @Inject
    SwissUnihockeySource source;

    @Inject
    SuStore store;

    @Inject
    BackendClock clock;

    /**
     * @param reports  by match ID; a match without a report (a forfeit) is missing
     * @param complete {@code false} if swiss unihockey did not answer for at least one of them
     */
    public record Found(Map<Integer, SuMatchReport> reports, boolean complete, boolean loading) {
    }

    /** The reports of played matches. */
    public Found load(Visit visit, Collection<SuMatch> played) {
        Map<Integer, Instant> starts = new LinkedHashMap<>();
        played.forEach(match -> starts.put(match.suMatchId(), match.startTime()));
        return load(visit, starts);
    }

    /** @param played when each match started, by match ID */
    public Found load(Visit visit, Map<Integer, Instant> played) {
        Instant now = clock.now();
        Map<String, Ask<SuMatchReport>> asks = new LinkedHashMap<>();
        played.forEach((id, start) -> asks.put("report:" + id, new Ask<>(() -> source.report(id),
                known -> FreshnessRules.reportCurrent(known.value(), known.loadedAt(), start, now))));
        Loaded<SuMatchReport> loaded = store.load(visit, REPORT, asks);
        Map<Integer, SuMatchReport> reports = new HashMap<>();
        loaded.values().values().forEach(report -> reports.put(report.suMatchId(), report));
        return new Found(reports, loaded.complete(), loaded.loading());
    }
}
