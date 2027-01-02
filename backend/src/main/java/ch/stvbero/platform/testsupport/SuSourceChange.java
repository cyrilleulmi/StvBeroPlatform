package ch.stvbero.platform.testsupport;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.mode.Simulation;
import ch.stvbero.platform.swissunihockey.SuSource;
import ch.stvbero.platform.swissunihockey.mock.SuMock;
import io.quarkus.arc.properties.IfBuildProperty;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.runtime.StartupEvent;
import jakarta.annotation.Priority;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import jakarta.interceptor.Interceptor;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.jboss.logging.Logger;

import java.util.ArrayList;
import java.util.List;

/**
 * A test environment that keeps its database can change between the mock and the real swiss unihockey from one start
 * to the next (E-275). The two share no match: the next sync would mark every match day of the other source «nicht mehr
 * vorhanden» and put the new ones beside them. So at the start the imported matches of the other source are removed
 * with their match days, what swiss unihockey answered is forgotten, and the matches of the source in use are loaded.
 * <p>
 * Entered by hand stays: match days without a match from swiss unihockey, and those with a match somebody added. Only
 * with test support; production has one source and never gets here.
 */
@ApplicationScoped
@IfBuildProperty(name = "stv.test-support", stringValue = "true")
public class SuSourceChange {

    private static final Logger LOG = Logger.getLogger(SuSourceChange.class);

    /** Entry of {@code su_cache} that says which source the data of the database comes from. */
    private static final String MARKER = "source";

    /** After {@link DataSets}, which decides about the data set. */
    private static final int AFTER_DATA_SETS = Interceptor.Priority.APPLICATION + 1000;

    @Inject
    SuSource source;

    @Inject
    Simulation simulation;

    @Inject
    ClubLoader loader;

    @Inject
    BackendClock clock;

    @Inject
    EntityManager em;

    void onStart(@Observes @Priority(AFTER_DATA_SETS) StartupEvent event) {
        if (!simulation.on() && adopt()) {
            loader.start();
        }
    }

    /** @return {@code true} if the database held data of the other source, which is gone now */
    boolean adopt() {
        return QuarkusTransaction.requiringNew().call(() -> {
            String now = source.kind().name();
            @SuppressWarnings("unchecked")
            List<String> before = em.createNativeQuery("select payload from su_cache where cache_key = ?")
                    .setParameter(1, MARKER).getResultList();
            if (before.contains(now)) {
                return false;
            }
            boolean imported = !imported().isEmpty();
            boolean removed = removeForeignMatches(source.kind());
            if (!removed && before.isEmpty() && (imported || source.kind() == SuSource.Kind.LIVE)) {
                // No note yet, but everything imported is from this source, e.g. real data from before the mock
                mark();
                return false;
            }
            sql("delete from su_cache");
            sql("delete from league_snapshot");
            mark();
            return true;
        });
    }

    /** Notes where the data that is loaded now comes from. Needs a transaction. */
    void mark() {
        sql("""
                insert into su_cache (cache_key, payload, loaded_at) values (?, ?, ?)
                on conflict (cache_key) do update set payload = excluded.payload, loaded_at = excluded.loaded_at""",
                MARKER, source.kind().name(), clock.now());
    }

    /** The match IDs of all imported matches, without the invented one of the warnings. */
    @SuppressWarnings("unchecked")
    private List<Integer> imported() {
        return em.createNativeQuery("select su_match_id from match where su_match_id is not null and su_match_id <> ?")
                .setParameter(1, ClubLoader.INVENTED_MATCH).getResultList();
    }

    private boolean removeForeignMatches(SuSource.Kind kind) {
        List<Integer> foreign = imported().stream()
                .filter(id -> SuMock.isMockMatch(id) != (kind == SuSource.Kind.MOCK)).toList();
        if (foreign.isEmpty()) {
            return false;
        }
        // The invented match of the warnings lies on a match day of the other source
        List<Integer> gone = new ArrayList<>(foreign);
        gone.add(ClubLoader.INVENTED_MATCH);
        int days = em.createNativeQuery("""
                        delete from event e where exists (
                                select 1 from match m where m.event_id = e.id and m.su_match_id in (:gone))
                            and not exists (
                                select 1 from match m where m.event_id = e.id
                                    and (m.su_match_id is null or m.su_match_id not in (:gone)))""")
                .setParameter("gone", gone).executeUpdate();
        em.createNativeQuery("delete from match where su_match_id in (:gone)").setParameter("gone", gone)
                .executeUpdate();
        LOG.warnf("swiss unihockey is now %s: %d imported matches of the other source removed, with %d match days and "
                + "what belonged to them", kind, foreign.size(), days);
        return true;
    }

    private void sql(String statement, Object... parameters) {
        Query query = em.createNativeQuery(statement);
        for (int i = 0; i < parameters.length; i++) {
            query.setParameter(i + 1, parameters[i]);
        }
        query.executeUpdate();
    }
}
