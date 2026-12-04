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
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

/**
 * ERR-73 to ERR-75: what coaches and admins do with achievements by hand. They give one, take one back and excuse a
 * missed week. Seed: docs/test-data.md; Petra coaches Team 1, Anna and Lea play in it.
 */
@QuarkusTest
class ByHandTest {

    static final String TEAM_1 = AchievementsTest.TEAM_1;
    static final String ANNA = AchievementsTest.ANNA;
    /** The admin: in no team of the season. */
    static final String ALEX = "20000000-0000-4000-8000-000000000001";
    static final String E01 = AchievementsTest.E01;
    static final String BY_HAND = "/api/achievements/by-hand";
    static final String TEAM = BY_HAND + "/teams/" + TEAM_1;

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static ValidatableResponse get(String session, String path) {
        return given().cookie("stv_session", session).get(path).then();
    }

    private static ValidatableResponse post(String session, String path, String body) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON).body(body).post(path).then();
    }

    private static ValidatableResponse delete(String session, String path) {
        return given().cookie("stv_session", session).delete(path).then();
    }

    private static void clock(String now) {
        given().contentType(ContentType.JSON).body("{\"now\":\"" + now + "\"}").put("/api/test/clock").then().statusCode(204);
    }

    private static void on() {
        given().cookie("stv_session", login("alex")).contentType(ContentType.JSON).body("{\"enabled\":true}")
                .put("/api/achievements/settings/enabled").then().statusCode(204);
    }

    private static void respond(String key, String event) {
        given().cookie("stv_session", login(key)).contentType(ContentType.JSON).body("{\"status\":\"ATTENDING\"}")
                .put("/api/events/" + event + "/responses/me").then().statusCode(200);
    }

    private static String give(String person, String achievement, String note) {
        return "{\"personId\":\"" + person + "\",\"achievement\":\"" + achievement + "\""
                + (note == null ? "" : ",\"note\":\"" + note + "\"") + "}";
    }

    private static JsonPath mine(String key) {
        return get(login(key), "/api/achievements/me").statusCode(200).extract().jsonPath();
    }

    /** What the person has of an achievement in Team 1 ({@code club}: for the club), or {@code null}. */
    private static Map<String, Object> earned(JsonPath mine, boolean club, String achievement) {
        List<Map<String, Object>> list = club ? mine.getList("club.earned")
                : mine.getList("teams.find { it.team.id == '" + TEAM_1 + "' }.earned");
        return list.stream().filter(e -> achievement.equals(e.get("achievement"))).findFirst().orElse(null);
    }

    private static List<String> news(String key) {
        JsonPath json = get(login(key), "/api/achievements/news").statusCode(200).extract().jsonPath();
        List<Map<String, Object>> news = json.getList("news");
        return news.stream().map(n -> n.get("kind") + (n.get("achievement") == null ? "" : " " + n.get("achievement"))
                + (n.get("level") == null ? "" : " " + n.get("level"))).toList();
    }

    /** Anna as the coach sees her in Team 1. */
    private static Map<String, Object> anna(JsonPath members) {
        return members.getMap("find { it.person.id == '" + ANNA + "' }");
    }

    @Test
    void err73OnlyCoachesAndAdminsAndOnlyWhileAchievementsAreOn() {
        String petra = login("petra");
        given().get(TEAM).then().statusCode(401);
        get(petra, TEAM).statusCode(404);
        post(petra, TEAM, give(ANNA, "TOKEN_FIGHT", null)).statusCode(404);
        on();
        get(login("anna"), TEAM).statusCode(403);
        post(login("anna"), TEAM, give(ANNA, "TOKEN_FIGHT", null)).statusCode(403);
        delete(login("anna"), BY_HAND + "/awards/" + ANNA).statusCode(403);
        post(login("anna"), BY_HAND + "/persons/" + ANNA + "/excuse", "").statusCode(403);
        get(petra, BY_HAND + "/teams/" + ANNA).statusCode(404);

        JsonPath members = get(petra, TEAM).statusCode(200).extract().jsonPath();
        assertThat(members.getList("person.id"), hasItem(ANNA));
        // Who is not in the team is not in the list
        assertThat(members.getList("person.id"), not(hasItem(ALEX)));
        assertThat(anna(members).get("level"), equalTo(0));
        assertThat(anna(members).get("miss"), nullValue());
        // Admins too
        get(login("alex"), TEAM).statusCode(200);
    }

    @Test
    void err73ACoachGivesATokenAtAnyTime() {
        on();
        String petra = login("petra");
        int before = mine("anna").getInt("points");
        JsonPath given = post(petra, TEAM, give(ANNA, "TOKEN_FIGHT", "Hat bis zum Schluss gekämpft")).statusCode(200)
                .body("person.id", equalTo(ANNA)).body("points", equalTo(before + 10)).extract().jsonPath();
        Map<String, Object> token = given.getMap("recent.find { it.achievement == 'TOKEN_FIGHT' }");
        assertThat(token.get("byHand"), equalTo(true));
        assertThat(token.get("note"), equalTo("Hat bis zum Schluss gekämpft"));
        assertThat(token.get("teamId"), equalTo(TEAM_1));
        assertThat(token.get("revocable"), equalTo(true));

        // She has it like any other, with its points and its gadget, and is told
        JsonPath anna = mine("anna");
        assertThat(earned(anna, false, "TOKEN_FIGHT").get("count"), equalTo(1));
        assertThat(anna.getInt("points"), equalTo(before + 10));
        assertThat(news("anna"), hasItem("ACHIEVEMENT TOKEN_FIGHT"));
        JsonPath wardrobe = get(login("anna"), "/api/achievements/mascot").statusCode(200).extract().jsonPath();
        assertThat(wardrobe.getBoolean("items.find { it.item == 'TIGER' }.owned"), equalTo(true));
        // Again and again
        post(petra, TEAM, give(ANNA, "TOKEN_FIGHT", null)).statusCode(200).body("awards", greaterThan(1));
        assertThat(earned(mine("anna"), false, "TOKEN_FIGHT").get("count"), equalTo(2));
    }

    @Test
    void err73WhatCanBeGivenByHand() {
        on();
        String petra = login("petra");
        post(petra, TEAM, "{}").statusCode(400);
        post(petra, TEAM, give(ANNA, "NOTHING", null)).statusCode(400);
        // Stars, challenge trophies and beaten opponents are counted
        post(petra, TEAM, give(ANNA, "PRACTICES", null)).statusCode(422).body("rule", equalTo("ERR-73"));
        post(petra, TEAM, give(ANNA, "TOP_SCORER", null)).statusCode(422);
        post(petra, TEAM, give(ANNA, "BEATEN", null)).statusCode(422);
        // Only members of the team
        post(petra, TEAM, give(ALEX, "TOKEN_FIGHT", null)).statusCode(422).body("rule", equalTo("ERR-73"));

        // A «Löli» is off until the coaches switch it on: «Fata Morgana» for who did not show up
        post(petra, TEAM, give(ANNA, "NO_SHOW", null)).statusCode(409).body("rule", equalTo("ERR-73"));
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body("{\"enabled\":true,\"look\":0}")
                .put("/api/achievements/settings/teams/" + TEAM_1 + "/achievements/NO_SHOW").then().statusCode(200);
        int before = mine("anna").getInt("points");
        post(petra, TEAM, give(ANNA, "NO_SHOW", "Angemeldet und nicht gekommen")).statusCode(200)
                .body("points", equalTo(before - 20));

        // What belongs to the club can be given too; what there is only once, once
        JsonPath once = post(petra, TEAM, give(ANNA, "MASCOT", null)).statusCode(200).extract().jsonPath();
        assertThat(once.getMap("recent.find { it.achievement == 'MASCOT' }").get("teamId"), nullValue());
        assertThat(earned(mine("anna"), true, "MASCOT").get("count"), equalTo(1));
        post(petra, TEAM, give(ANNA, "MASCOT", null)).statusCode(409).body("rule", equalTo("ERR-73"));
    }

    @Test
    void err74ACoachTakesAnAwardBackAndItIsNotGivenAgain() {
        on();
        String petra = login("petra");
        // By hand
        int before = mine("anna").getInt("points");
        String token = post(petra, TEAM, give(ANNA, "TOKEN_FIGHT", null)).statusCode(200).extract().jsonPath()
                .getString("recent.find { it.achievement == 'TOKEN_FIGHT' }.id");
        given().delete(BY_HAND + "/awards/" + token).then().statusCode(401);
        delete(petra, BY_HAND + "/awards/" + token).statusCode(204);
        JsonPath anna = mine("anna");
        assertThat(earned(anna, false, "TOKEN_FIGHT"), nullValue());
        assertThat(anna.getInt("points"), equalTo(before));
        assertThat(news("anna"), not(hasItem("ACHIEVEMENT TOKEN_FIGHT")));
        // Taking it back twice changes nothing; what does not exist is not found
        delete(petra, BY_HAND + "/awards/" + token).statusCode(204);
        delete(petra, BY_HAND + "/awards/" + ANNA).statusCode(404);

        // Given by the rules: a week with everything answered on time
        respond("anna", E01);
        clock("2026-11-23T06:00:00+01:00");
        assertThat(earned(mine("anna"), true, "WEEK_DONE").get("count"), equalTo(1));
        JsonPath members = get(petra, TEAM).statusCode(200).extract().jsonPath();
        List<Map<String, Object>> recent = members.getList("find { it.person.id == '" + ANNA + "' }.recent");
        Map<String, Object> week = recent.stream().filter(r -> "WEEK_DONE".equals(r.get("achievement"))).findFirst()
                .orElseThrow();
        assertThat(week.get("byHand"), equalTo(false));
        delete(petra, BY_HAND + "/awards/" + week.get("id")).statusCode(204);
        // The next evaluation does not bring it back
        assertThat(earned(mine("anna"), true, "WEEK_DONE"), nullValue());
        assertThat(earned(mine("anna"), true, "WEEK_DONE"), nullValue());

        // What there is only once can be given again after it was taken back
        String once = post(petra, TEAM, give(ANNA, "MASCOT", null)).statusCode(200).extract().jsonPath()
                .getString("recent.find { it.achievement == 'MASCOT' }.id");
        delete(petra, BY_HAND + "/awards/" + once).statusCode(204);
        assertThat(earned(mine("anna"), true, "MASCOT"), nullValue());
        post(petra, TEAM, give(ANNA, "MASCOT", null)).statusCode(200);
        assertThat(earned(mine("anna"), true, "MASCOT").get("count"), equalTo(1));
    }

    @Test
    void err74AGadgetOfWhatIsTakenBackIsTakenOff() {
        on();
        String petra = login("petra");
        String anna = login("anna");
        // «Taxi Bero» by hand gives the taxi sign; Anna puts it on
        String award = post(petra, TEAM, give(ANNA, "DRIVER", null)).statusCode(200).extract().jsonPath()
                .getString("recent.find { it.achievement == 'DRIVER' }.id");
        given().cookie("stv_session", anna).contentType(ContentType.JSON).body("{\"hat\":\"TAXI_SIGN\",\"skin\":\"CORAL\"}")
                .put("/api/achievements/mascot/outfit").then().statusCode(200).body("outfit.hat", equalTo("TAXI_SIGN"));
        get(anna, "/api/achievements/mascots").statusCode(200)
                .body("find { it.personId == '" + ANNA + "' }.outfit.hat", equalTo("TAXI_SIGN"));

        delete(petra, BY_HAND + "/awards/" + award).statusCode(204);
        // The sign is gone, for her and for everybody who sees her mascot; what she has otherwise stays on
        get(anna, "/api/achievements/mascot").statusCode(200).body("outfit.hat", nullValue())
                .body("outfit.skin", equalTo("CORAL")).body("items.find { it.item == 'TAXI_SIGN' }.owned", equalTo(false));
        get(anna, "/api/achievements/mascots").statusCode(200)
                .body("find { it.personId == '" + ANNA + "' }.outfit.hat", nullValue())
                .body("find { it.personId == '" + ANNA + "' }.outfit.skin", equalTo("CORAL"));
    }

    @Test
    void err74OnlyWhatIsNotCountedCanBeTakenBack() {
        assertThat(ByHandService.revocable(Achievement.TOKEN_FIGHT), equalTo(true));
        assertThat(ByHandService.revocable(Achievement.NO_SHOW), equalTo(true));
        assertThat(ByHandService.revocable(Achievement.MASCOT), equalTo(true));
        assertThat(ByHandService.revocable(Achievement.PRACTICES), equalTo(false));
        assertThat(ByHandService.revocable(Achievement.TOP_SCORER), equalTo(false));
        assertThat(ByHandService.givable(Achievement.TOKEN_FIGHT), equalTo(true));
        assertThat(ByHandService.givable(Achievement.BEATEN), equalTo(false));
        assertThat(ByHandService.givable(Achievement.PRACTICES), equalTo(false));
    }

    @Test
    void err75ACoachExcusesAMissedWeek() {
        on();
        String petra = login("petra");
        String excuse = BY_HAND + "/persons/" + ANNA + "/excuse";
        given().post(excuse).then().statusCode(401);
        // Nothing missed yet
        post(petra, excuse, "").statusCode(409).body("rule", equalTo("ERR-75"));

        respond("anna", E01);
        clock("2026-11-23T06:00:00+01:00");
        assertThat(mine("anna").getInt("series.level"), equalTo(1));
        // The practice of Thursday 26.11. stays unanswered: one level back
        clock("2026-11-30T06:00:00+01:00");
        assertThat(mine("anna").getInt("series.level"), equalTo(0));
        assertThat(news("anna"), hasItem("LEVEL_DOWN 0"));

        Map<String, Object> miss = get(petra, TEAM).statusCode(200).extract().jsonPath()
                .getMap("find { it.person.id == '" + ANNA + "' }.miss");
        assertThat(miss.get("week"), equalTo("2026-11-23"));
        assertThat(miss.get("levelBefore"), equalTo(1));

        post(petra, excuse, "").statusCode(204);
        JsonPath anna = mine("anna");
        assertThat(anna.getInt("series.level"), equalTo(1));
        assertThat(anna.getInt("series.total"), equalTo(1));
        // The fall is no longer told, the level won back is
        assertThat(news("anna"), not(hasItem("LEVEL_DOWN 0")));
        assertThat(news("anna"), hasItem("LEVEL_UP 1"));
        // Excused is excused
        assertThat(get(petra, TEAM).statusCode(200).extract().jsonPath()
                .getMap("find { it.person.id == '" + ANNA + "' }.miss"), nullValue());
        post(petra, excuse, "").statusCode(409).body("rule", equalTo("ERR-75"));
        // Evaluating again does not count the week a second time
        assertThat(mine("anna").getInt("series.level"), equalTo(1));
    }
}
