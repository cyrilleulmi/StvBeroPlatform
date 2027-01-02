package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SwissUnihockeySource;
import ch.stvbero.platform.swissunihockey.analysis.AnalysisRules.TeamMatch;
import ch.stvbero.platform.swissunihockey.analysis.TimeSpan.Span;
import ch.stvbero.platform.swissunihockey.store.FreshnessRules;
import ch.stvbero.platform.swissunihockey.store.MatchLists;
import ch.stvbero.platform.swissunihockey.store.SuStore;
import ch.stvbero.platform.swissunihockey.store.SuStore.Ask;
import ch.stvbero.platform.swissunihockey.store.SuStore.Visit;
import com.fasterxml.jackson.core.type.TypeReference;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * The matches a team analysis works on (SUH-17): the ones of the current season and, as far as the time span needs
 * them, the match lists of the seasons before; on request without the cup matches (E-201). The match list does not
 * say which competition a match belongs to, so each played match is asked for it once and the answer is kept.
 */
@ApplicationScoped
class AnalysisMatches {

    private static final TypeReference<String> COMPETITION = new TypeReference<>() {
    };

    @Inject
    SwissUnihockeySource source;

    @Inject
    SuStore store;

    @Inject
    MatchLists lists;

    @Inject
    BackendClock clock;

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
    Matches load(Visit visit, int suTeamId, String knownName, List<SuMatch> current, Span span, int season,
                 boolean withCup) {
        boolean[] complete = {true};
        Instant now = clock.now();
        List<TeamMatch> all = new ArrayList<>(
                kept(visit, AnalysisRules.teamMatches(current, knownName), withCup, complete));
        int loaded = 1;
        while (TimeSpan.earlierNeeded(span, TimeSpan.playedCount(all), loaded)) {
            int earlier = season - loaded;
            // A season that is over does not change any more
            SuStore.Loaded<List<SuMatch>> list = lists.load(visit, List.of(suTeamId), earlier, known ->
                    known.value() != null && !known.value().isEmpty()
                            ? FreshnessRules.matchesCurrent(known.value(), known.loadedAt(), now)
                            : FreshnessRules.listCurrent(List.of(), known.loadedAt(), now));
            complete[0] &= list.complete();
            if (list.value() == null || list.value().isEmpty()) {
                break;
            }
            all.addAll(kept(visit, AnalysisRules.teamMatches(list.value(), knownName), withCup, complete));
            loaded++;
        }
        return new Matches(all, complete[0]);
    }

    /**
     * The matches without the played cup matches, if those are not wanted. A match whose competition swiss unihockey
     * does not deliver stays, and the analysis says that a part is missing.
     */
    private List<TeamMatch> kept(Visit visit, List<TeamMatch> matches, boolean withCup, boolean[] complete) {
        if (withCup) {
            return matches;
        }
        Competitions competitions = competitions(visit, matches.stream()
                .filter(match -> AnalysisRules.played(match) != null).map(TeamMatch::match).toList());
        complete[0] &= competitions.complete();
        return matches.stream().filter(match -> !competitions.cup().contains(match.match().suMatchId())).toList();
    }

    /** @param cup the cup matches among the ones asked for, by match ID */
    record Competitions(Set<Integer> cup, boolean complete, boolean loading) {
    }

    /** Which of the played matches are cup matches. The competition never changes: asked for once per match. */
    Competitions competitions(Visit visit, Collection<SuMatch> played) {
        Instant now = clock.now();
        Map<String, Ask<String>> asks = new LinkedHashMap<>();
        for (SuMatch match : played) {
            asks.put(key(match), new Ask<>(() -> source.competition(match.suMatchId()),
                    known -> known.value() != null && !known.value().isBlank()
                            || FreshnessRules.emptyCurrent(known.loadedAt(), match.startTime(), now)));
        }
        SuStore.Loaded<String> loaded = store.load(visit, COMPETITION, asks);
        return new Competitions(cup(played, loaded.values()), loaded.complete(), loaded.loading());
    }

    /** The cup matches that are known to be some. Asks nothing. */
    Set<Integer> knownCup(Collection<SuMatch> played) {
        Map<String, String> names = new HashMap<>();
        store.known(played.stream().map(AnalysisMatches::key).toList(), COMPETITION)
                .forEach((key, known) -> names.put(key, known.value()));
        return cup(played, names);
    }

    private static Set<Integer> cup(Collection<SuMatch> played, Map<String, String> names) {
        return played.stream().filter(match -> AnalysisRules.cup(names.get(key(match)))).map(SuMatch::suMatchId)
                .collect(Collectors.toSet());
    }

    private static String key(SuMatch match) {
        return "competition:" + match.suMatchId();
    }
}
