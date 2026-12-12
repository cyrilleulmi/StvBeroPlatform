package ch.stvbero.platform.achievement;

import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

/**
 * ERR-73 to ERR-75, ERR-82 to ERR-84: what coaches and admins see of a team and do with achievements by hand. They
 * give any achievement, remove one, reset one, take a single award back and excuse a missed week. Seed:
 * docs/test-data.md; Petra coaches Team 1, Anna and Lea play in it.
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
    /** What Anna has of an achievement in Team 1, for removing ({@code DELETE}) and resetting ({@code /reset}). */
    static final String OF_ANNA = TEAM + "/persons/" + ANNA + "/achievements/";

    @Inject
    EntityManager em;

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

    private static ValidatableResponse put(String session, String path, String body) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON).body(body).put(path).then();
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
        assertThat(token.get("trophy"), equalTo(false));
        // The coach sees what she has of it (ERR-82): one token of this season, and with it the trophy (ERR-46)
        Map<String, Object> has = given.getMap("earned.find { it.achievement == 'TOKEN_FIGHT' }");
        assertThat(has.get("count"), equalTo(1));
        assertThat(has.get("value"), equalTo(1));
        assertThat(has.get("holding"), equalTo(true));
        assertThat(given.getInt("series.level"), equalTo(0));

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
    void err83ACoachGivesStarsTrophiesAndBeatenOpponentsToo() {
        on();
        String petra = login("petra");
        int before = mine("anna").getInt("points");
        // One that counts: the next star, with the points of the rarity of that star (E-235)
        JsonPath one = post(petra, TEAM, give(ANNA, "PRACTICES", null)).statusCode(200).extract().jsonPath();
        assertThat(one.getMap("recent.find { it.achievement == 'PRACTICES' }").get("level"), equalTo(1));
        assertThat(one.getInt("points"), equalTo(before + 10));
        post(petra, TEAM, give(ANNA, "PRACTICES", null)).statusCode(200).body("points", equalTo(before + 10 + 25));
        assertThat(earned(mine("anna"), false, "PRACTICES").get("count"), equalTo(2));
        // The next evaluation leaves the stars a coach gave
        assertThat(earned(mine("anna"), false, "PRACTICES").get("count"), equalTo(2));
        for (int star = 3; star <= 5; star++) {
            post(petra, TEAM, give(ANNA, "PRACTICES", null)).statusCode(200);
        }
        assertThat(earned(mine("anna"), false, "PRACTICES").get("count"), equalTo(5));
        post(petra, TEAM, give(ANNA, "PRACTICES", null)).statusCode(409).body("rule", equalTo("ERR-83"));

        // A challenge trophy: she holds it until a coach removes it, whatever the rules count
        JsonPath trophy = post(petra, TEAM, give(ANNA, "TOP_SCORER", "Topskorerin am Turnier")).statusCode(200).extract()
                .jsonPath();
        assertThat(trophy.getMap("recent.find { it.achievement == 'TOP_SCORER' }").get("trophy"), equalTo(true));
        assertThat(trophy.getMap("earned.find { it.achievement == 'TOP_SCORER' }").get("holding"), equalTo(true));
        Map<String, Object> held = earned(mine("anna"), false, "TOP_SCORER");
        assertThat(held.get("holding"), equalTo(true));
        assertThat(held.get("held"), equalTo(1));
        assertThat(news("anna"), hasItem("TROPHY TOP_SCORER"));
        assertThat(earned(mine("anna"), false, "TOP_SCORER").get("holding"), equalTo(true));
        post(petra, TEAM, give(ANNA, "TOP_SCORER", null)).statusCode(409).body("rule", equalTo("ERR-83"));

        // A beaten opponent needs its name
        post(petra, TEAM, give(ANNA, "BEATEN", null)).statusCode(422).body("rule", equalTo("ERR-83"));
        post(petra, TEAM, "{\"personId\":\"" + ANNA + "\",\"achievement\":\"BEATEN\",\"subject\":\" Red Devils \"}")
                .statusCode(200);
        Map<String, Object> beaten = earned(mine("anna"), false, "BEATEN");
        assertThat(beaten.get("subject"), equalTo("Red Devils"));
        // A win a coach gives is one of the current season (ERR-35)
        assertThat(beaten.get("season"), equalTo(2026));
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
        // No token is left, and the trophy that came with it went back (ERR-46)
        assertThat(earned(anna, false, "TOKEN_FIGHT").get("count"), equalTo(0));
        assertThat(earned(anna, false, "TOKEN_FIGHT").get("holding"), equalTo(false));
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
    void err84ACoachRemovesTheNewestAwardOfAnAchievement() {
        on();
        String petra = login("petra");
        given().delete(OF_ANNA + "TOKEN_FIGHT").then().statusCode(401);
        delete(login("anna"), OF_ANNA + "TOKEN_FIGHT").statusCode(403);
        // She has none; who is not in the team has nothing here
        delete(petra, OF_ANNA + "TOKEN_FIGHT").statusCode(409).body("rule", equalTo("ERR-84"));
        delete(petra, TEAM + "/persons/" + ALEX + "/achievements/TOKEN_FIGHT").statusCode(422);
        delete(petra, OF_ANNA + "NOTHING").statusCode(404);

        // Of what is earned again and again: one at a time
        int before = mine("anna").getInt("points");
        post(petra, TEAM, give(ANNA, "TOKEN_FIGHT", null)).statusCode(200);
        post(petra, TEAM, give(ANNA, "TOKEN_FIGHT", null)).statusCode(200);
        delete(petra, OF_ANNA + "TOKEN_FIGHT").statusCode(200).body("points", equalTo(before + 10))
                .body("earned.find { it.achievement == 'TOKEN_FIGHT' }.count", equalTo(1))
                .body("earned.find { it.achievement == 'TOKEN_FIGHT' }.holding", equalTo(true));
        delete(petra, OF_ANNA + "TOKEN_FIGHT").statusCode(200).body("points", equalTo(before))
                .body("earned.find { it.achievement == 'TOKEN_FIGHT' }.holding", equalTo(false));
        delete(petra, OF_ANNA + "TOKEN_FIGHT").statusCode(409);

        // Of one that counts: the highest star
        post(petra, TEAM, give(ANNA, "PRACTICES", null)).statusCode(200);
        JsonPath two = post(petra, TEAM, give(ANNA, "PRACTICES", null)).statusCode(200).extract().jsonPath();
        delete(petra, OF_ANNA + "PRACTICES").statusCode(200)
                .body("earned.find { it.achievement == 'PRACTICES' }.count", equalTo(1));
        post(petra, TEAM, give(ANNA, "PRACTICES", null)).statusCode(200)
                .body("earned.find { it.achievement == 'PRACTICES' }.count", equalTo(2));
        // Taking the first star back takes the stars above it along (ERR-74)
        List<Map<String, Object>> recent = two.getList("recent");
        String first = recent.stream().filter(r -> "PRACTICES".equals(r.get("achievement"))
                && Integer.valueOf(1).equals(r.get("level"))).findFirst().orElseThrow().get("id").toString();
        delete(petra, BY_HAND + "/awards/" + first).statusCode(204);
        assertThat(earned(mine("anna"), false, "PRACTICES"), nullValue());

        // Of a challenge trophy: the trophy she holds
        post(petra, TEAM, give(ANNA, "TOP_SCORER", null)).statusCode(200);
        delete(petra, OF_ANNA + "TOP_SCORER").statusCode(200);
        assertThat(earned(mine("anna"), false, "TOP_SCORER"), nullValue());

        // Of the beaten opponents: the one that is named
        String beaten = "{\"personId\":\"" + ANNA + "\",\"achievement\":\"BEATEN\",\"subject\":\"%s\"}";
        post(petra, TEAM, beaten.formatted("Red Devils")).statusCode(200);
        post(petra, TEAM, beaten.formatted("Wild Goose")).statusCode(200);
        given().cookie("stv_session", petra).queryParam("subject", "Red Devils").delete(OF_ANNA + "BEATEN").then()
                .statusCode(200);
        assertThat(earned(mine("anna"), false, "BEATEN").get("subject"), equalTo("Wild Goose"));
    }

    @Test
    void err84ACoachResetsAnAchievement() {
        on();
        String petra = login("petra");
        given().post(OF_ANNA + "TOKEN_FIGHT/reset").then().statusCode(401);
        post(login("anna"), OF_ANNA + "TOKEN_FIGHT/reset", "").statusCode(403);
        post(petra, TEAM + "/persons/" + ALEX + "/achievements/TOKEN_FIGHT/reset", "").statusCode(422);
        // Resetting what she has nothing of changes nothing
        int before = mine("anna").getInt("points");
        post(petra, OF_ANNA + "TOKEN_FIGHT/reset", "").statusCode(200).body("points", equalTo(before));

        // Everything she has of it is gone at once, and its trophy with it
        for (int i = 0; i < 3; i++) {
            post(petra, TEAM, give(ANNA, "TOKEN_FIGHT", null)).statusCode(200);
        }
        post(petra, OF_ANNA + "TOKEN_FIGHT/reset", "").statusCode(200).body("points", equalTo(before));
        JsonPath anna = mine("anna");
        assertThat(earned(anna, false, "TOKEN_FIGHT"), nullValue());
        assertThat(anna.getInt("points"), equalTo(before));
        // She can get it again
        post(petra, TEAM, give(ANNA, "TOKEN_FIGHT", null)).statusCode(200)
                .body("earned.find { it.achievement == 'TOKEN_FIGHT' }.count", equalTo(1));

        // One that counts starts at zero: two practices are counted, a coach gave the first star
        respond("anna", E01);
        clock("2026-11-23T06:00:00+01:00");
        assertThat(earned(mine("anna"), false, "PRACTICES").get("value"), equalTo(2));
        post(petra, TEAM, give(ANNA, "PRACTICES", null)).statusCode(200);
        post(petra, OF_ANNA + "PRACTICES/reset", "").statusCode(200)
                .body("earned.find { it.achievement == 'PRACTICES' }.count", equalTo(0))
                .body("earned.find { it.achievement == 'PRACTICES' }.value", equalTo(0));
        // The next evaluation does not bring back what was counted before
        assertThat(earned(mine("anna"), false, "PRACTICES").get("value"), equalTo(0));
        assertThat(earned(mine("anna"), false, "PRACTICES").get("count"), equalTo(0));
        // The stars can be earned again
        post(petra, TEAM, give(ANNA, "PRACTICES", null)).statusCode(200)
                .body("earned.find { it.achievement == 'PRACTICES' }.count", equalTo(1));
    }

    @Test
    void err85ACoachSeesWhatEverybodyGotInTheLastFourWeeks() {
        on();
        String petra = login("petra");
        String anna = "find { it.person.id == '" + ANNA + "' }.";
        // Before anything is given she has nothing of the tokens
        assertThat(get(petra, TEAM).statusCode(200).extract().jsonPath().getMap(anna + "lately.by.find { it.achievement == 'TOKEN_FIGHT' }"),
                nullValue());
        post(petra, TEAM, give(ANNA, "TOKEN_FIGHT", null)).statusCode(200);
        post(petra, TEAM, give(ANNA, "TOKEN_MOOD", null)).statusCode(200);
        JsonPath given = post(petra, TEAM, give(ANNA, "TOKEN_FIGHT", null)).statusCode(200).extract().jsonPath();
        // Every token counts once, the most frequent first; the trophies that came with them are not counted again
        // and have no line of their own (ERR-46)
        assertThat(given.getInt("lately.by.find { it.achievement == 'TOKEN_FIGHT' }.count"), equalTo(2));
        assertThat(given.getInt("lately.by.find { it.achievement == 'TOKEN_MOOD' }.count"), equalTo(1));
        assertThat(given.getString("lately.by[0].achievement"), equalTo("TOKEN_FIGHT"));
        int awards = given.getInt("lately.awards");
        assertThat(given.getInt("lately.byHand"), equalTo(3));
        assertThat(awards, equalTo(given.getList("lately.by.count", Integer.class).stream().mapToInt(Integer::intValue).sum()));
        assertThat(given.getList("recent.findAll { it.trophy }"), empty());
        assertThat(given.getMap("earned.find { it.achievement == 'TOKEN_FIGHT' }").get("holding"), equalTo(true));
        // What a coach takes back no longer counts
        delete(petra, OF_ANNA + "TOKEN_MOOD").statusCode(200).body("lately.awards", equalTo(awards - 1))
                .body("lately.byHand", equalTo(2));

        // Four weeks later they are no longer of the last four weeks, but still hers
        clock(OffsetDateTime.parse(now()).plus(ByHandService.LATELY).plusHours(1).toString());
        JsonPath later = get(petra, TEAM).statusCode(200).extract().jsonPath();
        assertThat(later.getMap(anna + "lately.by.find { it.achievement == 'TOKEN_FIGHT' }"), nullValue());
        assertThat(later.getInt(anna + "lately.byHand"), equalTo(0));
        assertThat(later.getInt(anna + "earned.find { it.achievement == 'TOKEN_FIGHT' }.count"), equalTo(2));
    }

    /** The time of the backend right now. */
    private static String now() {
        return given().get("/api/test/clock").then().statusCode(200).extract().jsonPath().getString("now");
    }

    @Test
    void err84WhatWasCountedBeforeAResetNoLongerCounts() {
        assertThat(Awards.since(Achievement.PRACTICES, 60, null), equalTo(60));
        assertThat(Awards.since(Achievement.PRACTICES, 60, 60), equalTo(0));
        assertThat(Awards.since(Achievement.PRACTICES, 72, 60), equalTo(12));
        // The longest run is no sum: it counts again once it is longer than it was
        assertThat(Awards.since(Achievement.HOT_STICK, 5, 5), equalTo(0));
        assertThat(Awards.since(Achievement.HOT_STICK, 4, 5), equalTo(0));
        assertThat(Awards.since(Achievement.HOT_STICK, 6, 5), equalTo(6));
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

    // ------------------------------------------------------------------ Through the API what the rules count long

    /** Anna's events of her teams whose deadline falls in the week of that Monday. */
    @SuppressWarnings("unchecked")
    private List<Object> eventsOfAnnaWithTheDeadlineInTheWeekOf(String monday) {
        return QuarkusTransaction.requiringNew().call(() -> em.createNativeQuery("""
                        select distinct e.id from event e join event_team et on et.event_id = e.id
                        join team_membership m on m.team_id = et.team_id and m.season_id = e.season_id
                        where m.person_id = cast(?1 as uuid) and e.status = 'PLANNED'
                        and e.starts_at - make_interval(hours => e.response_deadline_hours) >= cast(?2 as date)
                        and e.starts_at - make_interval(hours => e.response_deadline_hours) < cast(?2 as date) + 7""")
                .setParameter(1, ANNA).setParameter(2, monday).getResultList());
    }

    @Test
    void err75AnExcusedWeekKeepsTheWeeksOnTimeAfterIt() {
        on();
        String petra = login("petra");
        // Week 16.11.: on time (level 1). Week 23.11.: missed (level 0). Week 30.11.: on time again (level 1).
        respond("anna", E01);
        clock("2026-11-23T06:00:00+01:00");
        assertThat(mine("anna").getInt("series.level"), equalTo(1));
        clock("2026-11-30T06:00:00+01:00");
        assertThat(mine("anna").getInt("series.level"), equalTo(0));
        List<Object> nextWeek = eventsOfAnnaWithTheDeadlineInTheWeekOf("2026-11-30");
        assertThat(nextWeek.size(), greaterThan(0));
        nextWeek.forEach(event -> respond("anna", event.toString()));
        clock("2026-12-07T06:00:00+01:00");
        JsonPath before = mine("anna");
        assertThat(before.getInt("series.level"), equalTo(1));
        assertThat(before.getInt("series.total"), equalTo(2));

        post(petra, BY_HAND + "/persons/" + ANNA + "/excuse", "").statusCode(204);
        // What she had before the missed week, plus the week on time after it
        JsonPath after = mine("anna");
        assertThat(after.getInt("series.level"), equalTo(2));
        assertThat(after.getInt("series.total"), equalTo(2));
        assertThat(news("anna"), hasItem("LEVEL_UP 2"));
        // Evaluating again later does not count the weeks a second time
        clock("2026-12-07T18:00:00+01:00");
        assertThat(mine("anna").getInt("series.level"), equalTo(2));
    }

    @Test
    void err25HundredWeeksOnTimeGiveTheHundredInHerTeams() {
        on();
        // 99 weeks on time are already behind her; the series counts on from the week of 16.11.
        QuarkusTransaction.requiringNew().run(() -> em.createNativeQuery("""
                        insert into answer_series (person_id, level, weeks, best, total, counted_to)
                        values (cast(?1 as uuid), 18, 0, 18, 99, date '2026-11-16')""")
                .setParameter(1, ANNA).executeUpdate());
        assertThat(earned(mine("anna"), false, "HUNDRED"), nullValue());

        respond("anna", E01);
        clock("2026-11-23T06:00:00+01:00");
        JsonPath anna = mine("anna");
        assertThat(anna.getInt("series.total"), equalTo(100));
        assertThat(earned(anna, false, "HUNDRED").get("count"), equalTo(1));
        // It is there once, also when she is evaluated again
        clock("2026-11-30T06:00:00+01:00");
        assertThat(earned(mine("anna"), false, "HUNDRED").get("count"), equalTo(1));
    }

    @Test
    void err25CollectorCountsTheDifferentAchievementsAlsoGivenByHand() {
        on();
        // «Sammelfieber» is off until the club switches it on
        given().cookie("stv_session", login("alex")).contentType(ContentType.JSON).body("{\"enabled\":true,\"look\":0}")
                .put("/api/achievements/settings/club/ACTIVE/achievements/COLLECTOR").then().statusCode(200);
        mine("anna");
        @SuppressWarnings("unchecked")
        List<String> had = QuarkusTransaction.requiringNew().call(() -> em.createNativeQuery("""
                        select distinct achievement from achievement_award where person_id = cast(?1 as uuid)
                        and revoked_at is null and achievement not in ('SERIES_UP', 'SERIES_DOWN', 'SERIES_BACK')""")
                .setParameter(1, ANNA).getResultList());
        // A token first: it can be given again
        List<Achievement> fresh = java.util.stream.Stream.concat(java.util.stream.Stream.of(Achievement.TOKEN_FIGHT),
                        Arrays.stream(Achievement.values()).filter(a -> a != Achievement.TOKEN_FIGHT))
                .filter(a -> a.scope == AchievementScope.TEAM && a.enabledByDefault() && a != Achievement.BEATEN
                        && !had.contains(a.name()))
                .toList();
        String petra = login("petra");
        int first = 10 - had.size();
        for (int i = 0; i < first - 1; i++) {
            post(petra, TEAM, give(ANNA, fresh.get(i).name(), null)).statusCode(200);
        }
        assertThat(earned(mine("anna"), true, "COLLECTOR"), nullValue());
        // The same achievement again is not a different one
        post(petra, TEAM, give(ANNA, "TOKEN_FIGHT", null)).statusCode(200);
        assertThat(earned(mine("anna"), true, "COLLECTOR"), nullValue());
        // The tenth different one gives the first star, the 25th the second
        post(petra, TEAM, give(ANNA, fresh.get(first - 1).name(), null)).statusCode(200);
        assertThat(earned(mine("anna"), true, "COLLECTOR").get("count"), equalTo(1));
        for (int i = first; i < first + 14; i++) {
            post(petra, TEAM, give(ANNA, fresh.get(i).name(), null)).statusCode(200);
        }
        assertThat(earned(mine("anna"), true, "COLLECTOR").get("count"), equalTo(1));
        post(petra, TEAM, give(ANNA, fresh.get(first + 14).name(), null)).statusCode(200);
        assertThat(earned(mine("anna"), true, "COLLECTOR").get("count"), equalTo(2));
    }

    // ------------------------------------------------------------------ ERR-86: points by hand

    private static String points(String person, int points, String note) {
        return "{" + (person == null ? "" : "\"personId\":\"" + person + "\",") + "\"points\":" + points
                + (note == null ? "" : ",\"note\":\"" + note + "\"") + "}";
    }

    @Test
    void err86ACoachGivesAndTakesPointsOfOneMember() {
        String petra = login("petra");
        String path = TEAM + "/points";
        post(petra, path, points(ANNA, 20, null)).statusCode(404);
        on();
        given().contentType(ContentType.JSON).body(points(ANNA, 20, null)).post(path).then().statusCode(401);
        post(login("anna"), path, points(ANNA, 20, null)).statusCode(403);
        post(petra, path, points(ANNA, 0, null)).statusCode(422).body("rule", equalTo("ERR-86"));
        post(petra, path, points(ANNA, 1001, null)).statusCode(400);
        post(petra, path, points(ALEX, 20, null)).statusCode(422);

        int before = mine("anna").getInt("points");
        JsonPath members = post(petra, path, points(ANNA, 20, "Hat das Material versorgt")).statusCode(200)
                .extract().jsonPath();
        assertThat(anna(members).get("points"), equalTo(before + 20));
        Map<String, Object> gift = members.getMap("find { it.person.id == '" + ANNA + "' }.gifts[0]");
        assertThat(gift.get("points"), equalTo(20));
        assertThat(gift.get("note"), equalTo("Hat das Material versorgt"));
        assertThat(gift.get("team"), equalTo(false));
        // Taken: below zero, and the account can fall below zero
        clock("2026-11-16T08:00:00+01:00");
        post(petra, path, points(ANNA, -1000, null)).statusCode(200);
        assertThat(mine("anna").getInt("points"), equalTo(before + 20 - 1000));
        // The banner tells her, with what the coach wrote
        JsonPath news = get(login("anna"), "/api/achievements/news").statusCode(200).extract().jsonPath();
        assertThat(news.getList("news.findAll { it.kind == 'POINTS' }.points"), equalTo(List.of(20, -1000)));
        assertThat(news.getList("news.findAll { it.kind == 'POINTS' }.name"),
                equalTo(java.util.Arrays.asList("Hat das Material versorgt", null)));
        // Told once
        List<String> ids = news.getList("news.findAll { it.kind == 'POINTS' }.id");
        post(login("anna"), "/api/achievements/news/seen", "{\"ids\":[\"" + String.join("\",\"", ids) + "\"]}")
                .statusCode(204);
        assertThat(get(login("anna"), "/api/achievements/news").statusCode(200).extract().jsonPath()
                .getList("news.findAll { it.kind == 'POINTS' }"), empty());
    }

    @Test
    void err86ACoachGivesPointsToTheWholeTeamThatIsWhoTakesPart() {
        on();
        String petra = login("petra");
        // Lea has switched the achievements off for herself: she gets nothing
        put(login("lea"), "/api/achievements/participation", "{\"enabled\":false}");
        Map<String, Integer> before = new java.util.HashMap<>();
        JsonPath members = get(petra, TEAM).statusCode(200).extract().jsonPath();
        for (Map<String, Object> m : members.<Map<String, Object>>getList("")) {
            before.put((String) ((Map<?, ?>) m.get("person")).get("id"), (Integer) m.get("points"));
        }
        JsonPath after = post(petra, TEAM + "/points", points(null, 15, "Turniersieg")).statusCode(200)
                .extract().jsonPath();
        for (Map<String, Object> m : after.<Map<String, Object>>getList("")) {
            String id = (String) ((Map<?, ?>) m.get("person")).get("id");
            if (Boolean.TRUE.equals(m.get("takesPart"))) {
                assertThat(id, m.get("points"), equalTo(before.get(id) + 15));
                assertThat(after.getBoolean("find { it.person.id == '" + id + "' }.gifts[0].team"), equalTo(true));
            }
        }
        assertThat(after.getBoolean("find { it.person.id == '" + AchievementsTest.LEA + "' }.takesPart"), equalTo(false));
        post(petra, TEAM + "/points", points(AchievementsTest.LEA, 15, null)).statusCode(409).body("rule", equalTo("ERR-79"));
        // Points a coach gave stay when the team switches an achievement or all of it off and on (E-252)
        int anna = mine("anna").getInt("points");
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body("{\"enabled\":false}")
                .put("/api/achievements/settings/teams/" + TEAM_1 + "/enabled").then().statusCode(204);
        post(petra, TEAM + "/points", points(null, 15, null)).statusCode(409).body("rule", equalTo("ERR-78"));
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body("{\"enabled\":true}")
                .put("/api/achievements/settings/teams/" + TEAM_1 + "/enabled").then().statusCode(204);
        assertThat(mine("anna").getInt("points"), equalTo(anna));
    }
}
