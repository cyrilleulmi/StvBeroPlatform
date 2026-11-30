package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SwissUnihockeySource;
import ch.stvbero.platform.swissunihockey.analysis.AnalysisRules.TeamMatch;
import ch.stvbero.platform.swissunihockey.analysis.TimeSpan.Span;
import com.fasterxml.jackson.core.type.TypeReference;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/**
 * The matches a team analysis works on (SUH-17): the ones of the current season and, as far as the time span needs
 * them, the match lists of the seasons before; on request without the cup matches (E-201). The match list does not
 * say which competition a match belongs to, so each played match is asked for it once and the answer is kept.
 */
@ApplicationScoped
class AnalysisMatches {

    /** The match list of a season that is over does not change any more. */
    static final Duration EARLIER_SEASON_FRESH = Duration.ofDays(30);

    /** The competition of a match never changes: kept for the season. */
    static final Duration COMPETITION_FRESH = Duration.ofDays(400);

    /** swiss unihockey named none: asked again later. */
    static final Duration NO_COMPETITION_FRESH = Duration.ofHours(12);

    private static final TypeReference<List<SuMatch>> MATCHES = new TypeReference<>() {
    };
    private static final TypeReference<String> COMPETITION = new TypeReference<>() {
    };

    @Inject
    SwissUnihockeySource source;

    @Inject
    SuStore store;

    /**
     * The matches of a team over the loaded seasons.
     *
     * @param complete whether swiss unihockey delivered everything that was asked
     */
    record Matches(List<TeamMatch> all, boolean complete) {
    }

    /**
     * The matches of a team, the current season first, then the seasons before, the latest first. A season without
     * matches ends the search.
     *
     * @param knownName the team as written in the table, or {@code null}
     * @param current   the matches of the current season
     * @param withCup   {@code false}: the played cup matches are left out, also when counting how far back to go
     */
    Matches load(int suTeamId, String knownName, List<SuMatch> current, Span span, int season, boolean withCup) {
        boolean[] complete = {true};
        List<TeamMatch> all = new ArrayList<>(
                kept(AnalysisRules.teamMatches(current, knownName), withCup, complete));
        int loaded = 1;
        while (TimeSpan.earlierNeeded(span, TimeSpan.playedCount(all), loaded)) {
            int earlier = season - loaded;
            SuStore.Loaded<List<SuMatch>> list = store.load(
                    Map.of("matches:" + suTeamId + ":" + earlier, () -> source.matches(suTeamId, earlier)), MATCHES,
                    value -> EARLIER_SEASON_FRESH);
            complete[0] &= list.complete();
            if (list.value() == null || list.value().isEmpty()) {
                break;
            }
            all.addAll(kept(AnalysisRules.teamMatches(list.value(), knownName), withCup, complete));
            loaded++;
        }
        return new Matches(all, complete[0]);
    }

    /**
     * The matches without the played cup matches, if those are not wanted. A match whose competition swiss unihockey
     * does not deliver stays, and the analysis says that a part is missing.
     */
    private List<TeamMatch> kept(List<TeamMatch> matches, boolean withCup, boolean[] complete) {
        if (withCup) {
            return matches;
        }
        Map<String, Supplier<String>> requests = new LinkedHashMap<>();
        for (TeamMatch match : matches) {
            if (AnalysisRules.played(match) != null) {
                int id = match.match().suMatchId();
                requests.putIfAbsent("competition:" + id, () -> source.competition(id));
            }
        }
        if (requests.isEmpty()) {
            return matches;
        }
        SuStore.Loaded<String> loaded = store.load(requests, COMPETITION,
                name -> name.isBlank() ? NO_COMPETITION_FRESH : COMPETITION_FRESH);
        complete[0] &= loaded.complete();
        return matches.stream()
                .filter(m -> !AnalysisRules.cup(loaded.values().get("competition:" + m.match().suMatchId())))
                .toList();
    }
}
