package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuNotFound;
import ch.stvbero.platform.swissunihockey.SuUnavailable;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.annotation.PreDestroy;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.jboss.logging.Logger;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Function;
import java.util.function.Supplier;

/**
 * Keeps what swiss unihockey delivered for the team analysis (SUH-17, table {@code su_cache}), so that the free
 * interface is asked as rarely as possible. A value that is still fresh is taken from the store; otherwise swiss
 * unihockey is asked, a few requests at a time, and the answer is stored. If swiss unihockey is not reachable, the
 * value stored earlier is used, however old (SUH-09); without one the value is missing.
 * <p>
 * The requests run outside of a database transaction: reading and storing each have a short one of their own.
 */
@ApplicationScoped
public class SuStore {

    private static final Logger LOG = Logger.getLogger(SuStore.class);

    /** How many requests to swiss unihockey run at the same time. */
    private static final int PARALLEL = 4;

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    @Inject
    ObjectMapper json;

    private final ExecutorService requests = Executors.newFixedThreadPool(PARALLEL, runnable -> {
        Thread thread = new Thread(runnable, "su-analysis");
        thread.setDaemon(true);
        return thread;
    });

    @PreDestroy
    void stop() {
        requests.shutdownNow();
    }

    /**
     * What was asked for.
     *
     * @param values   by key; a key is missing if swiss unihockey was not reachable and nothing was stored
     * @param loadedAt when swiss unihockey delivered each value, by key
     * @param notFound the keys swiss unihockey answered with «not found» ({@link SuNotFound}): an answer, so they
     *                 do not make the result incomplete
     * @param complete {@code false} if swiss unihockey was not reachable for at least one key
     */
    public record Loaded<T>(Map<String, T> values, Map<String, Instant> loadedAt, Set<String> notFound,
                            boolean complete) {

        /** The only value asked for, or {@code null}. */
        public T value() {
            return values.values().stream().findFirst().orElse(null);
        }
    }

    /**
     * @param fetch how to ask swiss unihockey, by key
     * @param fresh how long a stored value counts as fresh
     */
    public <T> Loaded<T> load(Map<String, Supplier<T>> fetch, TypeReference<T> type, Function<T, Duration> fresh) {
        if (fetch.isEmpty()) {
            return new Loaded<>(Map.of(), Map.of(), Set.of(), true);
        }
        Instant now = clock.now();
        Map<String, Entry> stored = QuarkusTransaction.requiringNew().call(() -> stored(new ArrayList<>(fetch.keySet())));
        Map<String, T> values = new LinkedHashMap<>();
        Map<String, Instant> loadedAt = new HashMap<>();
        Map<String, CompletableFuture<T>> asked = new LinkedHashMap<>();
        for (Map.Entry<String, Supplier<T>> entry : fetch.entrySet()) {
            Entry known = stored.get(entry.getKey());
            T value = known == null ? null : read(known.payload(), type);
            if (value != null) {
                values.put(entry.getKey(), value);
                loadedAt.put(entry.getKey(), known.loadedAt());
                if (known.loadedAt().plus(fresh.apply(value)).isAfter(now)) {
                    continue;
                }
            }
            Supplier<T> supplier = entry.getValue();
            asked.put(entry.getKey(), CompletableFuture.supplyAsync(supplier, requests));
        }
        boolean complete = true;
        Set<String> notFound = new HashSet<>();
        Map<String, String> loaded = new LinkedHashMap<>();
        for (Map.Entry<String, CompletableFuture<T>> entry : asked.entrySet()) {
            try {
                T value = entry.getValue().join();
                values.put(entry.getKey(), value);
                loadedAt.put(entry.getKey(), now);
                loaded.put(entry.getKey(), json.writeValueAsString(value));
            } catch (JsonProcessingException e) {
                throw new IllegalStateException("swiss unihockey data not writable", e);
            } catch (RuntimeException e) {
                Throwable cause = e instanceof SuUnavailable ? e : e.getCause();
                if (!(cause instanceof SuUnavailable)) {
                    throw e;
                }
                if (cause instanceof SuNotFound) {
                    notFound.add(entry.getKey());
                    continue;
                }
                // The value stored earlier stays (SUH-09)
                complete = false;
                LOG.warnf("swiss unihockey: %s not loaded: %s", entry.getKey(), cause.getMessage());
            }
        }
        if (!loaded.isEmpty()) {
            QuarkusTransaction.requiringNew().run(() -> store(loaded, now));
        }
        return new Loaded<>(values, loadedAt, notFound, complete);
    }

    private record Entry(String payload, Instant loadedAt) {
    }

    private Map<String, Entry> stored(List<String> keys) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                        "select cache_key, payload, loaded_at from su_cache where cache_key in (:keys)")
                .setParameter("keys", keys)
                .getResultList();
        Map<String, Entry> entries = new HashMap<>();
        rows.forEach(row -> entries.put((String) row[0], new Entry((String) row[1], instant(row[2]))));
        return entries;
    }

    private void store(Map<String, String> payloads, Instant loadedAt) {
        // Two people can open the same analysis at the same time: the later answer wins.
        payloads.forEach((key, payload) -> em.createNativeQuery("""
                        insert into su_cache (cache_key, payload, loaded_at) values (:key, :payload, :loadedAt)
                        on conflict (cache_key) do update set payload = excluded.payload, loaded_at = excluded.loaded_at""")
                .setParameter("key", key)
                .setParameter("payload", payload)
                .setParameter("loadedAt", Timestamp.from(loadedAt))
                .executeUpdate());
    }

    private static Instant instant(Object value) {
        if (value instanceof Instant instant) {
            return instant;
        }
        if (value instanceof java.time.OffsetDateTime time) {
            return time.toInstant();
        }
        return ((Timestamp) value).toInstant();
    }

    /** A stored value that can no longer be read counts as not stored. */
    private <T> T read(String payload, TypeReference<T> type) {
        try {
            return json.readValue(payload, type);
        } catch (JsonProcessingException e) {
            return null;
        }
    }
}
