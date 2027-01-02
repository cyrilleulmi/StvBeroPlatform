package ch.stvbero.platform.swissunihockey.analysis;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;

/** SUH-18: the scorers of the group against the simulator (docs/test-data.md, the whole group). */
@QuarkusTest
class GroupScorerTest {

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static ValidatableResponse scorers(String person, String team) {
        return given().cookie("stv_session", login(person)).get("/api/teams/" + team + "/league/scorers").then();
    }

    @Test
    void suh18TheWholeGroupWithoutTheCupMatch() {
        scorers("anna", AnalysisTest.TEAM_1).statusCode(200)
                .body("teamName", equalTo("Team 1"))
                .body("linked", equalTo(true))
                .body("league", equalTo("Herren Kleinfeld 3. Liga"))
                .body("group", equalTo("Gruppe 12"))
                .body("loadedAt", notNullValue())
                .body("complete", equalTo(true))
                // Six rounds of four matches; «UHC Waldberg – UH Talmatt 1:1» has no goals in its report
                .body("matches", equalTo(24))
                .body("withReport", equalTo(23))
                // The figures of the team analysis over the season (SUH-17): the cup match of Musterdorf is not in it
                .body("scorers.find { it.name == 'R. Zeller' }.goals", equalTo(16))
                .body("scorers.find { it.name == 'R. Zeller' }.assists", equalTo(2))
                .body("scorers.find { it.name == 'R. Zeller' }.rank", equalTo(1))
                .body("scorers.find { it.name == 'R. Zeller' }.suTeamId", equalTo(AnalysisTest.MUSTERDORF))
                .body("scorers.find { it.name == 'A. Muster' }.points", equalTo(17))
                .body("scorers.findAll { it.own }.name",
                        contains("A. Muster", "L. Graf", "M. Frei", "N. Roth", "S. Brun"));
    }

    @Test
    void suh18TeamWithoutLinkHasNone() {
        scorers("marc", AnalysisTest.TEAM_2).statusCode(200)
                .body("linked", equalTo(false))
                .body("scorers", hasSize(0));
    }

    @Test
    void rr07OnlyWhoMaySeeTheTeam() {
        scorers("anna", AnalysisTest.TEAM_2).statusCode(403);
        scorers("marc", "10000000-0000-4000-8000-00000000ffff").statusCode(404);
    }

    @Test
    void suh09OutageOfOneTeamIsSaidAndTheRestStays() {
        given().contentType(ContentType.JSON)
                .body("{\"suTeamId\":" + AnalysisTest.MUSTERDORF + ",\"matches\":[],\"unavailable\":true}")
                .put("/api/test/swiss-unihockey/matches").then().statusCode(204);
        // Its matches are in the lists of its opponents too, only the reports of its six matches are missing
        scorers("anna", AnalysisTest.TEAM_1).statusCode(200)
                .body("complete", equalTo(false))
                .body("matches", equalTo(24))
                .body("withReport", equalTo(17))
                .body("scorers[0].name", equalTo("A. Muster"));
    }
}
