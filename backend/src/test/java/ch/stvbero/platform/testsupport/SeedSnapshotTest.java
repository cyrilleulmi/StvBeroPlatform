package ch.stvbero.platform.testsupport;

import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** A reset restores a copy of the seed (E-257). It must leave the same database as the seed itself, in every table. */
@QuarkusTest
class SeedSnapshotTest {

    /** What the seed itself writes differently every time: random IDs, the time of the insert, running numbers. */
    private static final Map<String, List<String>> DIFFERENT_EVERY_TIME = Map.of(
            "driver_plan_entry", List.of("id", "seq"),
            "event_variant", List.of("created_at"),
            "notification", List.of("sequence_number"),
            "push_subscription", List.of("sequence_number"));

    @Inject
    Seed seed;

    @Inject
    SeedPins pins;

    @Inject
    SeedSignIns signIns;

    @Inject
    SeedAchievements achievements;

    @Inject
    SeedSnapshot snapshot;

    @Inject
    ClubSeed club;

    @Inject
    EntityManager em;

    @AfterEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    @Test
    void afterAnotherDataSetEveryTableIsAsTheSeedLeftIt() {
        seedAnew();
        Map<String, List<String>> seeded = everyTable(Map.of());
        List<String> sequences = sequences();
        assertTrue(seeded.size() > 60 && seeded.get("event").size() > 100, "the comparison sees the data");

        club.reset();
        pins.club();
        achievements.club();
        assertNotEquals(seeded, everyTable(Map.of()));

        reset();
        assertEquals(seeded, everyTable(Map.of()), "the same rows in the same order");
        assertEquals(sequences, sequences());
    }

    @Test
    void aRestoredDatabaseEqualsOneSeededAnew() {
        reset();
        change("delete from event where title = 'Training'");
        reset();
        Map<String, List<String>> restored = everyTable(DIFFERENT_EVERY_TIME);

        seedAnew();
        assertEquals(everyTable(DIFFERENT_EVERY_TIME), restored);
    }

    @Test
    void everyKindOfWriteIsNoticed() {
        reset();
        Map<String, List<String>> seeded = everyTable(Map.of());
        for (String write : List.of(
                "update person set first_name = 'Anders' where last_name = (select max(last_name) from person)",
                "delete from notification",
                "insert into season (id, name, start_date, end_date, is_current)"
                        + " values (gen_random_uuid(), '2027/28', '2027-07-01', '2028-06-30', false)",
                // Same number of rows as before
                "with gone as (delete from notification_preference returning person_id)"
                        + " insert into notification_preference (person_id, email) select id, true from person"
                        + " where id not in (select person_id from gone) limit 1")) {
            change(write);
            assertNotEquals(seeded, everyTable(Map.of()), write);
            reset();
            assertEquals(seeded, everyTable(Map.of()), write);
        }
    }

    @Test
    void sessionsClockAndSimulatorsAreResetToo() {
        String cookie = login("anna");
        given().contentType("application/json").body("{\"now\":\"2027-01-01T10:00:00+01:00\"}").put("/api/test/clock")
                .then().statusCode(204);
        given().cookie("stv_session", cookie).get("/api/me").then().statusCode(200);

        reset();
        given().cookie("stv_session", cookie).get("/api/me").then().statusCode(401);
        String now = given().get("/api/test/clock").then().statusCode(200).extract().path("now");
        assertTrue(now.startsWith("2026-11-16T06:00"), now);
    }

    @Test
    void tablesAreFilledAfterThoseTheyReferTo() {
        Map<String, Set<String>> referredBy = Map.of("team", Set.of("event", "line"), "event", Set.of("line"));
        assertEquals(List.of("team", "event", "line"),
                SeedSnapshot.parentsFirst(List.of("event", "line", "team"), referredBy));
        assertThrows(IllegalStateException.class, () -> SeedSnapshot.parentsFirst(List.of("a", "b"),
                Map.of("a", Set.of("b"), "b", Set.of("a"))));
    }

    /** As the first reset after a start does it. */
    private void seedAnew() {
        seed.reset();
        pins.test();
        signIns.test();
        achievements.test();
        snapshot.take();
    }

    private void change(String sql) {
        int rows = QuarkusTransaction.requiringNew().call(() -> em.createNativeQuery(sql).executeUpdate());
        assertFalse(rows == 0, sql);
    }

    /** Every table with all its rows as JSON, in the order in which the database returns them, without some columns. */
    @SuppressWarnings("unchecked")
    private Map<String, List<String>> everyTable(Map<String, List<String>> without) {
        Map<String, List<String>> result = new TreeMap<>();
        List<String> tables = em.createNativeQuery("""
                select tablename from pg_tables
                where schemaname = current_schema() and tablename <> 'flyway_schema_history'""").getResultList();
        for (String table : tables) {
            StringBuilder row = new StringBuilder("to_jsonb(t)");
            without.getOrDefault(table, List.of()).forEach(column -> row.append(" - '").append(column).append("'"));
            result.put(table, em.createNativeQuery("select cast(" + row + " as text) from \"" + table + "\" t")
                    .getResultList());
        }
        return result;
    }

    @SuppressWarnings("unchecked")
    private List<String> sequences() {
        return em.createNativeQuery("""
                select sequencename || ' ' || coalesce(cast(last_value as text), 'unused') from pg_sequences
                where schemaname = current_schema() order by sequencename""").getResultList();
    }
}
