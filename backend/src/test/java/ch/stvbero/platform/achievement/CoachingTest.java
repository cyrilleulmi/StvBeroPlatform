package ch.stvbero.platform.achievement;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import io.restassured.response.ValidatableResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

/**
 * Coaching (ERR-30) through the API, in the test data set: Petra coaches Team 1 and plays in Team 2, Marc coaches
 * Team 2, Lea plays in both. To the practice of Tue 17.11.2026 of both teams Petra comes, Marc is on holiday.
 */
@QuarkusTest
class CoachingTest {

    static final String TEAM_1 = AchievementsTest.TEAM_1;
    static final String TEAM_2 = AchievementsTest.TEAM_2;
    static final String LEA = AchievementsTest.LEA;
    static final String PETRA = "20000000-0000-4000-8000-000000000002";
    static final String E01 = AchievementsTest.E01;
    static final String E05 = AchievementsTest.E05;
    static final String MATCH_03 = AchievementsTest.MATCH_03;

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
        put(login("alex"), "/api/achievements/settings/enabled", "{\"enabled\":true}").statusCode(204);
    }

    private static ValidatableResponse put(String session, String path, String body) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON).body(body).put(path).then();
    }

    private static void clock(String now) {
        given().contentType(ContentType.JSON).body("{\"now\":\"" + now + "\"}").put("/api/test/clock").then().statusCode(204);
    }

    private static JsonPath mine(String key) {
        return given().cookie("stv_session", login(key)).get("/api/achievements/me").then().statusCode(200).extract()
                .jsonPath();
    }

    private static Map<String, Object> earned(JsonPath mine, String team, String achievement) {
        List<Map<String, Object>> list = mine.getList("teams.find { it.team.id == '" + team + "' }.earned");
        return list.stream().filter(e -> achievement.equals(e.get("achievement"))).findFirst().orElse(null);
    }

    private static List<String> news(String key) {
        List<Map<String, Object>> news = given().cookie("stv_session", login(key)).get("/api/achievements/news").then()
                .statusCode(200).extract().jsonPath().getList("news");
        return news.stream().map(n -> n.get("kind") + " " + n.get("achievement")).toList();
    }

    @Test
    void err30APlayerWithThePermissionLeadsThePracticeNoCoachIsAt() {
        put(login("petra"), "/api/events/" + E01 + "/grants", "{\"personIds\":[\"" + LEA + "\"]}").statusCode(200);
        // The practice is still to come
        assertThat(earned(mine("lea"), TEAM_2, "LEAD"), nullValue());

        clock("2026-11-18T08:00:00+01:00");
        JsonPath lea = mine("lea");
        // In Team 2 no coach was there: Lea led it. In Team 1 Petra was there.
        assertThat(earned(lea, TEAM_2, "LEAD").get("count"), equalTo(1));
        assertThat(earned(lea, TEAM_1, "LEAD"), nullValue());
        assertThat(lea.getString("teams.find { it.team.id == '" + TEAM_2 + "' }.role"), equalTo("PLAYER"));
        assertThat(news("lea"), hasItem("ACHIEVEMENT LEAD"));
        // Looking again gives nothing twice (ERR-07)
        assertThat(earned(mine("lea"), TEAM_2, "LEAD").get("count"), equalTo(1));
        // Its gadget is hers (ERR-61)
        given().cookie("stv_session", login("lea")).get("/api/achievements/mascot").then().statusCode(200)
                .body("items.find { it.item == 'BOSS_BADGE' }.owned", equalTo(true))
                .body("items.find { it.item == 'CONE_HAT_1' }.owned", equalTo(false));
    }

    @Test
    void err30ACoachCountsThePracticesSheLedAndTheMatchesSheWon() {
        // A result is entered once the match has started (AUF-15)
        clock("2026-11-28T15:00:00+01:00");
        put(login("marc"), "/api/events/" + E05 + "/matches/" + MATCH_03, "{\"opponent\":\"UH Testingen\","
                + "\"startTime\":\"2026-11-28T14:00:00+01:00\",\"home\":true,\"result\":\"6:0\"}").statusCode(200);
        assertThat(earned(mine("marc"), TEAM_2, "COACH_WINS"), nullValue());

        clock("2026-11-28T17:00:00+01:00");
        // Marc was at the match day: the first win is the first star
        Map<String, Object> wins = earned(mine("marc"), TEAM_2, "COACH_WINS");
        assertThat(wins.get("value"), equalTo(1));
        assertThat(wins.get("count"), equalTo(1));
        assertThat(news("marc"), hasItem("STAR COACH_WINS"));
        given().cookie("stv_session", login("marc")).get("/api/achievements/mascot").then().statusCode(200)
                // Every star gives a gadget of its own (ERR-61): the first one is his, the second not yet
                .body("items.find { it.item == 'TACTICS_BOARD_1' }.owned", equalTo(true))
                .body("items.find { it.item == 'TACTICS_BOARD_1' }.star", equalTo(1))
                .body("items.find { it.item == 'TACTICS_BOARD_2' }.owned", equalTo(false));

        // Petra led the practice of 17.11. in Team 1: one of ten for the first star
        JsonPath petra = mine("petra");
        Map<String, Object> practices = earned(petra, TEAM_1, "COACH_PRACTICES");
        assertThat(practices.get("value"), equalTo(1));
        assertThat(practices.get("count"), equalTo(0));
        assertThat(petra.getString("teams.find { it.team.id == '" + TEAM_1 + "' }.role"), equalTo("COACH"));
        // In Team 2 she plays: the win is hers as a player, not as a coach
        assertThat(earned(petra, TEAM_2, "COACH_WINS"), nullValue());
        assertThat(earned(petra, TEAM_2, "BEATEN").get("count"), equalTo(1));
        assertThat(news("petra"), not(hasItem("STAR COACH_WINS")));
    }

    @Test
    void err35ABeatenOpponentOfThisSeasonGivesItsOwnGadget() {
        clock("2026-11-28T15:00:00+01:00");
        put(login("marc"), "/api/events/" + E05 + "/matches/" + MATCH_03, "{\"opponent\":\"Wild Goose\","
                + "\"startTime\":\"2026-11-28T14:00:00+01:00\",\"home\":true,\"result\":\"6:0\"}").statusCode(200);
        clock("2026-11-28T17:00:00+01:00");
        // Petra played: she has the banner of this opponent, and with it the gadget of this opponent only
        assertThat(earned(mine("petra"), TEAM_2, "BEATEN").get("subject"), equalTo("Wild Goose"));
        given().cookie("stv_session", login("petra")).get("/api/achievements/mascot").then().statusCode(200)
                .body("items.find { it.item == 'SUN_MASK' }.owned", equalTo(true))
                .body("items.find { it.item == 'SUN_MASK' }.subject", equalTo("Wild Goose"))
                .body("items.find { it.item == 'SUN_MASK' }.season", equalTo(2026))
                .body("items.find { it.item == 'SUN_MASK' }.win", equalTo(1))
                .body("items.find { it.item == 'SUN_MASK' }.achievement", equalTo("BEATEN"))
                // The second win of the season gives another gadget: not hers yet
                .body("items.find { it.item == 'RED_CLOAK' }.owned", equalTo(false))
                .body("items.find { it.item == 'RED_CLOAK' }.subject", equalTo("Wild Goose"))
                .body("items.find { it.item == 'RED_CLOAK' }.win", equalTo(2))
                // The eye patch is for an opponent without a gadget of its own (E-232)
                .body("items.find { it.item == 'EYE_PATCH' }.owned", equalTo(false))
                .body("items.find { it.item == 'DEVIL_HORNS' }.owned", equalTo(false));
        // The catalogue names the opponent of each
        given().cookie("stv_session", login("petra")).get("/api/achievements/catalogue").then().statusCode(200)
                .body("find { it.achievement == 'BEATEN' }.items.find { it.item == 'SUN_MASK' }.subject",
                        equalTo("Wild Goose"))
                .body("find { it.achievement == 'BEATEN' }.items.find { it.item == 'RED_CLOAK' }.win", equalTo(2))
                .body("find { it.achievement == 'BEATEN' }.items.find { it.item == 'RED_CLOAK' }.season", equalTo(2026))
                .body("find { it.achievement == 'BEATEN' }.items.find { it.item == 'EYE_PATCH' }.subject", nullValue())
                .body("find { it.achievement == 'BEATEN' }.items.find { it.item == 'EYE_PATCH' }.win", nullValue());

        // The second win of the season against the same opponent, here given by a coach: the other gadget (E-254)
        given().cookie("stv_session", login("marc")).contentType(ContentType.JSON)
                .body("{\"personId\":\"" + PETRA + "\",\"achievement\":\"BEATEN\",\"subject\":\"Wild Goose\"}")
                .post("/api/achievements/by-hand/teams/" + TEAM_2).then().statusCode(200);
        Map<String, Object> twice = earned(mine("petra"), TEAM_2, "BEATEN");
        assertThat(twice.get("count"), equalTo(2));
        assertThat(twice.get("season"), equalTo(2026));
        given().cookie("stv_session", login("petra")).get("/api/achievements/mascot").then().statusCode(200)
                .body("items.find { it.item == 'SUN_MASK' }.owned", equalTo(true))
                .body("items.find { it.item == 'RED_CLOAK' }.owned", equalTo(true))
                .body("items.find { it.item == 'EYE_PATCH' }.owned", equalTo(false));
    }

    @Test
    void err30TheCatalogueSaysWhoCanEarnWhat() {
        given().cookie("stv_session", login("anna")).get("/api/achievements/catalogue").then().statusCode(200)
                .body("find { it.achievement == 'COACH_PRACTICES' }.earnedBy", equalTo("COACH"))
                .body("find { it.achievement == 'COACH_WINS' }.earnedBy", equalTo("COACH"))
                .body("find { it.achievement == 'LEAD' }.earnedBy", equalTo("PLAYER"))
                .body("find { it.achievement == 'PRACTICES' }.earnedBy", nullValue())
                .body("find { it.achievement == 'COACH_WINS' }.items.item", equalTo(List.of("TACTICS_BOARD_1",
                        "TACTICS_BOARD_2", "TACTICS_BOARD_3", "TACTICS_BOARD_4", "TACTICS_BOARD_5")))
                .body("find { it.achievement == 'COACH_WINS' }.items.star", equalTo(List.of(1, 2, 3, 4, 5)));
    }
}
