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

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

/**
 * Achievements (ERR): the switch of the club, the settings, the series, what is earned and told, and the vote
 * after a match day. Seed: docs/test-data.md; the test data set is a club that switched achievements off, so every
 * test switches them on on Monday 16.11.2026 – nothing before that day counts (ERR-06).
 */
@QuarkusTest
class AchievementsTest {

    static final String TEAM_1 = "10000000-0000-4000-8000-000000000001";
    static final String TEAM_2 = "10000000-0000-4000-8000-000000000002";
    static final String ANNA = "20000000-0000-4000-8000-000000000005";
    static final String LEA = "20000000-0000-4000-8000-000000000006";
    static final String SARA = "20000000-0000-4000-8000-000000000008";
    static final String KIM = "20000000-0000-4000-8000-000000000011";
    static final String ZOE = "20000000-0000-4000-8000-000000000014";
    /** Practice Tue 17.11. (Team 1 + 2), practice Thu 19.11. (Team 1), match days Sun 22.11. (Team 1), Sat 28.11. (Team 2). */
    static final String E01 = "40000000-0000-4000-8000-000000000001";
    static final String E02 = "40000000-0000-4000-8000-000000000002";
    static final String E04 = "40000000-0000-4000-8000-000000000004";
    static final String E05 = "40000000-0000-4000-8000-000000000005";
    static final String MATCH_03 = "50000000-0000-4000-8000-000000000003";

    @Inject
    EntityManager em;

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static ValidatableResponse get(String session, String path) {
        return given().cookie("stv_session", session).get(path).then();
    }

