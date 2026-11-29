package ch.stvbero.platform.attendance.event;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;

/** Two people editing the same event or series do not silently overwrite each other (TER-35, E-177). */
@QuarkusTest
class EditConflictTest {

    static final String TEAM_1 = "10000000-0000-4000-8000-000000000001";
    static final String T02 = "40000000-0000-4000-8000-000000000002";
    static final String SERIES_2 = "70000000-0000-4000-8000-000000000002";

    String petra;

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
        petra = login("petra");
    }

    private String eventVersion() {
        return given().cookie("stv_session", petra).get("/api/events/" + T02).then().statusCode(200)
                .extract().path("version");
    }

    private static String eventBody(String title, String version) {
        return """
                {"type":"PRACTICE","title":"%s","start":"2026-11-19T19:00:00+01:00","end":"2026-11-19T20:30:00+01:00",
                 "teamIds":["%s"],"location":{"name":"Sporthalle Nord"}%s}"""
                .formatted(title, TEAM_1, version == null ? "" : ",\"version\":\"" + version + "\"");
    }

    private static String seriesBody(String startTime, String version) {
        return """
                {"type":"PRACTICE","title":"Training","teamIds":["%s"],"weekday":"THURSDAY","startTime":"%s",
                 "endTime":"20:30","validFrom":"2026-08-20","validUntil":"2027-04-29","location":{"name":"Sporthalle Nord"}%s}"""
                .formatted(TEAM_1, startTime, version == null ? "" : ",\"version\":\"" + version + "\"");
    }

    @Test
    void ter35AChangeWithAnOldVersionOfTheEventIsRefused() {
        String loaded = eventVersion();
        // The first tab saves with the version it loaded
        String saved = given().cookie("stv_session", petra).contentType(ContentType.JSON)
                .body(eventBody("Training mit Gästen", loaded))
                .put("/api/events/" + T02).then().statusCode(200)
                .body("version", not(equalTo(loaded)))
                .extract().path("version");
        // The second tab still has the old version: refused, the first change stays
        given().cookie("stv_session", petra).contentType(ContentType.JSON)
                .body(eventBody("Training", loaded))
                .put("/api/events/" + T02).then().statusCode(409)
                .body("rule", equalTo("TER-35"))
                .body("detail", equalTo("Jemand hat diesen Termin in der Zwischenzeit geändert. "
                        + "Lade den aktuellen Stand, bevor du speicherst."));
        given().cookie("stv_session", petra).get("/api/events/" + T02).then()
                .body("title", equalTo("Training mit Gästen")).body("version", equalTo(saved));
        // With the current version it goes through; without a version it is not checked
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body(eventBody("Training", saved))
                .put("/api/events/" + T02).then().statusCode(200);
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body(eventBody("Training", null))
                .put("/api/events/" + T02).then().statusCode(200);
    }

    @Test
    void ter35PinsAndResponsesDoNotChangeTheVersion() {
        String loaded = eventVersion();
        given().cookie("stv_session", petra).post("/api/events/" + T02 + "/pin").then().statusCode(200);
        given().cookie("stv_session", login("anna")).contentType(ContentType.JSON).body("{\"status\":\"MAYBE\",\"comment\":\"Vielleicht später\"}")
                .put("/api/events/" + T02 + "/responses/me").then().statusCode(200);
        given().cookie("stv_session", petra).get("/api/events/" + T02).then().body("version", equalTo(loaded));
    }

    @Test
    void ter35AChangeWithAnOldVersionOfTheSeriesIsRefused() {
        String loaded = given().cookie("stv_session", petra).get("/api/series/" + SERIES_2).then().statusCode(200)
                .extract().path("version");
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body(seriesBody("19:30", loaded))
                .put("/api/series/" + SERIES_2).then().statusCode(200).body("version", not(equalTo(loaded)));
        // The preview and the change of the other tab are refused
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body(seriesBody("18:00", loaded))
                .post("/api/series/" + SERIES_2 + "/preview").then().statusCode(409).body("rule", equalTo("TER-35"));
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body(seriesBody("18:00", loaded))
                .put("/api/series/" + SERIES_2).then().statusCode(409)
                .body("detail", equalTo("Jemand hat diese Serie in der Zwischenzeit geändert. "
                        + "Lade den aktuellen Stand, bevor du speicherst."));
        given().cookie("stv_session", petra).get("/api/series/" + SERIES_2).then().body("startTime", equalTo("19:30"));
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body(seriesBody("18:00", null))
                .put("/api/series/" + SERIES_2).then().statusCode(200);
    }
}
