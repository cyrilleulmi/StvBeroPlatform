package ch.stvbero.platform.achievement;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;

/**
 * The challenge trophies (ERR-22) from the match report of swiss unihockey to the shelf (ERR-29). The simulated
 * league knows the report of every played match of Team 1; its scorers are the members of Team 1 as a report
 * writes them («A. Muster»). The matches of September and October are synced as swiss unihockey delivers them,
 * and achievements are switched on before them, so that they count (ERR-06).
 */
@QuarkusTest
class TrophiesTest {

    static final String TEAM_1 = AchievementsTest.TEAM_1;
    static final String ANNA = AchievementsTest.ANNA;
    /** Team 1 – STV Hügelwil 7:2 on Sat 19.9.2026: Anna scores most, Anna and Sara give the most assists. */
    static final String FIRST_MATCH = """
            {"suMatchId":5000011,"startTime":"2026-09-19T14:00:00+02:00","homeTeam":"Team 1",
             "awayTeam":"STV Hügelwil","hall":"Sporthalle Nord","location":"Beromünster","result":"7:2"}""";
    /** UH Talmatt – Team 1 3:6 on Sun 4.10.2026: Lea and Nina catch up with the assists. */
    static final String SECOND_MATCH = """
            {"suMatchId":5000012,"startTime":"2026-10-04T10:00:00+02:00","homeTeam":"UH Talmatt",
             "awayTeam":"Team 1","hall":"Turnhalle Talmatt","location":"Talmatt","result":"3:6"}""";

