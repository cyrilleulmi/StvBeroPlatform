package ch.stvbero.platform.swissunihockey.store;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SwissUnihockeySource;
import ch.stvbero.platform.swissunihockey.store.SuStore.Ask;
import ch.stvbero.platform.swissunihockey.store.SuStore.Known;
import ch.stvbero.platform.swissunihockey.store.SuStore.Loaded;
import ch.stvbero.platform.swissunihockey.store.SuStore.Visit;
import com.fasterxml.jackson.core.type.TypeReference;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/**
 * The match lists of the teams at swiss unihockey, each kept once for the sync, the league page, the team analysis and
 * the scorers (SUH-19).
 */
@ApplicationScoped
public class MatchLists {

    /** However old: what is stored is good enough. */
    public static final Duration ANY_AGE = Duration.ofDays(4000);

    private static final TypeReference<List<SuMatch>> MATCHES = new TypeReference<>() {
    };

    @Inject
    SwissUnihockeySource source;

    @Inject
    SuStore store;

    @Inject
    BackendClock clock;

    public static String key(int suTeamId, int season) {
        return "matches:" + suTeamId + ":" + season;
    }

    /**
     * The match list of a team, not older than {@code age}.
     *
     * @param age {@link Duration#ZERO}: swiss unihockey is asked in any case
     * @throws ch.stvbero.platform.swissunihockey.SuUnavailable if swiss unihockey has to be asked and does not deliver
     */
    public List<SuMatch> get(int suTeamId, int season, Duration age) {
        Instant now = clock.now();
        if (!age.isZero()) {
            Known<List<SuMatch>> known = known(List.of(suTeamId), season).get(suTeamId);
            if (known != null && known.value() != null && known.loadedAt().plus(age).isAfter(now)) {
                return known.value();
            }
        }
        return store.ask(key(suTeamId, season), () -> source.matches(suTeamId, season));
    }

    /** What is stored, by team ID. Asks nothing. */
    public Map<Integer, Known<List<SuMatch>>> known(Collection<Integer> suTeamIds, int season) {
        Map<String, Integer> ids = suTeamIds.stream().distinct().collect(Collectors.toMap(id -> key(id, season), id -> id));
        Map<Integer, Known<List<SuMatch>>> known = new LinkedHashMap<>();
        store.known(ids.keySet(), MATCHES).forEach((key, list) -> known.put(ids.get(key), list));
        return known;
    }

    /** The lists of several teams, by {@link #key}. */
    public Loaded<List<SuMatch>> load(Visit visit, Collection<Integer> suTeamIds, int season,
                                      Predicate<Known<List<SuMatch>>> current) {
        Map<String, Ask<List<SuMatch>>> asks = new LinkedHashMap<>();
        suTeamIds.forEach(id -> asks.put(key(id, season), new Ask<>(() -> source.matches(id, season), current)));
        return store.load(visit, MATCHES, asks);
    }
}
