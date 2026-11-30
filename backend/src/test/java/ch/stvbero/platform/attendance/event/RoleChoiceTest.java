package ch.stvbero.platform.attendance.event;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import io.restassured.response.ValidatableResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;

/**
 * ANM-33 (E-199): who plays and coaches in a practice says with «dabei» whether she comes as a player or as a coach;
 * as a coach she does not count among the players. Seed: Petra coaches Team 1 and plays in Team 2, «dabei» at event
 * 01 (Team 1 + Team 2); event 02 is Team 1 only (docs/test-data.md).
 */
@QuarkusTest
class RoleChoiceTest {

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static ValidatableResponse respond(String session, String event, String body) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON).body(body)
                .put("/api/events/" + event + "/responses/me").then();
    }

    private static JsonPath overview(String session) {
        return given().cookie("stv_session", session).get("/api/events/" + ResponsesTest.T01 + "/overview").then()
                .statusCode(200).extract().jsonPath();
    }

    @Test
    void anm33AsACoachSheDoesNotCountAmongThePlayers() {
        String petra = login("petra");
        respond(petra, ResponsesTest.T01, "{\"status\":\"ATTENDING\",\"role\":\"COACH\"}").statusCode(200)
                .body("status", equalTo("ATTENDING")).body("role", equalTo("COACH"));

        JsonPath json = overview(petra);
        // 7 «dabei» in the seed (s1OverviewOfEvent01), Petra no longer among them; Team 2 without her
        assertThat(json.getMap("total"), equalTo(Map.of("attending", 6, "declined", 2, "maybe", 1, "pending", 2)));
        assertThat(json.getMap("teams[1].counts"), equalTo(Map.of("attending", 2, "declined", 1, "maybe", 1, "pending", 1)));
        // Still listed in her line, with the choice; the coach block has it too
        assertThat(json.getString("teams[1].groups[0].entries[0].person.firstName"), equalTo("Petra"));
        assertThat(json.getString("teams[1].groups[0].entries[0].response.role"), equalTo("COACH"));
        assertThat(json.getString("coaches[0].response.role"), equalTo("COACH"));
        // The counts of the event list say the same
        given().cookie("stv_session", petra).get("/api/events/" + ResponsesTest.T01).then().statusCode(200)
                .body("counts.attending", equalTo(6)).body("myResponse.role", equalTo("COACH"));
    }

    @Test
    void anm33AsAPlayerSheCountsAndTheChoiceStaysUntilAnotherResponse() {
        String petra = login("petra");
        respond(petra, ResponsesTest.T01, "{\"status\":\"ATTENDING\",\"role\":\"PLAYER\"}").statusCode(200)
                .body("role", equalTo("PLAYER"));
        assertThat(overview(petra).getInt("total.attending"), equalTo(7));

        // «dabei» again without a choice keeps it
        respond(petra, ResponsesTest.T01, "{\"status\":\"ATTENDING\"}").statusCode(200).body("role", equalTo("PLAYER"));
        // Any other response removes it
        respond(petra, ResponsesTest.T01, "{\"status\":\"DECLINED\"}").statusCode(200).body("role", nullValue());
        respond(petra, ResponsesTest.T01, "{\"status\":\"ATTENDING\"}").statusCode(200).body("role", nullValue());
    }

    @Test
    void anm33OnlyWhoPlaysAndCoachesInThePracticeChooses() {
        // Anna only plays; at event 02 Petra only coaches: the choice is ignored
        respond(login("anna"), ResponsesTest.T01, "{\"status\":\"ATTENDING\",\"role\":\"COACH\"}").statusCode(200)
                .body("role", nullValue());
        respond(login("petra"), ResponsesTest.T02, "{\"status\":\"ATTENDING\",\"role\":\"COACH\"}").statusCode(200)
                .body("role", nullValue());
        assertThat(overview(login("anna")).getInt("total.attending"), equalTo(7));
    }
}