    /** Team 1 – Floorball Seetal 4:4 on Sat 17.10.2026: Sara gets ahead with the assists. */
    static final String THIRD_MATCH = """
            {"suMatchId":5000013,"startTime":"2026-10-17T15:30:00+02:00","homeTeam":"Team 1",
             "awayTeam":"Floorball Seetal","hall":"Sporthalle Nord","location":"Beromünster","result":"4:4"}""";

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
        clock("2026-09-14T08:00:00+02:00");
        given().cookie("stv_session", login("alex")).contentType(ContentType.JSON).body("{\"enabled\":true}")
                .put("/api/achievements/settings/enabled").then().statusCode(204);
        clock("2026-11-16T08:00:00+01:00");
    }

    private static void clock(String now) {
        given().contentType(ContentType.JSON).body("{\"now\":\"" + now + "\"}").put("/api/test/clock").then().statusCode(204);
    }

    /** What swiss unihockey delivers for Team 1 from now on, synced by a coach. */
    private static void sync(String... matches) {
        given().contentType(ContentType.JSON).body("{\"suTeamId\":900001,\"matches\":[" + String.join(",", matches) + "]}")
                .put("/api/test/swiss-unihockey/matches").then().statusCode(204);
        given().cookie("stv_session", login("petra")).post("/api/teams/" + TEAM_1 + "/swiss-unihockey/sync").then()
                .statusCode(200);
    }

    /** What the person has of an achievement in Team 1, or {@code null}. Asking evaluates her team (ERR-22). */
    private static Map<String, Object> earned(String key, String achievement) {
        JsonPath mine = given().cookie("stv_session", login(key)).get("/api/achievements/me").then().statusCode(200)
                .extract().jsonPath();
        List<Map<String, Object>> list = mine.getList("teams.find { it.team.id == '" + TEAM_1 + "' }.earned");
        return list.stream().filter(e -> achievement.equals(e.get("achievement"))).findFirst().orElse(null);
    }

    private static long told(String key, String achievement) {
        List<Map<String, Object>> news = given().cookie("stv_session", login(key)).get("/api/achievements/news").then()
                .statusCode(200).extract().jsonPath().getList("news");
        return news.stream().filter(n -> "TROPHY".equals(n.get("kind")) && achievement.equals(n.get("achievement"))).count();
    }

    @Test
    void err22WhoLeadsHoldsTheTrophyAndSharesItWithWhoHasTheSame() {
        sync(FIRST_MATCH);
        // The goals of the report give the scorers (ERR-29): Anna scored three times
        assertThat(earned("anna", "HATTRICK").get("count"), equalTo(1));
        assertThat(earned("anna", "FIRST_GOAL"), notNullValue());

        // Most goals, most goals in one match: Anna alone. Most assists: Anna and Sara share it.
        for (String trophy : List.of("TOP_SCORER", "GOAL_RECORD", "ASSISTS")) {
            Map<String, Object> anna = earned("anna", trophy);
            assertThat(trophy, anna.get("holding"), equalTo(true));
            assertThat(trophy, anna.get("held"), equalTo(1));
        }
        assertThat(earned("sara", "ASSISTS").get("holding"), equalTo(true));
        assertThat(earned("sara", "TOP_SCORER"), nullValue());
        assertThat(earned("lea", "ASSISTS"), nullValue());

        // A new holder is told once, however often her team is looked at
        assertThat(told("anna", "TOP_SCORER"), equalTo(1L));
        earned("lea", "TOP_SCORER");
        assertThat(told("anna", "TOP_SCORER"), equalTo(1L));
        assertThat(earned("anna", "TOP_SCORER").get("held"), equalTo(1));
    }

    @Test
    void err22ATrophyWandersOnAndStaysAMemory() {
        sync(FIRST_MATCH);
        assertThat(earned("anna", "ASSISTS").get("holding"), equalTo(true));
        assertThat(earned("lea", "ASSISTS"), nullValue());

        // After the second match four have the same number of assists: Lea is one of them
        sync(FIRST_MATCH, SECOND_MATCH);
        Map<String, Object> lea = earned("lea", "ASSISTS");
        assertThat(lea.get("holding"), equalTo(true));
        assertThat(lea.get("held"), equalTo(1));
        assertThat(told("lea", "ASSISTS"), equalTo(1L));
        // Anna keeps hers and is not told again
        assertThat(earned("anna", "ASSISTS").get("holding"), equalTo(true));
        assertThat(earned("anna", "TOP_SCORER").get("held"), equalTo(1));
        assertThat(told("anna", "ASSISTS"), equalTo(1L));

        // After the third match Sara leads alone: the others give the trophy back and keep the memory of it
        sync(FIRST_MATCH, SECOND_MATCH, THIRD_MATCH);
        assertThat(earned("sara", "ASSISTS").get("holding"), equalTo(true));
        for (String key : List.of("anna", "lea")) {
            Map<String, Object> before = earned(key, "ASSISTS");
            assertThat(key, before.get("holding"), equalTo(false));
            assertThat(key, before.get("held"), equalTo(1));
        }
        // Sara had it all along: she is not told again
        assertThat(told("sara", "ASSISTS"), equalTo(1L));
        assertThat(earned("anna", "TOP_SCORER").get("holding"), equalTo(true));
    }

    @Test
    void err64TheDaysSheHadATrophyInTheSeasonAreCounted() {
        sync(FIRST_MATCH);
        // The day that has begun counts; what is no challenge trophy has no days
        assertThat(earned("anna", "ASSISTS").get("days"), equalTo(1));
        assertThat(earned("anna", "HATTRICK").get("days"), nullValue());
        clock("2026-11-18T20:00:00+01:00");
        assertThat(earned("anna", "ASSISTS").get("days"), equalTo(3));
        // She gives it back: her days stay, and no more come; Sara has had it all along
        sync(FIRST_MATCH, SECOND_MATCH, THIRD_MATCH);
        assertThat(earned("anna", "ASSISTS").get("holding"), equalTo(false));
        assertThat(earned("anna", "ASSISTS").get("days"), equalTo(3));
        clock("2026-11-30T08:00:00+01:00");
        assertThat(earned("anna", "ASSISTS").get("days"), equalTo(3));
        assertThat(earned("sara", "ASSISTS").get("days"), equalTo(14));

        assertThat(HeldDays.days(0), equalTo(0));
        assertThat(HeldDays.days(1), equalTo(1));
        assertThat(HeldDays.days(86_400), equalTo(1));
        assertThat(HeldDays.days(86_401), equalTo(2));
    }

    @Test
    void err84ATrophyACoachRemovesIsNotHandedBackWhileSheLeads() {
        sync(FIRST_MATCH);
        earned("anna", "TOP_SCORER");
        String petra = login("petra");
        String team = "/api/achievements/by-hand/teams/" + TEAM_1;
        List<Map<String, Object>> recent = given().cookie("stv_session", petra).get(team).then().statusCode(200)
                .extract().jsonPath().getList("find { it.person.id == '" + ANNA + "' }.recent");
        Map<String, Object> trophy = recent.stream().filter(r -> "TOP_SCORER".equals(r.get("achievement"))).findFirst()
                .orElseThrow();
        assertThat(trophy.get("trophy"), equalTo(true));
        // Taking the award back takes the trophy from her (ERR-74), though she leads
        given().cookie("stv_session", petra).delete("/api/achievements/by-hand/awards/" + trophy.get("id")).then()
                .statusCode(204);
        assertThat(earned("anna", "TOP_SCORER"), nullValue());
        // The rules do not hand it straight back: she still leads after the next match
        sync(FIRST_MATCH, SECOND_MATCH);
        assertThat(earned("anna", "TOP_SCORER"), nullValue());
        assertThat(told("anna", "TOP_SCORER"), equalTo(0L));
        // The other trophies are untouched
        assertThat(earned("anna", "GOAL_RECORD").get("holding"), equalTo(true));

        // A coach hands it back by hand (ERR-83)
        given().cookie("stv_session", petra).contentType(ContentType.JSON)
                .body("{\"personId\":\"" + ANNA + "\",\"achievement\":\"TOP_SCORER\"}").post(team).then().statusCode(200);
        assertThat(earned("anna", "TOP_SCORER").get("holding"), equalTo(true));
        assertThat(earned("anna", "TOP_SCORER").get("held"), equalTo(1));

        // Resetting takes the trophy and the memory of it (ERR-84)
        given().cookie("stv_session", petra).post(team + "/persons/" + ANNA + "/achievements/GOAL_RECORD/reset").then()
                .statusCode(200);
        assertThat(earned("anna", "GOAL_RECORD"), nullValue());
    }

    @Test
    void err07ATrophyTheTeamSwitchedOffIsNotHandedOut() {
        given().cookie("stv_session", login("petra")).contentType(ContentType.JSON).body("{\"enabled\":false,\"look\":0}")
                .put("/api/achievements/settings/teams/" + TEAM_1 + "/achievements/TOP_SCORER").then().statusCode(200);
        sync(FIRST_MATCH);
        assertThat(earned("anna", "TOP_SCORER"), nullValue());
        assertThat(earned("anna", "ASSISTS").get("holding"), equalTo(true));
    }
}
