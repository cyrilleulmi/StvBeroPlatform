package ch.stvbero.platform.driver;

import ch.stvbero.platform.core.clock.BackendClock;
import io.quarkus.arc.Arc;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Works out the routes of match days in the background (E-205), so that an event list has the departure and the
 * return of every match day it shows (TER-34) without ever waiting for the routing service: the list names the
 * match days whose times it does not know yet, and the next list has them.
 * <p>
 * One match day after the other on one thread, so the routing service is asked as moderately as from a page; a
 * match day is tried at most once in {@link #AGAIN_AFTER}, whatever comes of it (no meeting point yet, service
 * down). Off where the answers must not depend on timing: tests and the E2E stacks
 * ({@code stv.routes.warm-up=false}).
 */
@ApplicationScoped
public class RouteWarmUp {

    private static final Logger LOG = Logger.getLogger(RouteWarmUp.class);

    /** A match day that was tried is left alone this long. */
    static final Duration AGAIN_AFTER = Duration.ofMinutes(10);

    /** A list asks for at most this many match days at once. */
    static final int AT_ONCE = 30;

    @ConfigProperty(name = "stv.routes.warm-up", defaultValue = "true")
    boolean enabled;

    @Inject
    BackendClock clock;

    /** When each match day was last handed to the background. */
    private final Map<UUID, Instant> tried = new ConcurrentHashMap<>();

    private final ExecutorService background = Executors.newSingleThreadExecutor(runnable -> {
        Thread thread = new Thread(runnable, "stv-route-warm-up");
        thread.setDaemon(true);
        return thread;
    });

    /** Hands these match days to the background; returns at once. */
    public void soon(Collection<UUID> matchDayIds) {
        if (!enabled) {
            return;
        }
        due(matchDayIds).forEach(id -> background.execute(() -> prepare(id)));
    }

    /** The match days that are not waiting already and were not tried a moment ago, at most {@link #AT_ONCE}. */
    java.util.List<UUID> due(Collection<UUID> matchDayIds) {
        Instant now = clock.now();
        tried.values().removeIf(at -> !at.plus(AGAIN_AFTER).isAfter(now));
        return matchDayIds.stream().distinct().limit(AT_ONCE)
                .filter(id -> tried.putIfAbsent(id, now) == null).toList();
    }

    private static void prepare(UUID eventId) {
        try {
            Arc.container().instance(TimelineService.class).get().prepare(eventId);
        } catch (RuntimeException e) {
            LOG.debugf(e, "Route of match day %s not prepared", eventId);
        }
    }
}
