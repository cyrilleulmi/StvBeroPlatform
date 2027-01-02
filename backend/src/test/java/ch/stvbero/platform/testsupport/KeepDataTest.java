package ch.stvbero.platform.testsupport;

import ch.stvbero.platform.core.mode.Simulation;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.QuarkusTestProfile;
import io.quarkus.test.junit.TestProfile;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** E-268: an environment with a lasting database keeps what people entered when the app starts again. */
@QuarkusTest
@TestProfile(KeepDataTest.KeepData.class)
class KeepDataTest {

    public static class KeepData implements QuarkusTestProfile {
        @Override
        public Map<String, String> getConfigOverrides() {
            // Not reachable: loading the club data into an empty database must not ask the real swiss unihockey
            return Map.of("stv.test-data.reset-at-start", "false",
                    "stv.swiss-unihockey.url", "http://localhost:1");
        }
    }

    @Inject
    DataSets dataSets;

    @Inject
    Simulation simulation;

    @Inject
    EntityManager em;

    @Test
    void anotherStartKeepsTheDataAndTheResetIsRefused() {
        QuarkusTransaction.requiringNew().run(() ->
                em.createNativeQuery("update person set last_name = 'Bleibt'").executeUpdate());
        long people = kept();

        dataSets.start();

        assertEquals(people, kept());
        assertFalse(simulation.on());
        for (String dataSet : new String[]{"TEST", "CLUB"}) {
            given().queryParam("dataset", dataSet).post("/api/test/reset").then().statusCode(409)
                    .body("title", equalTo("Daten bleiben erhalten"));
        }
        assertEquals(people, kept());
    }

    @Test
    void anEmptyDatabaseGetsTheClubData() {
        QuarkusTransaction.requiringNew().run(() ->
                em.createNativeQuery("truncate table person cascade").executeUpdate());

        dataSets.start();

        given().get("/api/test/dataset").then().statusCode(200).body("dataset", equalTo("CLUB"));
        given().get("/api/test/persons").then().statusCode(200).body("size()", equalTo(106));
    }

    /** A first start that fails halfway leaves nothing behind, so that the next one does not take it for filled. */
    @Test
    void aFailedFirstLoadLeavesTheDatabaseEmpty() {
        QuarkusTransaction.requiringNew().run(() ->
                em.createNativeQuery("truncate table person cascade").executeUpdate());
        QuarkusMock.installMockForType(new SeedAchievements() {
            @Override
            public void club() {
                throw new IllegalStateException("stopped halfway");
            }
        }, SeedAchievements.class);

        assertThrows(IllegalStateException.class, dataSets::start);

        assertEquals(0L, ((Number) em.createNativeQuery("select count(*) from person").getSingleResult()).longValue());
    }

    @Test
    void anAppWithTestSupportDoesNotStartInProduction() {
        assertThrows(IllegalStateException.class, () -> DataSets.refuseInProduction(List.of("prod")));
        assertDoesNotThrow(() -> DataSets.refuseInProduction(List.of("preview")));
    }

    private long kept() {
        return ((Number) em.createNativeQuery("select count(*) from person where last_name = 'Bleibt'")
                .getSingleResult()).longValue();
    }
}
