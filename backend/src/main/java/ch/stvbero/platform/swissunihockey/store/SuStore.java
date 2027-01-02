package ch.stvbero.platform.swissunihockey.store;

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
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.function.Predicate;
import java.util.function.Supplier;

/**
 * Keeps what swiss unihockey delivered (table {@code su_cache}), so that the free interface is asked as rarely as
 * possible (SUH-19). Who asks says whether a stored value is still current ({@link FreshnessRules}); only then swiss
 * unihockey is left alone.
 * <ul>
 *   <li>«There is none» ({@link SuNotFound}, e.g. the report of a forfeit) is an answer and is kept like one.</li>
 *   <li>A failure is remembered for {@link FreshnessRules#FAILED}; the value stored earlier stays (SUH-09).</li>
 *   <li>Who asks for something that is being asked for already waits for the same answer.</li>
 *   <li>A page waits no longer than its {@link Visit} allows; the requests go on and are stored for the next one.</li>
 * </ul>
 * The requests run outside of the database transaction of the caller: reading and storing have short ones of their own.
 */
@ApplicationScoped
public class SuStore {

    private static final Logger LOG = Logger.getLogger(SuStore.class);

    /** How many requests to swiss unihockey run at the same time. */
    static final int PARALLEL = 4;

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    @Inject
    ObjectMapper json;

    private final ExecutorService requests = Executors.newFixedThreadPool(PARALLEL, runnable -> {
        Thread thread = new Thread(runnable, "swiss-unihockey");
        thread.setDaemon(true);
        return thread;
    });

    /** What is being asked for right now, by key. */
    private final Map<String, CompletableFuture<Known<?>>> running = new ConcurrentHashMap<>();

    @PreDestroy
    void stop() {
        requests.shutdownNow();
    }

    /**
     * An answer of swiss unihockey.
     *
     * @param value {@code null}: swiss unihockey has none
     */
    public record Known<T>(T value, Instant loadedAt) {
    }

    /**
     * What to ask for.
     *
     * @param current whether the stored answer can be used without asking again
     */
    public record Ask<T>(Supplier<T> from, Predicate<Known<T>> current) {
    }

    /**
     * What was asked for.
     *
     * @param values   by key; missing if there is none or swiss unihockey did not answer and nothing was stored
     * @param loadedAt when swiss unihockey answered, by key
     * @param notFound the keys swiss unihockey has nothing for: an answer, so they do not make the result incomplete
     * @param complete {@code false} if swiss unihockey did not answer for at least one key
     * @param loading  whether requests go on in the background, because the time of the {@link Visit} was over
     */
    public record Loaded<T>(Map<String, T> values, Map<String, Instant> loadedAt, Set<String> notFound,
                            boolean complete, boolean loading) {

        public static <T> Loaded<T> nothing() {
            return new Loaded<>(Map.of(), Map.of(), Set.of(), true, false);
        }

        /** The only value asked for, or {@code null}. */
        public T value() {
            return values.values().stream().findFirst().orElse(null);
        }
    }

    /** The stored answers, by key. Asks nothing. */
    public <T> Map<String, Known<T>> known(Collection<String> keys, TypeReference<T> type) {
        Map<String, Known<T>> known = new LinkedHashMap<>();
        rows(keys).forEach((key, row) -> {
            Known<T> answer = row.known(json, type);
            if (answer != null) {
                known.put(key, answer);
            }
        });
        return known;
    }

