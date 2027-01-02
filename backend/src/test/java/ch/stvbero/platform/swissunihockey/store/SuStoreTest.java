package ch.stvbero.platform.swissunihockey.store;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuNotFound;
import ch.stvbero.platform.swissunihockey.SuUnavailable;
import ch.stvbero.platform.swissunihockey.store.SuStore.Ask;
import ch.stvbero.platform.swissunihockey.store.SuStore.Loaded;
import ch.stvbero.platform.swissunihockey.store.SuStore.Visit;
import com.fasterxml.jackson.core.type.TypeReference;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** SUH-19: what swiss unihockey is asked for, and what is remembered. */
@QuarkusTest
class SuStoreTest {

    private static final TypeReference<String> TEXT = new TypeReference<>() {
    };

    @Inject
    SuStore store;

    @Inject
    BackendClock clock;

    private final AtomicInteger asked = new AtomicInteger();

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private Supplier<String> counted(Supplier<String> answer) {
        return () -> {
            asked.incrementAndGet();
            return answer.get();
        };
    }

    private static Supplier<String> outage() {
        return () -> {
            throw new SuUnavailable("down");
        };
    }

    private Loaded<String> load(Supplier<String> answer, boolean current) {
        return store.load(Visit.page(), TEXT, Map.of("test:1", new Ask<>(counted(answer), known -> current)));
    }

    @Test
    void noneIsAnAnswerAndIsKept() {
        Supplier<String> none = () -> {
            throw new SuNotFound("none");
        };
        for (int i = 0; i < 2; i++) {
            Loaded<String> loaded = load(none, true);
            assertTrue(loaded.complete());
            assertTrue(loaded.notFound().contains("test:1"));
        }
        assertEquals(1, asked.get());
        assertThrows(SuNotFound.class, () -> store.ask("test:1", none));
    }

    @Test
    void aFailureIsRememberedForAMomentAndTheOldValueStays() {
        assertEquals("a", load(() -> "a", true).value());
        for (int i = 0; i < 3; i++) {
            Loaded<String> loaded = load(outage(), false);
            assertEquals("a", loaded.value());
            assertFalse(loaded.complete());
        }
        assertEquals(2, asked.get());
        clock.fixAt(clock.now().plus(FreshnessRules.FAILED));
        assertEquals("b", load(() -> "b", false).value());
        assertEquals(3, asked.get());
    }

    @Test
    void askingByHandDoesNotWait() {
        load(outage(), false);
        assertEquals("b", store.ask("test:1", () -> "b"));
        assertEquals("b", load(outage(), true).value());
        assertThrows(SuUnavailable.class, () -> store.ask("test:1", outage()));
    }

    @Test
    void whoOpensTheSameAtTheSameTimeSharesTheRequest() throws Exception {
        CountDownLatch answer = new CountDownLatch(1);
        CountDownLatch started = new CountDownLatch(1);
        Supplier<String> slow = counted(() -> {
            started.countDown();
            await(answer);
            return "a";
        });
        Supplier<Loaded<String>> open = () -> store.load(Visit.page(), TEXT,
                Map.of("test:1", new Ask<>(slow, known -> true)));
        CompletableFuture<Loaded<String>> first = CompletableFuture.supplyAsync(open);
        assertTrue(started.await(10, TimeUnit.SECONDS));
        CompletableFuture<Loaded<String>> second = CompletableFuture.supplyAsync(open);
        // A page whose time is over in the meantime: shows what there is, and says that it is still loading
        Loaded<String> impatient = store.load(Visit.within(Duration.ofMillis(50)), TEXT,
                Map.of("test:1", new Ask<>(slow, known -> true)));
        assertTrue(impatient.loading());
        assertFalse(impatient.complete());
        answer.countDown();
        assertEquals("a", first.get(10, TimeUnit.SECONDS).value());
        assertEquals("a", second.get(10, TimeUnit.SECONDS).value());
        assertEquals(1, asked.get());
        // The answer came in the background and is there for the next one
        assertEquals("a", load(outage(), true).value());
    }

    @Test
    void whenSwissUnihockeyIsDownTheRestIsNotAskedFor() {
        Map<String, Ask<String>> sixty = new LinkedHashMap<>();
        for (int i = 0; i < 60; i++) {
            sixty.put("test:" + i, new Ask<>(counted(outage()), known -> true));
        }
        Visit visit = Visit.page();
        assertFalse(store.load(visit, TEXT, sixty).complete());
        assertTrue(visit.down());
        assertTrue(asked.get() < 2 * SuStore.PARALLEL, asked + " requests");
        int before = asked.get();
        // The next page view within the same minutes asks nothing
        assertFalse(store.load(Visit.page(), TEXT, sixty).complete());
        assertEquals(before, asked.get());
    }

    private static void await(CountDownLatch latch) {
        try {
            assertTrue(latch.await(10, TimeUnit.SECONDS));
        } catch (InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }
}
