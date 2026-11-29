package ch.stvbero.platform.attendance.event;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * Deleting an event entered by mistake (RR-08, E-168), against the seed of docs/test-data.md: event 01 has
 * responses, the Thursday 26.11. of series 02 has none. Default "now": Mon 16.11.2026 06:00.
 */
@QuarkusTest
class EventDeletionTest {

    static final String TEAM_1 = "10000000-0000-4000-8000-000000000001";
    static final String T01 = "40000000-0000-4000-8000-000000000001";
    static final String SERIES_2_26_11 = UUID.nameUUIDFromBytes("termin-2-2026-11-26".getBytes()).toString();

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    @Test
    void rr08AnAdminDeletesAnEventNobodyHasRespondedTo() {
        String alex = login("alex");
        String id = given().cookie("stv_session", alex).contentType(ContentType.JSON).body("""
                        {"type":"OTHER","title":"Falsch erfasst","start":"2026-12-06T10:00:00+01:00",
                         "end":"2026-12-06T12:00:00+01:00","teamIds":["%s"]}""".formatted(TEAM_1))
                .post("/api/events").then().statusCode(201).extract().path("id");
        // Coaches cancel, they do not delete (RR-08)
        given().cookie("stv_session", login("petra")).delete("/api/events/" + id).then().statusCode(403);

        given().cookie("stv_session", alex).delete("/api/events/" + id).then().statusCode(204);
        given().cookie("stv_session", alex).get("/api/events/" + id).then().statusCode(404);
        given().cookie("stv_session", alex).delete("/api/events/" + id).then().statusCode(404);
        // Nobody is told
        List<Object> about = given().get("/api/test/notifications").then().statusCode(200).extract().jsonPath()
                .getList("findAll { it.eventId == '" + id + "' }");
        assertEquals(List.of(), about);
    }

    @Test
    void rr08AnEventWithResponsesIsCancelledInstead() {
        given().cookie("stv_session", login("alex")).delete("/api/events/" + T01).then().statusCode(409)
                .body("rule", equalTo("RR-08"));
        given().cookie("stv_session", login("petra")).get("/api/events/" + T01).then().statusCode(200);
    }

    @Test
    void rr08ADeletedSeriesEventDoesNotComeBack() {
        String alex = login("alex");
        given().cookie("stv_session", alex).delete("/api/events/" + SERIES_2_26_11).then().statusCode(204);
        // The next run that keeps series one year ahead leaves the day free (TER-22)
        given().contentType(ContentType.JSON).body("{\"now\":\"2026-11-16T07:00:00+01:00\"}").put("/api/test/clock")
                .then().statusCode(204);
        given().cookie("stv_session", alex).get("/api/events/" + SERIES_2_26_11).then().statusCode(404);
    }
}