    private static ValidatableResponse put(String session, String path, String body) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON).body(body).put(path).then();
    }

    private static ValidatableResponse post(String session, String path, String body) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON).body(body).post(path).then();
    }

    private static void clock(String now) {
        given().contentType(ContentType.JSON).body("{\"now\":\"" + now + "\"}").put("/api/test/clock").then().statusCode(204);
    }

    private static void on() {
        put(login("alex"), "/api/achievements/settings/enabled", "{\"enabled\":true}").statusCode(204);
    }

    private static void respond(String key, String event, String status) {
        put(login(key), "/api/events/" + event + "/responses/me", "{\"status\":\"" + status + "\""
                + ("MAYBE".equals(status) ? ",\"comment\":\"Mal sehen\"" : "") + "}").statusCode(200);
    }

    private static String setting(boolean enabled, int look, String name) {
        return "{\"enabled\":" + enabled + ",\"look\":" + look + (name == null ? "" : ",\"name\":\"" + name + "\"") + "}";
    }

    /** What the person has of an achievement in a team ({@code null}: for the club), or {@code null}. */
    private static Map<String, Object> earned(JsonPath mine, String team, String achievement) {
        List<Map<String, Object>> list = team == null ? mine.getList("club.earned")
                : mine.getList("teams.find { it.team.id == '" + team + "' }.earned");
        return list.stream().filter(e -> achievement.equals(e.get("achievement"))).findFirst().orElse(null);
    }

    private static JsonPath mine(String key) {
        return get(login(key), "/api/achievements/me").statusCode(200).extract().jsonPath();
    }

    private static List<String> news(String key) {
        JsonPath json = get(login(key), "/api/achievements/news").statusCode(200).extract().jsonPath();
        List<Map<String, Object>> news = json.getList("news");
        return news.stream().map(n -> n.get("kind") + (n.get("achievement") == null ? "" : " " + n.get("achievement"))
                + (n.get("level") == null ? "" : " " + n.get("level"))).toList();
    }

    // ------------------------------------------------------------------ ERR-01: the switch of the club

    @Test
    void err01OnByDefaultFromTheDayTheyAreFirstUsed() {
        QuarkusTransaction.requiringNew().run(() -> em.createNativeQuery("delete from achievement_club").executeUpdate());
        String anna = login("anna");
        get(anna, "/api/achievements/news").statusCode(200).body("enabled", equalTo(true));
        get(anna, "/api/tiles").statusCode(200).body("id", hasItem("errungenschaften"));
        get(login("alex"), "/api/achievements/settings").statusCode(200).body("enabled", equalTo(true));
        // Opening them is the first use: from that day on they count, and the day stays when they are switched
        // off and on again later
        get(anna, "/api/achievements/me").statusCode(200);
        assertThat(startedOn(), equalTo("2026-11-16"));
        clock("2026-11-30T06:00:00+01:00");
        put(login("alex"), "/api/achievements/settings/enabled", "{\"enabled\":false}").statusCode(204);
        get(anna, "/api/achievements/me").statusCode(404);
        on();
        assertThat(startedOn(), equalTo("2026-11-16"));
    }

    private String startedOn() {
        return QuarkusTransaction.requiringNew().call(() -> String.valueOf(
                em.createNativeQuery("select started_on from achievement_club").getSingleResult()));
    }

    @Test
    void err01OffInTheTestDataSetUntilAnAdminSwitchesThemOn() {
        String anna = login("anna");
        get(anna, "/api/achievements/news").statusCode(200).body("enabled", equalTo(false)).body("news", empty());
        get(anna, "/api/achievements/me").statusCode(404);
        get(anna, "/api/achievements/mvps").statusCode(200).body("", empty());
        get(anna, "/api/events/" + E04 + "/vote").statusCode(404);
        get(anna, "/api/tiles").statusCode(200).body("id", not(hasItem("errungenschaften")));
        post(anna, "/api/achievements/mascot", "").statusCode(204);

        put(login("petra"), "/api/achievements/settings/enabled", "{\"enabled\":true}").statusCode(403);
        put(login("alex"), "/api/achievements/settings/enabled", "{}").statusCode(400);
        on();
        get(anna, "/api/achievements/news").statusCode(200).body("enabled", equalTo(true));
        get(anna, "/api/tiles").statusCode(200).body("id", hasItem("errungenschaften"));
        get(login("petra"), "/api/achievements/settings").statusCode(200).body("enabled", equalTo(true));
        // The easter egg did not count while they were off
        assertThat(earned(mine("anna"), null, "MASCOT"), nullValue());

        put(login("alex"), "/api/achievements/settings/enabled", "{\"enabled\":false}").statusCode(204);
        get(anna, "/api/achievements/me").statusCode(404);
    }

    private static String createEvent(String type, String start, String end) {
        return given().cookie("stv_session", login("petra")).contentType(ContentType.JSON).body("""
                        {"type":"%s","title":"Grillabend","start":"%s","end":"%s","teamIds":["%s"]}"""
                        .formatted(type, start, end, TEAM_1))
                .post("/api/events").then().statusCode(201).extract().path("id");
    }

    @Test
    void err23LightningForAnAnswerWithinAnHourAfterAnAnlassAppeared() {
        on();
        // Created at 06:00, Anna answers at 06:59: «Blitzmerker»; Lea answers at 07:01: too late
        String party = createEvent("OTHER", "2026-12-05T18:00:00+01:00", "2026-12-05T22:00:00+01:00");
        String practice = createEvent("PRACTICE", "2026-12-03T18:00:00+01:00", "2026-12-03T20:00:00+01:00");
        clock("2026-11-16T06:59:00+01:00");
        respond("anna", party, "ATTENDING");
        // A practice does not count, however quick
        respond("lea", practice, "ATTENDING");
        clock("2026-11-16T07:01:00+01:00");
        respond("lea", party, "ATTENDING");
        assertThat(earned(mine("anna"), null, "LIGHTNING").get("count"), equalTo(1));
        assertThat(earned(mine("lea"), null, "LIGHTNING"), nullValue());
    }

    @Test
    void err23RescueIsOnAndGivenOnlyByHand() {
        on();
        JsonPath catalogue = get(login("anna"), "/api/achievements/catalogue").statusCode(200).extract().jsonPath();
        assertThat(catalogue.getBoolean("find { it.achievement == 'RESCUE' }.enabledByDefault"), equalTo(true));
        assertThat(catalogue.getBoolean("find { it.achievement == 'RESCUE' }.computed"), equalTo(false));
        assertThat(catalogue.getList("achievement"), not(hasItem("PENALTY_HOLDER")));
        post(login("petra"), "/api/achievements/by-hand/teams/" + TEAM_1,
                "{\"personId\":\"" + SARA + "\",\"achievement\":\"RESCUE\"}").statusCode(200);
        assertThat(earned(mine("sara"), TEAM_1, "RESCUE").get("count"), equalTo(1));
    }

    @Test
    void err20TheCatalogueSaysWhatDecidesAboutEveryAchievement() {
        given().get("/api/achievements/catalogue").then().statusCode(401);
        JsonPath json = get(login("anna"), "/api/achievements/catalogue").statusCode(200).extract().jsonPath();
        assertThat(json.getList("achievement"), hasSize(Achievement.values().length));
        Map<String, Object> practices = json.getMap("find { it.achievement == 'PRACTICES' }");
        assertThat(practices.get("scope"), equalTo("TEAM"));
        assertThat(practices.get("kind"), equalTo("STARS"));
        assertThat(practices.get("stars"), equalTo(List.of(10, 25, 50, 100, 250)));
        // Every star has its rarity and its points (E-235)
        assertThat(practices.get("starRarities"), equalTo(List.of("COMMON", "RARE", "RARE", "EPIC", "LEGENDARY")));
        assertThat(practices.get("starPoints"), equalTo(List.of(10, 25, 25, 50, 100)));
        assertThat(json.getList("find { it.achievement == 'FIRST' }.starRarities"), hasSize(0));
        // The «Phönix» is legendary (E-234); a token is a challenge trophy (ERR-46)
        assertThat(json.getString("find { it.achievement == 'COMEBACK' }.rarity"), equalTo("LEGENDARY"));
        assertThat(json.getString("find { it.achievement == 'TOKEN_FIGHT' }.kind"), equalTo("HOLDER"));
        assertThat(json.getBoolean("find { it.achievement == 'TOKEN_FIGHT' }.trophy"), equalTo(true));
        Map<String, Object> loeli = json.getMap("find { it.achievement == 'NO_SHOW' }");
        assertThat(loeli.get("rarity"), equalTo("LOELI"));
        assertThat(loeli.get("secret"), equalTo(true));
        assertThat(loeli.get("enabledByDefault"), equalTo(false));
        assertThat(json.getBoolean("find { it.achievement == 'RESCUE' }.computed"), equalTo(false));
        assertThat(json.getBoolean("find { it.achievement == 'LIGHTNING' }.computed"), equalTo(true));
        assertThat(json.getInt("find { it.achievement == 'TENTH_GOAL' }.looks"), equalTo(2));
    }

    // ------------------------------------------------------------------ ERR-02 to ERR-04: settings

    @Test
    void err02CoachesSetTheirTeamsAndAdminsTheClub() {
        on();
        String petra = login("petra");
        get(login("anna"), "/api/achievements/settings").statusCode(403);
        JsonPath all = get(petra, "/api/achievements/settings").statusCode(200).extract().jsonPath();
        assertThat(all.getList("teams.team.name"), contains("Team 1", "Team 2", "Team 3"));
        assertThat(all.getList("club.audience"), contains("ACTIVE", "JUNIOR"));
        assertThat(all.getBoolean("teams[0].settings.find { it.achievement == 'TENTH_GOAL' }.enabled"), equalTo(true));
        assertThat(all.getInt("teams[0].settings.find { it.achievement == 'TENTH_GOAL' }.look"), equalTo(0));
        assertThat(all.getBoolean("teams[0].settings.find { it.achievement == 'NO_SHOW' }.enabled"), equalTo(false));
        // Junior teams get the tamer look of what belongs to the club
        assertThat(all.getInt("club[1].settings.find { it.achievement == 'WEEK_DONE' }.look"), equalTo(1));
        assertThat(all.getList("teams[0].settings.achievement"), not(hasItem("WEEK_DONE")));

        String path = "/api/achievements/settings/teams/" + TEAM_1 + "/achievements/";
        put(login("anna"), path + "TENTH_GOAL", setting(true, 1, null)).statusCode(403);
        put(petra, path + "TENTH_GOAL", setting(true, 1, " Prosecco ")).statusCode(200)
                .body("look", equalTo(1)).body("name", equalTo("Prosecco"));
        put(petra, path + "FIRST", setting(false, 0, null)).statusCode(200).body("enabled", equalTo(false));
        put(petra, path + "TENTH_GOAL", setting(true, 2, null)).statusCode(400);
        put(petra, path + "TENTH_GOAL", "{\"enabled\":true}").statusCode(400);
        put(petra, path + "WEEK_DONE", setting(true, 0, null)).statusCode(422).body("rule", equalTo("ERR-02"));
        put(petra, "/api/achievements/settings/teams/10000000-0000-4000-8000-000000000099/achievements/FIRST",
                setting(true, 0, null)).statusCode(404);
        put(petra, path + "NOTHING", setting(true, 0, null)).statusCode(404);

        String club = "/api/achievements/settings/club/ACTIVE/achievements/";
        put(petra, club + "WEEK_DONE", setting(true, 1, null)).statusCode(403);
        put(login("alex"), club + "WEEK_DONE", setting(true, 1, "Wochenheld")).statusCode(200);
        put(login("alex"), club + "FIRST", setting(true, 0, null)).statusCode(422);

        // What applies reaches the people of the team
        JsonPath anna = mine("anna");
        assertThat(anna.getString("audience"), equalTo("ACTIVE"));
        assertThat(anna.getList("teams.team.name"), contains("Team 1"));
        assertThat(anna.getString("teams[0].settings.find { it.achievement == 'TENTH_GOAL' }.name"), equalTo("Prosecco"));
        assertThat(anna.getBoolean("teams[0].settings.find { it.achievement == 'FIRST' }.enabled"), equalTo(false));
        assertThat(anna.getString("club.settings.find { it.achievement == 'WEEK_DONE' }.name"), equalTo("Wochenheld"));
        // Team 2 is untouched
        JsonPath lea = mine("lea");
        assertThat(lea.getList("teams.team.name"), contains("Team 1", "Team 2"));
        assertThat(lea.getString("teams[1].settings.find { it.achievement == 'TENTH_GOAL' }.name"), nullValue());
    }

    @Test
    void err04AJuniorTeamGetsTheTamerLooksAndALoeliIsUpToTheCoaches() {
        on();
        String petra = login("petra");
        String team = "/api/achievements/settings/teams/" + TEAM_1;
        put(petra, team + "/achievements/NO_SHOW", setting(true, 0, null)).statusCode(200);
        put(login("anna"), team + "/junior", "{\"junior\":true}").statusCode(403);
        put(petra, team + "/junior", "{}").statusCode(400);
        put(petra, "/api/achievements/settings/teams/10000000-0000-4000-8000-000000000099/junior",
                "{\"junior\":true}").statusCode(404);
        put(petra, team + "/junior", "{\"junior\":true}").statusCode(204);

        JsonPath all = get(petra, "/api/achievements/settings").statusCode(200).extract().jsonPath();
        assertThat(all.getBoolean("teams[0].junior"), equalTo(true));
        assertThat(all.getInt("teams[0].settings.find { it.achievement == 'TENTH_GOAL' }.look"), equalTo(1));
        // What the coaches switched on stays on: nothing is locked for a junior team
        assertThat(all.getBoolean("teams[0].settings.find { it.achievement == 'NO_SHOW' }.enabled"), equalTo(true));
        assertThat(all.getBoolean("teams[0].settings.find { it.achievement == 'LAST_ONE' }.enabled"), equalTo(false));
        put(petra, team + "/achievements/LAST_ONE", setting(true, 0, null)).statusCode(200).body("enabled", equalTo(true));
        // Anna plays only in junior teams now, Lea also in an active one
        assertThat(mine("anna").getString("audience"), equalTo("JUNIOR"));
        assertThat(mine("lea").getString("audience"), equalTo("ACTIVE"));

        put(petra, team + "/junior", "{\"junior\":false}").statusCode(204);
        assertThat(mine("anna").getString("audience"), equalTo("ACTIVE"));
    }

    @Test
    void err35ATeamNamesTheAchievementForBeatingAnOpponent() {
        on();
        String petra = login("petra");
        String path = "/api/achievements/settings/teams/" + TEAM_1 + "/opponents";
        JsonPath before = get(petra, "/api/achievements/settings").statusCode(200).extract().jsonPath();
        assertThat(before.getList("teams[0].opponents.opponent"), contains("UHC Musterdorf", "Unihockey Beispielstadt"));
        assertThat(before.getString("teams[0].opponents[0].title"), nullValue());

        put(login("anna"), path, "{\"opponent\":\"UHC Musterdorf\",\"title\":\"Musterschülerin\"}").statusCode(403);
        put(petra, path, "{\"title\":\"Ohne Gegner\"}").statusCode(400);
        put(petra, "/api/achievements/settings/teams/10000000-0000-4000-8000-000000000099/opponents",
                "{\"opponent\":\"UHC Musterdorf\",\"title\":\"x\"}").statusCode(404);
        put(petra, path, "{\"opponent\":\" UHC Musterdorf \",\"title\":\" Musterschülerin \"}").statusCode(204);
        put(petra, path, "{\"opponent\":\"Red Devils\",\"title\":\"Exorzist\"}").statusCode(204);
        assertThat(mine("anna").getList("teams[0].opponents.title"), contains("Exorzist", "Musterschülerin", null));

        // Without a title the standard name applies again
        put(petra, path, "{\"opponent\":\"Red Devils\",\"title\":\" \"}").statusCode(204);
        assertThat(mine("anna").getList("teams[0].opponents.opponent"), contains("UHC Musterdorf", "Unihockey Beispielstadt"));
    }

    // ------------------------------------------------------------------ ERR-10 to ERR-13: the series

    @Test
    void err11AWeekOnTimeIsALevelAndAMissedWeekCostsIt() {
        on();
        // Anna has answered the practice of Thursday and the match day; the practice of Tuesday is still due
        respond("anna", E01, "ATTENDING");
        JsonPath start = mine("anna");
        assertThat(start.getInt("series.level"), equalTo(0));
        assertThat(start.getInt("series.weeksToNext"), equalTo(1));
        assertThat(news("anna"), not(hasItem("LEVEL_UP 1")));

        clock("2026-11-23T06:00:00+01:00");
        JsonPath afterOne = mine("anna");
        assertThat(afterOne.getInt("series.level"), equalTo(1));
        assertThat(afterOne.getInt("series.best"), equalTo(1));
        assertThat(afterOne.getInt("series.total"), equalTo(1));
        assertThat(earned(afterOne, null, "WEEK_DONE").get("count"), equalTo(1));
        // Two practices since achievements count: on the way to the first star
        assertThat(earned(afterOne, TEAM_1, "PRACTICES").get("value"), equalTo(2));
        assertThat(earned(afterOne, TEAM_1, "PRACTICES").get("count"), equalTo(0));
        assertThat(news("anna"), hasItem("LEVEL_UP 1"));
        assertThat(news("anna"), hasItem("ACHIEVEMENT WEEK_DONE"));
        // Nina never answered: her series stays where it is, a missed week cannot go below zero
        assertThat(mine("nina").getInt("series.level"), equalTo(0));
        assertThat(news("nina"), not(hasItem("LEVEL_DOWN 0")));

        // Evaluating again gives nothing twice
        assertThat(earned(mine("anna"), null, "WEEK_DONE").get("count"), equalTo(1));

        // The practice of Thursday 26.11. stays unanswered
        clock("2026-11-30T06:00:00+01:00");
        JsonPath afterTwo = mine("anna");
        assertThat(afterTwo.getInt("series.level"), equalTo(0));
        assertThat(afterTwo.getInt("series.best"), equalTo(1));
        assertThat(news("anna"), hasItem("LEVEL_DOWN 0"));
    }

    @Test
    void err51NewsAreToldUntilTheyAreSeen() {
        on();
        respond("anna", E01, "ATTENDING");
        clock("2026-11-23T06:00:00+01:00");
        String anna = login("anna");
        JsonPath json = get(anna, "/api/achievements/news").statusCode(200).extract().jsonPath();
        List<String> ids = json.getList("news.id");
        assertThat(ids, not(empty()));
        assertThat(json.getInt("news.find { it.achievement == 'WEEK_DONE' }.look"), equalTo(0));
        post(anna, "/api/achievements/news/seen", "{}").statusCode(400);
        // What is switched off is not told
        String weekDone = "/api/achievements/settings/club/ACTIVE/achievements/WEEK_DONE";
        put(login("alex"), weekDone, setting(false, 0, null)).statusCode(200);
        assertThat(news("anna"), not(hasItem("ACHIEVEMENT WEEK_DONE")));
        put(login("alex"), weekDone, setting(true, 0, null)).statusCode(200);
        assertThat(news("anna"), hasItem("ACHIEVEMENT WEEK_DONE"));
        // Somebody else cannot mark them
        post(login("lea"), "/api/achievements/news/seen", "{\"ids\":[\"" + ids.get(0) + "\"]}").statusCode(204);
        assertThat(get(anna, "/api/achievements/news").extract().jsonPath().getList("news.id"), hasSize(ids.size()));
        post(anna, "/api/achievements/news/seen", "{\"ids\":[\"" + String.join("\",\"", ids) + "\"]}").statusCode(204);
        post(anna, "/api/achievements/news/seen", "{\"ids\":[]}").statusCode(204);
        get(anna, "/api/achievements/news").statusCode(200).body("news", empty());

    }

    // ------------------------------------------------------------------ ERR-31, ERR-32: secrets

    @Test
    void err31TheMomentOfAnAnswer() {
        on();
        clock("2026-11-17T02:00:00+01:00");
        // Anna was «dabei» and changes her mind at two in the morning
        respond("anna", E02, "DECLINED");
        JsonPath night = mine("anna");
        assertThat(earned(night, null, "NIGHT_OWL").get("count"), equalTo(1));
        assertThat(earned(night, null, "RAINBOW"), nullValue());

        clock("2026-11-17T12:00:00+01:00");
        respond("anna", E02, "MAYBE");
        respond("anna", E02, "ATTENDING");
        assertThat(earned(mine("anna"), null, "RAINBOW").get("count"), equalTo(1));
        assertThat(earned(mine("anna"), null, "YES_NO"), nullValue());
        respond("anna", E02, "DECLINED");
        respond("anna", E02, "ATTENDING");
        respond("anna", E02, "DECLINED");
        JsonPath changed = mine("anna");
        assertThat(earned(changed, null, "YES_NO").get("count"), equalTo(1));
        // Once per week
        assertThat(earned(changed, null, "NIGHT_OWL").get("count"), equalTo(1));
        assertThat(news("anna"), hasItem("ACHIEVEMENT NIGHT_OWL"));

        // An answer a coach enters is not hers
        clock("2026-11-18T03:30:00+01:00");
        put(login("petra"), "/api/events/" + E02 + "/responses/" + KIM, "{\"status\":\"ATTENDING\"}").statusCode(200);
        assertThat(earned(mine("kim"), null, "THREE_AM"), nullValue());
    }

    @Test
    void err25LetsgooIsForWhoSwitchedOnPushSubscribedTheCalendarAndAnswered() {
        on();
        // Lea has push on her phone (seed), Anna a calendar address: neither is ready with one of them alone
        respond("lea", E01, "ATTENDING");
        respond("anna", E01, "ATTENDING");
        assertThat(earned(mine("lea"), null, "READY"), nullValue());
        assertThat(earned(mine("anna"), null, "READY"), nullValue());
        // Lea subscribes the calendar too
        post(login("lea"), "/api/me/calendar/renew", "").statusCode(200);
        assertThat(earned(mine("lea"), null, "READY").get("count"), equalTo(1));
        // It gives her the fresh grip tape for the stick (ERR-61)
        get(login("lea"), "/api/achievements/mascot").statusCode(200)
                .body("items.find { it.item == 'FRESH_GRIP' }.owned", equalTo(true));
    }

    @Test
    void err32TheOctopusTappedEightTimes() {
        on();
        String anna = login("anna");
        given().post("/api/achievements/mascot").then().statusCode(401);
        post(anna, "/api/achievements/mascot", "").statusCode(204);
        post(anna, "/api/achievements/mascot", "").statusCode(204);
        assertThat(earned(mine("anna"), null, "MASCOT").get("count"), equalTo(1));
        assertThat(news("anna"), hasItem("ACHIEVEMENT MASCOT"));
    }

    // ------------------------------------------------------------------ ERR-40 to ERR-45: the vote

    private static String vote(String mvp, String... tokens) {
        return "{\"mvp\":" + (mvp == null ? "null" : "\"" + mvp + "\"") + ",\"tokens\":[" + String.join(",", tokens) + "]}";
    }

    private static String token(String person, String token) {
        return "{\"personId\":\"" + person + "\",\"token\":\"" + token + "\"}";
    }

    @Test
    void err40WhoWasAtTheMatchDayVotes() {
        on();
        String path = "/api/events/" + E04 + "/vote";
        String anna = login("anna");
        get(anna, path).statusCode(200).body("state", equalTo("NOT_YET")).body("mayVote", equalTo(false));
        put(anna, path, vote(LEA)).statusCode(409).body("rule", equalTo("ERR-40"));
        get(anna, "/api/events/" + E01 + "/vote").statusCode(404);
        get(login("eva"), path).statusCode(403);

        clock("2026-11-22T14:00:00+01:00");
        JsonPath open = get(anna, path).statusCode(200).extract().jsonPath();
        assertThat(open.getString("state"), equalTo("OPEN"));
        assertThat(open.getBoolean("mayVote"), equalTo(true));
        assertThat(open.getString("closesAt"), equalTo("2026-11-22T14:30:00+01:00"));
        // The players who were there, without herself; the coach is no candidate
        assertThat(open.getList("candidates.firstName"), contains("Sara", "Lea", "Jana"));
        assertThat(open.getString("mine"), nullValue());

        put(anna, path, vote(LEA, token(LEA, "LEVEL_UP"), token(SARA, "WALL"))).statusCode(200)
                .body("voters", equalTo(1)).body("mine.mvp", equalTo(LEA)).body("mine.tokens", hasSize(2))
                .body("mvps", nullValue());
        put(anna, path, vote(ANNA)).statusCode(422).body("rule", equalTo("ERR-41"));
        put(anna, path, vote(KIM)).statusCode(422).body("rule", equalTo("ERR-41"));
        put(anna, path, vote(null, token(LEA, "PASS"), token(LEA, "WALL"))).statusCode(422).body("rule", equalTo("ERR-42"));
        put(anna, path, "{\"mvp\":\"" + LEA + "\"}").statusCode(400);
        // Kim was not there, Alex is in no team of the match day
        get(login("kim"), path).statusCode(200).body("mayVote", equalTo(false));
        put(login("kim"), path, vote(LEA)).statusCode(403);
        get(login("alex"), path).statusCode(200).body("mayVote", equalTo(false));
        put(login("alex"), path, vote(LEA)).statusCode(403);
        // A vote can be changed while it is open, and stays one vote
        put(anna, path, vote(LEA, token(LEA, "LEVEL_UP"))).statusCode(200).body("voters", equalTo(1))
                .body("mine.tokens", hasSize(1));
        // 90 minutes after the match day it is closed
        clock("2026-11-22T14:29:00+01:00");
        get(anna, path).statusCode(200).body("state", equalTo("OPEN"));
        clock("2026-11-22T14:30:00+01:00");
        get(anna, path).statusCode(200).body("state", equalTo("CLOSED")).body("mvps.firstName", contains("Lea"));
        put(anna, path, vote(SARA)).statusCode(409).body("rule", equalTo("ERR-40"));
    }

    @Test
    void err40TheVoteClosesOnceEverybodyWhoWasThereHasVoted() {
        on();
        String path = "/api/events/" + E04 + "/vote";
        clock("2026-11-22T13:10:00+01:00");
        put(login("anna"), path, vote(LEA, token(LEA, "LEVEL_UP"))).statusCode(200);
        put(login("sara"), path, vote(LEA, token(LEA, "LEVEL_UP"))).statusCode(200);
        put(login("lea"), path, vote(ANNA)).statusCode(200);
        put(login("petra"), path, vote(null)).statusCode(200).body("state", equalTo("OPEN")).body("mvps", nullValue());
        assertThat(earned(mine("lea"), TEAM_1, "MVP"), nullValue());
        // Jana is the last one who was there: with her vote it is closed, ten minutes after the match day
        put(login("jana"), path, vote(LEA)).statusCode(200).body("state", equalTo("CLOSED"))
                .body("mayVote", equalTo(false)).body("voters", equalTo(5)).body("mvps.firstName", contains("Lea"));
        put(login("jana"), path, vote(SARA)).statusCode(409).body("rule", equalTo("ERR-40"));
        JsonPath lea = mine("lea");
        assertThat(earned(lea, TEAM_1, "MVP").get("count"), equalTo(1));
        assertThat(earned(lea, TEAM_1, "MIP").get("count"), equalTo(1));
        get(login("anna"), "/api/achievements/mvps").statusCode(200).body("person.firstName", contains("Lea"));
    }

    @Test
    void err43TheClosedVoteGivesTheMvpTheTokensAndTheMip() {
        on();
        String path = "/api/events/" + E04 + "/vote";
        clock("2026-11-22T14:00:00+01:00");
        put(login("anna"), path, vote(LEA, token(LEA, "LEVEL_UP"), token(SARA, "WALL"))).statusCode(200);
        put(login("sara"), path, vote(LEA, token(LEA, "LEVEL_UP"))).statusCode(200);
        put(login("lea"), path, vote(ANNA)).statusCode(200);
        put(login("petra"), path, vote(null, token(LEA, "MOOD"))).statusCode(200);
        // While the vote is open nothing is given and nobody is marked
        assertThat(earned(mine("lea"), TEAM_1, "MVP"), nullValue());
        get(login("anna"), "/api/achievements/mvps").statusCode(200).body("", empty());

        clock("2026-11-25T13:00:00+01:00");
        get(login("anna"), path).statusCode(200).body("state", equalTo("CLOSED")).body("mayVote", equalTo(false))
                .body("voters", equalTo(4)).body("mvps.firstName", contains("Lea"));
        put(login("jana"), path, vote(LEA)).statusCode(409);
        JsonPath lea = mine("lea");
        assertThat(earned(lea, TEAM_1, "MVP").get("count"), equalTo(1));
        assertThat(earned(lea, TEAM_1, "TOKEN_LEVEL_UP").get("count"), equalTo(2));
        assertThat(earned(lea, TEAM_1, "TOKEN_MOOD").get("count"), equalTo(1));
        assertThat(earned(lea, TEAM_1, "MIP").get("count"), equalTo(1));
        // Lea also plays in Team 2: the match day was not theirs
        assertThat(earned(lea, TEAM_2, "MVP"), nullValue());
        assertThat(earned(mine("sara"), TEAM_1, "TOKEN_WALL").get("count"), equalTo(1));
        assertThat(earned(mine("anna"), TEAM_1, "MVP"), nullValue());

        // The MVP is marked in the lists of the team, for its members and for coaches
        get(login("anna"), "/api/achievements/mvps").statusCode(200).body("teamId", contains(TEAM_1))
                .body("eventId", contains(E04)).body("person.id", contains(LEA));
        get(login("marc"), "/api/achievements/mvps").statusCode(200).body("person.id", contains(LEA));
        get(login("eva"), "/api/achievements/mvps").statusCode(200).body("", empty());
        // A team that has the MVP switched off marks nobody
        put(login("petra"), "/api/achievements/settings/teams/" + TEAM_1 + "/achievements/MVP", setting(false, 0, null))
                .statusCode(200);
        get(login("anna"), "/api/achievements/mvps").statusCode(200).body("", empty());
    }

    // ------------------------------------------------------------------ ERR-26, ERR-28: being there, the result

    @Test
    void err28TheResultOfAMatchGivesWhoWasThere() {
        on();
        // A result is entered once the match has started (AUF-15); the match day is not over yet
        clock("2026-11-28T15:00:00+01:00");
        put(login("marc"), "/api/events/" + E05 + "/matches/" + MATCH_03, "{\"opponent\":\"UH Testingen\","
                + "\"startTime\":\"2026-11-28T14:00:00+01:00\",\"home\":true,\"result\":\"6:0\"}").statusCode(200);
        assertThat(earned(mine("eva"), TEAM_2, "BEATEN"), nullValue());

        clock("2026-11-28T17:00:00+01:00");
        JsonPath eva = mine("eva");
        Map<String, Object> beaten = earned(eva, TEAM_2, "BEATEN");
        assertThat(beaten.get("subject"), equalTo("UH Testingen"));
        assertThat(beaten.get("count"), equalTo(1));
        // The win belongs to the season 2026/27 (ERR-35)
        assertThat(beaten.get("season"), equalTo(2026));
        assertThat(earned(eva, TEAM_2, "CLEAN_SHEET").get("count"), equalTo(1));
        assertThat(earned(eva, TEAM_2, "BLIND_SAVE"), nullValue());
        // Ella is the goalie, Zoe was not there
        assertThat(earned(mine("ella"), TEAM_2, "BLIND_SAVE").get("count"), equalTo(1));
        assertThat(earned(mine("zoe"), TEAM_2, "BEATEN"), nullValue());
        assertThat(news("eva"), hasItem("ACHIEVEMENT BEATEN"));
        assertThat(eva.getList("teams[0].opponents.opponent"), contains("UH Testingen"));
    }

    @Test
    void err28ADrawCountsForNotGreatNotTerribleAndBeatsNobody() {
        on();
        clock("2026-11-28T15:00:00+01:00");
        put(login("marc"), "/api/events/" + E05 + "/matches/" + MATCH_03, "{\"opponent\":\"UH Testingen\","
                + "\"startTime\":\"2026-11-28T14:00:00+01:00\",\"home\":true,\"result\":\"4:4\"}").statusCode(200);
        // The match day is not over yet
        assertThat(earned(mine("eva"), TEAM_2, "DRAWS"), nullValue());

        clock("2026-11-28T17:00:00+01:00");
        JsonPath eva = mine("eva");
        // The first draw is the first of three stars; the second star needs four
        Map<String, Object> draws = earned(eva, TEAM_2, "DRAWS");
        assertThat(draws.get("value"), equalTo(1));
        assertThat(draws.get("count"), equalTo(1));
        assertThat(news("eva"), hasItem("STAR DRAWS 1"));
        // A draw is no win: no banner of the opponent, and nothing a win gives
        assertThat(earned(eva, TEAM_2, "BEATEN"), nullValue());
        assertThat(earned(eva, TEAM_2, "CLEAN_SHEET"), nullValue());
        assertThat(news("eva"), not(hasItem("ACHIEVEMENT BEATEN")));
        assertThat(earned(mine("marc"), TEAM_2, "COACH_WINS"), nullValue());
        // Zoe was not there
        Map<String, Object> zoe = earned(mine("zoe"), TEAM_2, "DRAWS");
        assertThat(zoe == null ? 0 : zoe.get("count"), equalTo(0));
        // Every star gives something else (ERR-61, E-256): the shrug of the first one is hers, the glass not yet
        given().cookie("stv_session", login("eva")).get("/api/achievements/mascot").then().statusCode(200)
                .body("items.find { it.item == 'SHRUG' }.owned", equalTo(true))
                .body("items.find { it.item == 'SHRUG' }.slot", equalTo("ANIMATION"))
                .body("items.find { it.item == 'SHRUG' }.star", equalTo(1))
                .body("items.find { it.item == 'HALF_FULL_GLASS' }.owned", equalTo(false))
                .body("items.find { it.item == 'SCOREBOARD' }.slot", equalTo("FRIEND"));
        JsonPath catalogue = get(login("eva"), "/api/achievements/catalogue").statusCode(200).extract().jsonPath();
        assertThat(catalogue.getString("find { it.achievement == 'DRAWS' }.kind"), equalTo("STARS"));
        assertThat(catalogue.getList("find { it.achievement == 'DRAWS' }.stars"), contains(1, 4, 10));
        assertThat(catalogue.getList("find { it.achievement == 'DRAWS' }.items.item"), contains("SHRUG",
                "HALF_FULL_GLASS", "SCOREBOARD"));
        // Looking again gives nothing twice (ERR-07)
        clock("2026-11-28T17:02:00+01:00");
        assertThat(earned(mine("eva"), TEAM_2, "DRAWS").get("count"), equalTo(1));
    }

    @Test
    void err26DrivingToAMatchDayCounts() {
        on();
        // Opening the driver list works out the route to the venue
        get(login("petra"), "/api/events/" + E04 + "/driver-list").statusCode(200);
        clock("2026-11-22T14:00:00+01:00");
        JsonPath sara = mine("sara");
        assertThat(earned(sara, TEAM_1, "DRIVER").get("count"), equalTo(1));
        // 23.4 km there and back
        assertThat(earned(sara, TEAM_1, "KILOMETRES").get("value"), equalTo(46));
        assertThat(earned(sara, TEAM_1, "KILOMETRES").get("count"), equalTo(0));
        assertThat(earned(mine("anna"), TEAM_1, "DRIVER"), nullValue());
    }

    /** Moves the day somebody joined a team (STA-07). */
    private void joined(String person, String team, String day) {
        QuarkusTransaction.requiringNew().run(() -> em
                .createNativeQuery("update team_membership set joined_on = ?1 where person_id = ?2 and team_id = ?3")
                .setParameter(1, LocalDate.parse(day)).setParameter(2, UUID.fromString(person))
                .setParameter(3, UUID.fromString(team)).executeUpdate());
    }

    @Test
    void err35AWinOfThisSeasonCountsFromBeforeAchievementsWereUsedAndForWhoJoinedLater() {
        // The match day of 28.11. is won while the club does not use achievements yet
        clock("2026-11-28T15:00:00+01:00");
        put(login("marc"), "/api/events/" + E05 + "/matches/" + MATCH_03, "{\"opponent\":\"UH Testingen\","
                + "\"startTime\":\"2026-11-28T14:00:00+01:00\",\"home\":true,\"result\":\"6:0\"}").statusCode(200);
        clock("2026-12-01T12:00:00+01:00");
        on();
        // Eva was there: the win of this season is hers, whenever it was. Nothing else counts from before (ERR-06)
        JsonPath eva = mine("eva");
        Map<String, Object> beaten = earned(eva, TEAM_2, "BEATEN");
        assertThat(beaten.get("subject"), equalTo("UH Testingen"));
        assertThat(beaten.get("season"), equalTo(2026));
        assertThat(beaten.get("count"), equalTo(1));
        assertThat(earned(eva, TEAM_2, "CLEAN_SHEET"), nullValue());
        assertThat(news("eva"), hasItem("ACHIEVEMENT BEATEN"));
        // Zoe was in the team and not there: no banner
        assertThat(earned(mine("zoe"), TEAM_2, "BEATEN"), nullValue());
        // Had she joined the team only after that match day, the win of her team would be hers too (E-254)
        joined(ZOE, TEAM_2, "2026-11-29");
        clock("2026-12-01T12:02:00+01:00");
        Map<String, Object> later = earned(mine("zoe"), TEAM_2, "BEATEN");
        assertThat(later.get("subject"), equalTo("UH Testingen"));
        assertThat(later.get("count"), equalTo(1));
        // Looking again gives nothing twice (ERR-07)
        clock("2026-12-01T12:04:00+01:00");
        assertThat(earned(mine("zoe"), TEAM_2, "BEATEN").get("count"), equalTo(1));
    }

    @Test
    void err06WhatHappenedBeforeTheDayOfJoiningDoesNotCount() {
        on();
        get(login("petra"), "/api/events/" + E04 + "/driver-list").statusCode(200);
        String path = "/api/events/" + E04 + "/vote";
        clock("2026-11-22T14:00:00+01:00");
        put(login("anna"), path, vote(LEA, token(LEA, "LEVEL_UP"), token(SARA, "WALL"))).statusCode(200);
        put(login("sara"), path, vote(LEA, token(LEA, "LEVEL_UP"), token(ANNA, "MOOD"))).statusCode(200);
        // Lea and Sara joined Team 1 the day after the match day: it was before their time
        joined(LEA, TEAM_1, "2026-11-23");
        joined(SARA, TEAM_1, "2026-11-23");

        clock("2026-11-25T13:00:00+01:00");
        JsonPath lea = mine("lea");
        for (String achievement : List.of("MVP", "TOKEN_LEVEL_UP", "MIP")) {
            assertThat(achievement, earned(lea, TEAM_1, achievement), nullValue());
        }
        JsonPath sara = mine("sara");
        for (String achievement : List.of("TOKEN_WALL", "DRIVER")) {
            assertThat(achievement, earned(sara, TEAM_1, achievement), nullValue());
        }
        Map<String, Object> kilometres = earned(sara, TEAM_1, "KILOMETRES");
        assertThat(kilometres == null ? 0 : kilometres.get("value"), equalTo(0));
        // Who was in the team then keeps what she got
        assertThat(earned(mine("anna"), TEAM_1, "TOKEN_MOOD").get("count"), equalTo(1));
    }

    @Test
    void err07AnAchievementThatIsSwitchedOffIsNotGiven() {
        on();
        put(login("petra"), "/api/achievements/settings/teams/" + TEAM_1 + "/achievements/DRIVER", setting(false, 0, null))
                .statusCode(200);
        put(login("alex"), "/api/achievements/settings/club/ACTIVE/achievements/WEEK_DONE", setting(false, 0, null))
                .statusCode(200);
        respond("anna", E01, "ATTENDING");
        clock("2026-11-23T06:00:00+01:00");
        assertThat(earned(mine("sara"), TEAM_1, "DRIVER"), nullValue());
        JsonPath anna = mine("anna");
        assertThat(earned(anna, null, "WEEK_DONE"), nullValue());
        // The series does not depend on it
        assertThat(anna.getInt("series.level"), equalTo(1));
    }

    // ------------------------------------------------------------------ ERR-36, ERR-60 to ERR-62: points, mascot, shop

    /** The points the catalogue gives for what the person has and sees. */
    private static int expectedPoints(JsonPath mine) {
        JsonPath catalogue = get(login("anna"), "/api/achievements/catalogue").statusCode(200).extract().jsonPath();
        int points = 0;
        List<Map<String, Object>> boards = new java.util.ArrayList<>(mine.getList("teams"));
        boards.add(mine.getMap("club"));
        for (Map<String, Object> board : boards) {
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> earned = (List<Map<String, Object>>) board.get("earned");
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> settings = (List<Map<String, Object>>) board.get("settings");
            for (Map<String, Object> e : earned) {
                boolean enabled = settings.stream().anyMatch(s -> s.get("achievement").equals(e.get("achievement"))
                        && Boolean.TRUE.equals(s.get("enabled")));
                if (enabled) {
                    points += (Integer) e.get("count")
                            * catalogue.getInt("find { it.achievement == '" + e.get("achievement") + "' }.points");
                }
            }
        }
        return points;
    }

    private static Map<String, Object> item(JsonPath wardrobe, String item) {
        return wardrobe.getMap("items.find { it.item == '" + item + "' }");
    }

    /** Lea is voted MVP of the match day and gets two «Level-up», which makes her the MIP: 170 points at least. */
    private static void leaIsMvp() {
        String path = "/api/events/" + E04 + "/vote";
        clock("2026-11-22T14:00:00+01:00");
        put(login("anna"), path, vote(LEA, token(LEA, "LEVEL_UP"), token(SARA, "WALL"))).statusCode(200);
        put(login("sara"), path, vote(LEA, token(LEA, "LEVEL_UP"))).statusCode(200);
        clock("2026-11-25T13:00:00+01:00");
    }

    @Test
    void err36AchievementsGivePoints() {
        on();
        JsonPath catalogue = get(login("anna"), "/api/achievements/catalogue").statusCode(200).extract().jsonPath();
        assertThat(catalogue.getInt("find { it.achievement == 'WEEK_DONE' }.points"), equalTo(10));
        assertThat(catalogue.getInt("find { it.achievement == 'NO_SHOW' }.points"), equalTo(-20));
        assertThat(catalogue.getList("find { it.achievement == 'DRIVER' }.items.item"), contains("TAXI_SIGN"));
        // A rare one also gives an animation; the tenth goal pays two gadgets
        assertThat(catalogue.getList("find { it.achievement == 'MVP' }.items.item"), contains("TROPHY", "STAR_RAIN"));
        assertThat(catalogue.getList("find { it.achievement == 'TENTH_GOAL' }.items.item"), contains("CAKE", "CAN"));
        assertThat(mine("anna").getInt("points"), equalTo(expectedPoints(mine("anna"))));

        leaIsMvp();
        JsonPath lea = mine("lea");
        // MVP 50, two «Level-up» 20, MIP 100, and whatever the days gave besides
        assertThat(lea.getInt("points"), equalTo(expectedPoints(lea)));
        assertThat(lea.getInt("points") >= 170, equalTo(true));

        // Points are an account (E-252): what a team switches off later keeps the points it gave
        int before = lea.getInt("points");
        put(login("petra"), "/api/achievements/settings/teams/" + TEAM_1 + "/achievements/MIP", setting(false, 0, null))
                .statusCode(200);
        assertThat(mine("lea").getInt("points"), equalTo(before));
        // So does a team that switches all of it off and on again
        put(login("petra"), "/api/achievements/settings/teams/" + TEAM_1 + "/enabled", "{\"enabled\":false}").statusCode(204);
        put(login("petra"), "/api/achievements/settings/teams/" + TEAM_1 + "/enabled", "{\"enabled\":true}").statusCode(204);
        assertThat(mine("lea").getInt("points"), equalTo(before));
    }

    @Test
    void err60TheMascotWearsWhatThePersonPicks() {
        String anna = login("anna");
        String outfit = "/api/achievements/mascot/outfit";
        given().get("/api/achievements/mascot").then().statusCode(401);
        get(anna, "/api/achievements/mascot").statusCode(404);
        put(anna, outfit, "{}").statusCode(404);
        on();
        respond("anna", E01, "ATTENDING");
        clock("2026-11-23T06:00:00+01:00");
        // Level 1 is reached: its gadgets are hers
        assertThat(mine("anna").getInt("series.level"), equalTo(1));
        assertThat(mine("anna").getString("outfit"), nullValue());
        JsonPath wardrobe = get(anna, "/api/achievements/mascot").statusCode(200).extract().jsonPath();
        assertThat(wardrobe.getList("items"), hasSize(MascotItem.values().length));
        assertThat(wardrobe.getString("outfit"), nullValue());
        assertThat(item(wardrobe, "CORAL").get("owned"), equalTo(true));
        assertThat(item(wardrobe, "CORAL").get("source"), equalTo("FREE"));
        assertThat(item(wardrobe, "PENCIL").get("owned"), equalTo(true));
        assertThat(item(wardrobe, "PENCIL").get("level"), equalTo(1));
        assertThat(item(wardrobe, "PENCIL").get("slot"), equalTo("HAND"));
        assertThat(item(wardrobe, "TOP_HAT").get("owned"), equalTo(false));
        assertThat(item(wardrobe, "TROOPER_HELMET").get("owned"), equalTo(true));
        assertThat(item(wardrobe, "TROOPER_HELMET").get("achievement"), equalTo("WEEK_DONE"));
        assertThat(item(wardrobe, "TAXI_SIGN").get("owned"), equalTo(false));
        assertThat(item(wardrobe, "CAP").get("price"), equalTo(15));
        assertThat(item(wardrobe, "CAP").get("owned"), equalTo(false));
        // ERR-69, ERR-71: a whole stick and an animation from the start
        assertThat(item(wardrobe, "CLASSIC_BLADE").get("owned"), equalTo(true));
        assertThat(item(wardrobe, "CLASSIC_GRIP").get("slot"), equalTo("GRIP"));
        assertThat(item(wardrobe, "WIGGLE").get("owned"), equalTo(true));
        assertThat(item(wardrobe, "GUPPY").get("slot"), equalTo("FRIEND"));
        assertThat(item(wardrobe, "GUPPY").get("owned"), equalTo(false));

        put(anna, outfit, "{\"hat\":\"TROOPER_HELMET\",\"hand\":\"PENCIL\",\"stick\":\"LEFT\",\"blade\":\"CLASSIC_BLADE\","
                + "\"animation\":\"WIGGLE\"}").statusCode(200)
                .body("outfit.hat", equalTo("TROOPER_HELMET")).body("outfit.hand", equalTo("PENCIL"))
                .body("outfit.stick", equalTo("LEFT")).body("outfit.blade", equalTo("CLASSIC_BLADE"))
                .body("outfit.animation", equalTo("WIGGLE")).body("outfit.skin", nullValue());
        assertThat(mine("anna").getString("outfit.hat"), equalTo("TROOPER_HELMET"));
        assertThat(mine("anna").getString("outfit.stick"), equalTo("LEFT"));
        // Everybody sees on which side she holds the stick
        assertThat(get(login("lea"), "/api/achievements/mascots").statusCode(200).extract().jsonPath()
                .getString("find { it.personId == '" + ANNA + "' }.outfit.stick"), equalTo("LEFT"));
        put(anna, outfit, "{\"friend\":\"GUPPY\"}").statusCode(409).body("rule", equalTo("ERR-60"));
        put(anna, outfit, "{\"blade\":\"CLASSIC_GRIP\"}").statusCode(400);
        put(anna, outfit, "{\"stick\":\"UP\"}").statusCode(400);
        // What is left out is taken off
        put(anna, outfit, "{\"skin\":\"CORAL\"}").statusCode(200).body("outfit.hat", nullValue())
                .body("outfit.skin", equalTo("CORAL")).body("outfit.stick", equalTo("RIGHT"));
        put(anna, outfit, "{\"hat\":\"TOP_HAT\"}").statusCode(409).body("rule", equalTo("ERR-60"));
        put(anna, outfit, "{\"hat\":\"CAP\"}").statusCode(409);
        put(anna, outfit, "{\"hat\":\"PENCIL\"}").statusCode(400);
        put(anna, outfit, "{\"hat\":\"NOTHING\"}").statusCode(400);
        assertThat(mine("anna").getString("outfit.skin"), equalTo("CORAL"));
        // Everybody dresses her own
        assertThat(mine("lea").getString("outfit"), nullValue());

        given().cookie("stv_session", anna).delete(outfit).then().statusCode(200).body("outfit", nullValue());
        assertThat(mine("anna").getString("outfit"), nullValue());
    }

    @Test
    void err62TheShopSellsGadgetsForPoints() {
        on();
        leaIsMvp();
        String lea = login("lea");
        int points = mine("lea").getInt("points");
        String items = "/api/achievements/mascot/items/";
        given().post(items + "CAP").then().statusCode(401);
        get(lea, "/api/achievements/mascot").statusCode(200).body("points", equalTo(points)).body("spent", equalTo(0))
                .body("balance", equalTo(points));

        JsonPath bought = post(lea, items + "CAP", "").statusCode(200).body("spent", equalTo(15))
                .body("balance", equalTo(points - 15)).body("points", equalTo(points)).extract().jsonPath();
        assertThat(item(bought, "CAP").get("owned"), equalTo(true));
        // Buying it again costs nothing
        post(lea, items + "CAP", "").statusCode(200).body("spent", equalTo(15));
        post(lea, items + "MINT", "").statusCode(200).body("spent", equalTo(25));
        put(lea, "/api/achievements/mascot/outfit", "{\"hat\":\"CAP\",\"skin\":\"MINT\"}").statusCode(200)
                .body("outfit.hat", equalTo("CAP"));
        // The points do not shrink by buying; what can be spent does
        assertThat(mine("lea").getInt("points"), equalTo(points));

        post(lea, items + "NARWHAL", "").statusCode(409).body("rule", equalTo("ERR-62"));
        post(lea, items + "TOP_HAT", "").statusCode(422).body("rule", equalTo("ERR-62"));
        post(lea, items + "NOTHING", "").statusCode(404);

        // A team switches something off: the points it gave stay (E-252), and so does what is bought
        put(login("petra"), "/api/achievements/settings/teams/" + TEAM_1 + "/achievements/MIP", setting(false, 0, null))
                .statusCode(200);
        put(login("petra"), "/api/achievements/settings/teams/" + TEAM_1 + "/achievements/MVP", setting(false, 0, null))
                .statusCode(200);
        JsonPath after = get(lea, "/api/achievements/mascot").statusCode(200).extract().jsonPath();
        assertThat(after.getInt("balance"), equalTo(points - 25));
        assertThat(item(after, "CAP").get("owned"), equalTo(true));
    }

    // ------------------------------------------------------------------ ERR-64 to ERR-66: the shelf, the MVP design

    @Test
    void err66TheMvpWearsHerDesignUntilTheTitleMovesOn() {
        on();
        JsonPath catalogue = get(login("anna"), "/api/achievements/catalogue").extract().jsonPath();
        assertThat(catalogue.getBoolean("find { it.achievement == 'TOP_SCORER' }.trophy"), equalTo(true));
        assertThat(catalogue.getBoolean("find { it.achievement == 'MVP' }.trophy"), equalTo(false));
        assertThat(mine("lea").getString("forced"), nullValue());
        leaIsMvp();
        String lea = login("lea");
        JsonPath mine = mine("lea");
        // She holds the title in Team 1: her banner shows it
        assertThat(earned(mine, TEAM_1, "MVP").get("holding"), equalTo(true));
        assertThat(earned(mine, TEAM_1, "MVP").get("held"), equalTo(1));
        assertThat(mine.getString("forced.skin"), equalTo("MVP_STAR"));
        JsonPath wardrobe = get(lea, "/api/achievements/mascot").statusCode(200).extract().jsonPath();
        assertThat(wardrobe.getString("forced.skin"), equalTo("MVP_STAR"));
        assertThat(item(wardrobe, "MVP_STAR").get("owned"), equalTo(true));
        assertThat(item(wardrobe, "MVP_STAR").get("source"), equalTo("TITLE"));
        // What she picked herself stays what it is, and the design cannot be picked
        assertThat(wardrobe.getString("outfit"), nullValue());
        put(lea, "/api/achievements/mascot/outfit", "{\"skin\":\"MVP_STAR\"}").statusCode(409).body("rule", equalTo("ERR-66"));
        // Nobody else wears it
        assertThat(mine("anna").getString("forced"), nullValue());
        assertThat(item(get(login("anna"), "/api/achievements/mascot").extract().jsonPath(), "MVP_STAR").get("owned"),
                equalTo(false));

        // The match day of Team 2 on Sat 28.11. is not Team 1's: Lea keeps the title there
        clock("2026-12-02T12:00:00+01:00");
        assertThat(mine("lea").getString("forced.skin"), equalTo("MVP_STAR"));
        // A team that has the MVP switched off has no title
        put(login("petra"), "/api/achievements/settings/teams/" + TEAM_1 + "/achievements/MVP", setting(false, 0, null))
                .statusCode(200);
        assertThat(mine("lea").getString("forced"), nullValue());
        assertThat(item(get(lea, "/api/achievements/mascot").extract().jsonPath(), "MVP_STAR").get("owned"), equalTo(false));
    }

    @Test
    void err65EverybodyArrangesHerShelfOfTrophies() {
        String anna = login("anna");
        String shelf = "/api/achievements/mascot/shelf";
        given().contentType(ContentType.JSON).body("{}").put(shelf).then().statusCode(401);
        put(anna, shelf, "{}").statusCode(404);
        on();
        assertThat(mine("anna").getString("shelf.board"), nullValue());
        JsonPath wardrobe = get(anna, "/api/achievements/mascot").statusCode(200).extract().jsonPath();
        assertThat(item(wardrobe, "OAK").get("owned"), equalTo(true));
        assertThat(item(wardrobe, "OAK").get("slot"), equalTo("SHELF"));
        // The dear looks bring what stands at the ends (E-242): there is nothing to place
        assertThat(item(wardrobe, "JUNGLE_BOARD").get("price"), equalTo(150));
        assertThat(item(wardrobe, "LAVA_BOARD").get("price"), equalTo(400));
        assertThat(wardrobe.getList("items.findAll { it.slot == 'DECO' }"), empty());

        put(anna, shelf, "{\"board\":\"OAK\"}").statusCode(200).body("shelf.board", equalTo("OAK"));
        assertThat(mine("anna").getString("shelf.board"), equalTo("OAK"));
        // Picking the look of the shelf does not dress the mascot, and the other way round
        assertThat(mine("anna").getString("outfit"), nullValue());
        put(anna, "/api/achievements/mascot/outfit", "{\"hat\":\"SEEDLING\"}").statusCode(200)
                .body("shelf.board", equalTo("OAK"));
        given().cookie("stv_session", anna).delete("/api/achievements/mascot/outfit").then().statusCode(200)
                .body("shelf.board", equalTo("OAK"));
        // Without a board it is the plain one again
        put(anna, shelf, "{}").statusCode(200).body("shelf.board", nullValue());
        put(anna, shelf, "{\"board\":\"LAVA_BOARD\"}").statusCode(409).body("rule", equalTo("ERR-60"));
        put(anna, shelf, "{\"board\":\"SEEDLING\"}").statusCode(400);
        put(anna, shelf, "{\"board\":\"NOTHING\"}").statusCode(400);
        assertThat(mine("lea").getString("shelf.board"), nullValue());
    }

    // ------------------------------------------------------------------ ERR-54, ERR-55, ERR-67: new, coaches, mascots

    @Test
    void err54WhatIsNewIsMarkedUntilSheHasLookedAtIt() {
        String anna = login("anna");
        given().post("/api/achievements/viewed").then().statusCode(401);
        get(anna, "/api/achievements/news").statusCode(200).body("fresh", equalTo(0));
        on();
        respond("anna", E01, "ATTENDING");
        clock("2026-11-23T06:00:00+01:00");
        JsonPath news = get(anna, "/api/achievements/news").statusCode(200).extract().jsonPath();
        int fresh = news.getInt("fresh");
        assertThat(fresh >= 1, equalTo(true));
        JsonPath mine = mine("anna");
        assertThat(earned(mine, null, "WEEK_DONE").get("fresh"), equalTo(1));
        // Every award that shows counts once, the levels of the series are no achievements
        int shown = 0;
        List<Map<String, Object>> all = new java.util.ArrayList<>(mine.getList("club.earned"));
        all.addAll(mine.getList("teams[0].earned"));
        for (Map<String, Object> e : all) {
            shown += (Integer) e.get("fresh");
        }
        assertThat(shown, equalTo(fresh));

        // The banner at the edge was shown: still new until she opens her achievements
        List<String> ids = news.getList("news.id");
        post(anna, "/api/achievements/news/seen", "{\"ids\":[\"" + String.join("\",\"", ids) + "\"]}").statusCode(204);
        get(anna, "/api/achievements/news").statusCode(200).body("news", empty()).body("fresh", equalTo(fresh));
        // What is switched off is not new
        String weekDone = "/api/achievements/settings/club/ACTIVE/achievements/WEEK_DONE";
        put(login("alex"), weekDone, setting(false, 0, null)).statusCode(200);
        get(anna, "/api/achievements/news").statusCode(200).body("fresh", equalTo(fresh - 1));
        put(login("alex"), weekDone, setting(true, 0, null)).statusCode(200);

        // Somebody else looking changes nothing for her
        post(login("lea"), "/api/achievements/viewed", "").statusCode(204);
        get(anna, "/api/achievements/news").statusCode(200).body("fresh", equalTo(fresh));
        post(anna, "/api/achievements/viewed", "").statusCode(204);
        get(anna, "/api/achievements/news").statusCode(200).body("fresh", equalTo(0));
        assertThat(earned(mine("anna"), null, "WEEK_DONE").get("fresh"), equalTo(0));
        assertThat(earned(mine("anna"), null, "WEEK_DONE").get("count"), equalTo(1));
    }

    @Test
    void err55CoachesAndAdminsSeeTheAchievementsOfEverybody() {
        String path = "/api/achievements/persons/";
        given().get(path + ANNA).then().statusCode(401);
        get(login("petra"), path + ANNA).statusCode(404);
        on();
        respond("anna", E01, "ATTENDING");
        clock("2026-11-23T06:00:00+01:00");
        // A coach looks at Anna before Anna does: she finds it brought up to date
        JsonPath seen = get(login("petra"), path + ANNA).statusCode(200).extract().jsonPath();
        assertThat(seen.getString("person.firstName"), equalTo("Anna"));
        assertThat(seen.getInt("series.level"), equalTo(1));
        assertThat(earned(seen, null, "WEEK_DONE").get("count"), equalTo(1));
        assertThat(seen.getList("teams.team.name"), contains("Team 1"));
        // Looking at somebody does not take the «new» from her
        assertThat(earned(seen, null, "WEEK_DONE").get("fresh"), equalTo(1));
        post(login("petra"), "/api/achievements/viewed", "").statusCode(204);
        assertThat(earned(mine("anna"), null, "WEEK_DONE").get("fresh"), equalTo(1));

        get(login("marc"), path + ANNA).statusCode(200);
        get(login("alex"), path + ANNA).statusCode(200).body("person.id", equalTo(ANNA));
        // A player sees her own and nobody else's
        get(login("anna"), path + ANNA).statusCode(200).body("person.lastName", equalTo(mine("anna").getString("person.lastName")));
        get(login("anna"), path + LEA).statusCode(403);
        get(login("lea"), path + ANNA).statusCode(403);
        get(login("petra"), path + "20000000-0000-4000-8000-000000000999").statusCode(404);
        get(login("petra"), path + "nobody").statusCode(404);
    }

    @Test
    void err67EverybodySeesTheMascotOfEverybody() {
        given().get("/api/achievements/mascots").then().statusCode(401);
        get(login("anna"), "/api/achievements/mascots").statusCode(200).body("", empty());
        on();
        respond("anna", E01, "ATTENDING");
        clock("2026-11-23T06:00:00+01:00");
        assertThat(mine("anna").getInt("series.level"), equalTo(1));
        put(login("lea"), "/api/achievements/mascot/outfit", "{\"hat\":\"SEEDLING\",\"skin\":\"CORAL\"}").statusCode(200);

        JsonPath mascots = get(login("kim"), "/api/achievements/mascots").statusCode(200).extract().jsonPath();
        // Anna has not dressed hers: it wears what belongs to her level
        Map<String, Object> anna = mascots.getMap("find { it.personId == '" + ANNA + "' }");
        assertThat(anna.get("level"), equalTo(1));
        assertThat(anna.get("outfit"), nullValue());
        assertThat(anna.get("forced"), nullValue());
        Map<String, Object> lea = mascots.getMap("find { it.personId == '" + LEA + "' }");
        assertThat(lea.get("outfit"), equalTo(Map.of("hat", "SEEDLING", "skin", "CORAL", "stick", "RIGHT")));
        // Coaches have one too; who is in no team of the season has none in the lists
        assertThat(mascots.getList("personId"), hasItem("20000000-0000-4000-8000-000000000004"));
        assertThat(mascots.getList("personId"), not(hasItem("20000000-0000-4000-8000-000000000001")));

        // The MVP wears the star for everybody to see
        leaIsMvp();
        JsonPath after = get(login("anna"), "/api/achievements/mascots").statusCode(200).extract().jsonPath();
        assertThat(after.getString("find { it.personId == '" + LEA + "' }.forced.skin"), equalTo("MVP_STAR"));
        assertThat(after.getString("find { it.personId == '" + ANNA + "' }.forced"), nullValue());
    }
}