    /** The answers by key: stored ones that are current, the others from swiss unihockey, as far as the visit allows. */
    public <T> Loaded<T> load(Visit visit, TypeReference<T> type, Map<String, Ask<T>> asks) {
        if (asks.isEmpty()) {
            return Loaded.nothing();
        }
        Instant now = clock.now();
        // Before the stored answers are read: what ends in between is found here or there
        Map<String, CompletableFuture<Known<?>>> already = new HashMap<>();
        asks.keySet().forEach(key -> already.computeIfAbsent(key, running::get));
        Map<String, Row> stored = rows(asks.keySet());
        Map<String, Known<T>> known = new LinkedHashMap<>();
        Map<String, CompletableFuture<Known<?>>> asked = new LinkedHashMap<>();
        boolean complete = true;
        for (Map.Entry<String, Ask<T>> entry : asks.entrySet()) {
            String key = entry.getKey();
            Row row = stored.get(key);
            Known<T> answer = row == null ? null : row.known(json, type);
            if (answer != null) {
                known.put(key, answer);
            }
            if (answer != null && entry.getValue().current().test(answer)) {
                continue;
            }
            if (already.containsKey(key)) {
                asked.put(key, already.get(key));
            } else if (row != null && FreshnessRules.failedJustNow(row.failedAt(), now)) {
                complete = false;
            } else {
                asked.put(key, start(key, () -> since(row, key, type)
                        .orElseGet(() -> fetch(visit, key, entry.getValue().from()))));
            }
        }
        boolean loading = false;
        for (Map.Entry<String, CompletableFuture<Known<?>>> entry : asked.entrySet()) {
            try {
                known.put(entry.getKey(), cast(visit.await(entry.getValue())));
            } catch (TimeoutException e) {
                loading = true;
                complete = false;
            } catch (SuUnavailable e) {
                // The answer stored earlier stays (SUH-09)
                complete = false;
            }
        }
        Map<String, T> values = new LinkedHashMap<>();
        Map<String, Instant> loadedAt = new HashMap<>();
        Set<String> none = new HashSet<>();
        known.forEach((key, answer) -> {
            loadedAt.put(key, answer.loadedAt());
            if (answer.value() == null) {
                none.add(key);
            } else {
                values.put(key, answer.value());
            }
        });
        return new Loaded<>(values, loadedAt, none, complete, loading);
    }

    /**
     * Asks swiss unihockey now, whatever is stored and however the last request ended (sync and reload by hand).
     *
     * @throws SuUnavailable if it does not answer; {@link SuNotFound} if it has none
     */
    public <T> T ask(String key, Supplier<T> from) {
        try {
            Known<T> answer = cast(Visit.unlimited().await(start(key, () -> fetch(Visit.unlimited(), key, from))));
            if (answer.value() == null) {
                throw new SuNotFound("swiss unihockey has nothing for " + key);
            }
            return answer.value();
        } catch (TimeoutException e) {
            throw new IllegalStateException("A visit without a limit does not end", e);
        }
    }

    /** Asks in the background and stores the answer, or joins the request that is running. */
    private <T> CompletableFuture<Known<?>> start(String key, Supplier<Known<T>> fetch) {
        CompletableFuture<Known<?>> mine = new CompletableFuture<>();
        CompletableFuture<Known<?>> other = running.putIfAbsent(key, mine);
        if (other != null) {
            return other;
        }
        requests.execute(() -> {
            try {
                Known<T> answer = fetch.get();
                // It is stored: whoever comes now finds it there
                running.remove(key, mine);
                mine.complete(answer);
            } catch (Throwable e) {
                running.remove(key, mine);
                mine.completeExceptionally(e);
            }
        });
        return mine;
    }

    /**
     * What another page has stored since {@code seen} was read: its request can have started and ended in between.
     *
     * @throws SuUnavailable if that request failed
     */
    private <T> Optional<Known<T>> since(Row seen, String key, TypeReference<T> type) {
        Row row = rows(List.of(key)).get(key);
        if (row == null || row.equals(seen)) {
            return Optional.empty();
        }
        if (row.failedAt() != null && (seen == null || !row.failedAt().equals(seen.failedAt()))) {
            throw new SuUnavailable("swiss unihockey just did not answer for " + key);
        }
        return Optional.ofNullable(row.known(json, type));
    }

    private <T> Known<T> fetch(Visit visit, String key, Supplier<T> from) {
        if (visit.down()) {
            // Several requests in a row had no answer: the rest of the page is not asked for any more
            save(key, null, null, clock.now());
            throw new SuUnavailable("swiss unihockey does not answer, " + key + " not asked for");
        }
        try {
            T value = from.get();
            visit.answered();
            return keep(key, value);
        } catch (SuNotFound e) {
            visit.answered();
            return keep(key, null);
        } catch (SuUnavailable e) {
            visit.failed();
            LOG.warnf("swiss unihockey: %s not loaded: %s", key, e.getMessage());
            save(key, null, null, clock.now());
            throw e;
        }
    }

    private <T> Known<T> keep(String key, T value) {
        Instant now = clock.now();
        try {
            save(key, value == null ? null : json.writeValueAsString(value), now, null);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("swiss unihockey data not writable", e);
        }
        return new Known<>(value, now);
    }

