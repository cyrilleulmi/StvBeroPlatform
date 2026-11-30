package ch.stvbero.platform.attendance.event;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/**
 * TER-38 (E-204): an event of the type OTHER says from how many days before its start it shows on the start page;
 * without a choice always. The start page itself reads the value from the list of events.
 */
@QuarkusTest
class EventStartPageTest {

    static final String TEAM_1 = "10000000-0000-4000-8000-000000000001";

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static String body(String type, String startPageDays) {
        return "{\"type\":\"" + type + "\",\"title\":\"Sommerfest\",\"start\":\"2027-03-06T17:00:00+01:00\","
                + "\"end\":\"2027-03-06T22:00:00+01:00\",\"teamIds\":[\"" + TEAM_1 + "\"]"
                + (startPageDays == null ? "" : ",\"startPageDays\":" + startPageDays) + "}";
    }

    private static ValidatableResponse create(String session, String body) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON).body(body).post("/api/events")
                .then();
    }

    @Test
    void ter38AnOtherEventShowsOnTheStartPageFromSomeDaysBefore() {
        String petra = login("petra");
        String id = create(petra, body("OTHER", "14")).statusCode(201)
                .body("startPageDays", equalTo(14)).extract().path("id");
        // The list the start page reads has it too
        given().cookie("stv_session", petra).get("/api/events?from=2027-03-06&to=2027-03-06").then().statusCode(200)
                .body("find { it.id == '" + id + "' }.startPageDays", equalTo(14));

        // «Immer» again: without the value
        String version = given().cookie("stv_session", petra).get("/api/events/" + id).then().statusCode(200)
                .extract().path("version");
        given().cookie("stv_session", petra).contentType(ContentType.JSON)
                .body(body("OTHER", null).replace("}", ",\"version\":\"" + version + "\"}"))
                .put("/api/events/" + id).then().statusCode(200).body("startPageDays", nullValue());
    }

    @Test
    void ter38WithoutAChoiceAlwaysAndOnlyForOtherEvents() {
        String petra = login("petra");
        create(petra, body("OTHER", null)).statusCode(201).body("startPageDays", nullValue());
        // A practice has no such choice: the value is ignored
        create(petra, body("PRACTICE", "14")).statusCode(201).body("startPageDays", nullValue());
    }

    @Test
    void ter38BetweenOneDayAndAYear() {
        String petra = login("petra");
        create(petra, body("OTHER", "0")).statusCode(400).body("fields[0].field", equalTo("startPageDays"));
        create(petra, body("OTHER", "366")).statusCode(400);
        create(petra, body("OTHER", "365")).statusCode(201).body("startPageDays", equalTo(365));
    }

    @Test
    void ter38OnlyAnOtherEventKeepsTheValue() {
        assertEquals(14, EventRules.startPageDays(EventType.OTHER, 14));
        assertNull(EventRules.startPageDays(EventType.OTHER, null));
        assertNull(EventRules.startPageDays(EventType.PRACTICE, 14));
        assertNull(EventRules.startPageDays(EventType.MATCH_DAY, 14));
    }
}
