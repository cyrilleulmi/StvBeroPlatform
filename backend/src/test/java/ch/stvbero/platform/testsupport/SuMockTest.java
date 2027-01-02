package ch.stvbero.platform.testsupport;

import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.TestProfile;
import io.restassured.path.json.JsonPath;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * The club data set with the default setting, as in {@code dev} and in the hosted test environments (E-275): the
 * matches come from the mock, and whatever a visitor opens, not one request goes to swiss unihockey. The address of
 * swiss unihockey is a server of the test that counts ({@link SuCounter}).
 */
@QuarkusTest
@TestProfile(SuCounter.DefaultSetting.class)
class SuMockTest {

    private static final int INVENTED = ClubLoader.INVENTED_MATCH;

    @Inject
    EntityManager em;

    @Inject
    SuSourceChange change;

    @Inject
    ClubLoader loader;

    @BeforeEach
    void loadTheClub() throws InterruptedException {
        given().queryParam("dataset", "CLUB").post("/api/test/reset").then().statusCode(204);
        SuCounter.waitUntilLoaded();
    }

    @AfterEach
    void cleanUp() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private long count(String sql) {
        return QuarkusTransaction.requiringNew().call(() ->
                ((Number) em.createNativeQuery(sql).getSingleResult()).longValue());
    }

    @Test
    void everythingWorksWithoutARequestToSwissUnihockey() {
        given().get("/api/test/dataset").then().body("dataset", equalTo("CLUB")).body("simulated", equalTo(false))
                .body("swissUnihockey", equalTo("MOCK"));
        String alex = login("alex");
        given().cookie("stv_session", alex).get("/api/swiss-unihockey/teams").then().statusCode(200)
                .body("$", hasSize(10));
        given().cookie("stv_session", alex).get("/api/swiss-unihockey/status").then().statusCode(200);

        // A team that is not linked yet, linked as in the dialog
        String juniorenB = Seed.teamId(6).toString();
        given().cookie("stv_session", alex).contentType("application/json")
                .body("{\"suTeamId\":428960,\"name\":\"Junioren B\"}")
                .post("/api/teams/" + juniorenB + "/swiss-unihockey/links").then().statusCode(201);

        for (int nr : List.of(1, 3, 4, 5, 6)) {
            String team = "/api/teams/" + Seed.teamId(nr);
            given().cookie("stv_session", alex).post(team + "/swiss-unihockey/sync").then().statusCode(200);
            given().cookie("stv_session", alex).post(team + "/league/refresh").then().statusCode(200);
            JsonPath league = given().cookie("stv_session", alex).get(team + "/league").then().statusCode(200)
                    .extract().jsonPath();
            assertEquals(1, league.getList("table.findAll { it.own }").size());
            given().cookie("stv_session", alex).get(team + "/league/scorers").then().statusCode(200)
                    .body("complete", equalTo(true));
            List<Integer> opponents = league.getList("table.findAll { !it.own }.suTeamId");
            for (String query : List.of("", "?range=SEASONS&count=5", "?cup=false&compare=true")) {
                given().cookie("stv_session", alex).get(team + "/analysis/" + opponents.get(0) + query).then()
                        .statusCode(200).body("complete", equalTo(true));
            }
        }
        // Achievements read the match reports
        given().cookie("stv_session", login("anna")).get("/api/achievements/me").then().statusCode(200);

        SuCounter.requests(equalTo(0));
    }

    /** A database that kept real matches from before the mock: nothing twice, nothing «nicht mehr vorhanden». */
    @Test
    void realMatchesOfAKeptDatabaseMakeRoomForTheMock() throws InterruptedException {
        long matches = count("select count(*) from match");
        long matchDays = count("select count(*) from event where type = 'MATCH_DAY'");
        // As if loaded from the real interface: other match IDs; no note yet where the data comes from
        QuarkusTransaction.requiringNew().run(() -> {
            em.createNativeQuery("update match set su_match_id = su_match_id - 600000000 where su_match_id <> ?")
                    .setParameter(1, INVENTED).executeUpdate();
            em.createNativeQuery("delete from su_cache").executeUpdate();
            em.createNativeQuery("""
                    insert into su_cache (cache_key, payload, loaded_at) values ('report:1107371', '{}', now())""")
                    .executeUpdate();
            // Somebody added a match by hand to one of these match days: that one stays
            em.createNativeQuery("""
                    insert into match (id, event_id, opponent, start_time, home, source)
                    select gen_random_uuid(), m.event_id, 'Von Hand', m.start_time, true, 'MANUAL' from match m
                    where m.su_match_id = (select min(su_match_id) from match)""").executeUpdate();
        });

        assertTrue(change.adopt());
        assertEquals(0, count("select count(*) from match where su_match_id is not null"));
        assertEquals(0, count("select count(*) from su_cache where cache_key like 'report:%'"));
        assertEquals(9, count("select count(*) from event where type = 'MATCH_DAY'"), "eight by hand and the kept one");
        loader.start();
        SuCounter.waitUntilLoaded();

        assertEquals(matches + 1, count("select count(*) from match"));
        assertEquals(matchDays + 1, count("select count(*) from event where type = 'MATCH_DAY'"));
        assertEquals(1, count("select count(*) from match where missing_at_su"), "only the invented one");

        // The next start finds its own data and leaves it alone, also without the note
        assertFalse(change.adopt());
        QuarkusTransaction.requiringNew().run(() -> em.createNativeQuery("delete from su_cache").executeUpdate());
        assertFalse(change.adopt());
        assertEquals(matches + 1, count("select count(*) from match"));
        SuCounter.requests(equalTo(0));
    }

    /** The daily sync of a database that keeps its data, on a later day: results come, nothing is doubled. */
    @Test
    void aLaterSyncOnlyBringsResults() {
        long matches = count("select count(*) from match");
        long days = count("select count(*) from event where type = 'MATCH_DAY'");
        long results = count("select count(*) from match where result is not null");
        java.time.LocalDate today = java.time.LocalDate.now(ch.stvbero.platform.core.clock.BackendClock.ZONE);
        String endOfSeason = ClubSeason.of(today).end() + "T12:00:00+02:00";
        given().contentType("application/json").body("{\"now\":\"" + endOfSeason + "\"}").put("/api/test/clock").then()
                .statusCode(204);

        String alex = login("alex");
        given().cookie("stv_session", alex).post("/api/teams/" + Seed.teamId(4) + "/swiss-unihockey/sync").then()
                .statusCode(200).body("created", equalTo(0)).body("missing", equalTo(0));

        assertEquals(matches, count("select count(*) from match"));
        assertEquals(days, count("select count(*) from event where type = 'MATCH_DAY'"));
        assertTrue(count("select count(*) from match where result is not null") >= results);
        given().cookie("stv_session", alex).get("/api/teams/" + Seed.teamId(4) + "/league").then().statusCode(200)
                .body("table", hasSize(greaterThan(5)));
    }
}