    @SuppressWarnings("unchecked")
    private static <T> Known<T> cast(Known<?> known) {
        // A key always stands for the same kind of data
        return (Known<T>) known;
    }

    // ------------------------------------------------------------------ Table su_cache

    private record Row(String payload, Instant loadedAt, Instant failedAt) {

        /** {@code null} if nothing was loaded yet, or what was stored can no longer be read. */
        <T> Known<T> known(ObjectMapper json, TypeReference<T> type) {
            if (loadedAt == null) {
                return null;
            }
            try {
                return new Known<>(payload == null ? null : json.readValue(payload, type), loadedAt);
            } catch (JsonProcessingException e) {
                return null;
            }
        }
    }

    private Map<String, Row> rows(Collection<String> keys) {
        if (keys.isEmpty()) {
            return Map.of();
        }
        return QuarkusTransaction.requiringNew().call(() -> {
            @SuppressWarnings("unchecked")
            List<Object[]> found = em.createNativeQuery(
                            "select cache_key, payload, loaded_at, failed_at from su_cache where cache_key in (:keys)")
                    .setParameter("keys", keys)
                    .getResultList();
            Map<String, Row> rows = new HashMap<>();
            found.forEach(row -> rows.put((String) row[0],
                    new Row((String) row[1], instant(row[2]), instant(row[3]))));
            return rows;
        });
    }

    /** Stores an answer ({@code loadedAt} set), or notes a failure and leaves what was loaded before. */
    private void save(String key, String payload, Instant loadedAt, Instant failedAt) {
        String update = loadedAt == null ? "failed_at = excluded.failed_at"
                : "payload = excluded.payload, loaded_at = excluded.loaded_at, failed_at = null";
        QuarkusTransaction.requiringNew().run(() -> em.createNativeQuery("""
                        insert into su_cache (cache_key, payload, loaded_at, failed_at)
                        values (:key, cast(:payload as text), cast(:loadedAt as timestamptz), cast(:failedAt as timestamptz))
                        on conflict (cache_key) do update set\s""" + update)
                .setParameter("key", key)
                .setParameter("payload", payload)
                .setParameter("loadedAt", loadedAt == null ? null : Timestamp.from(loadedAt))
                .setParameter("failedAt", failedAt == null ? null : Timestamp.from(failedAt))
                .executeUpdate());
    }

    private static Instant instant(Object value) {
        if (value == null || value instanceof Instant) {
            return (Instant) value;
        }
        if (value instanceof java.time.OffsetDateTime time) {
            return time.toInstant();
        }
        return ((Timestamp) value).toInstant();
    }

    /**
     * One page view or one run in the background: how long it waits for swiss unihockey in all, and whether swiss
     * unihockey seems to be down. Shared by everything the page loads.
     */
    public static final class Visit {

        private final long endsAt;
        private final boolean limited;
        private int failedInARow;

        private Visit(boolean limited, long endsAt) {
            this.limited = limited;
            this.endsAt = endsAt;
        }

        /** A page view: waits at most {@link FreshnessRules#PAGE} in all. */
        public static Visit page() {
            return within(FreshnessRules.PAGE);
        }

        /** Waits at most this long in all. */
        static Visit within(Duration limit) {
            return new Visit(true, System.nanoTime() + limit.toNanos());
        }

        /** A run in the background: waits for every answer. */
        public static Visit unlimited() {
            return new Visit(false, 0);
        }

        /** Whether as many requests in a row as run at the same time had no answer. */
        public synchronized boolean down() {
            return failedInARow >= PARALLEL;
        }

        synchronized void answered() {
            failedInARow = 0;
        }

        synchronized void failed() {
            failedInARow++;
        }

        private Known<?> await(CompletableFuture<Known<?>> answer) throws TimeoutException {
            try {
                return limited ? answer.get(Math.max(0, endsAt - System.nanoTime()), TimeUnit.NANOSECONDS)
                        : answer.get();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new SuUnavailable("Interrupted while waiting for swiss unihockey", e);
            } catch (ExecutionException | CompletionException e) {
                if (e.getCause() instanceof SuUnavailable unavailable) {
                    throw unavailable;
                }
                throw new IllegalStateException("swiss unihockey data not loaded", e.getCause());
            }
        }
    }
}
