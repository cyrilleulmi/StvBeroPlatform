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
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

/**
 * Achievements (ERR): the switch of the club, the settings, the series, what is earned and told, and the vote
 * after a match day. Seed: docs/test-data.md; achievements are off after a reset, so every test switches them on
 * on Monday 16.11.2026 – nothing before that day counts (ERR-06).
 */
@QuarkusTest
class AchievementsTest {

    static final String TEAM_1 = "10000000-0000-4000-8000-000000000001";
    static final String TEAM_2 = "10000000-0000-4000-8000-000000000002";
    static final String ANNA = "20000000-0000-4000-8000-000000000005";
    static final String LEA = "20000000-0000-4000-8000-000000000006";
    static final String SARA = "20000000-0000-4000-8000-000000000008";
    static final String KIM = "20000000-0000-4000-8000-000000000011";
    /** Practice Tue 17.11. (Team 1 + 2), practice Thu 19.11. (Team 1), match days Sun 22.11. (Team 1), Sat 28.11. (Team 2). */
    static final String E01 = "40000000-0000-4000-8000-000000000001";
    static final String E02 = "40000000-0000-4000-8000-000000000002";
    static final String E04 = "40000000-0000-4000-8000-000000000004";
    static final String E05 = "40000000-0000-4000-8000-000000000005";
    static final String MATCH_03 = "50000000-0000-4000-8000-000000000003";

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
    void err01OffUntilAnAdminSwitchesThemOn() {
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

    @Test
    void err20TheCatalogueSaysWhatDecidesAboutEveryAchievement() {
        given().get("/api/achievements/catalogue").then().statusCode(401);
        JsonPath json = get(login("anna"), "/api/achievements/catalogue").statusCode(200).extract().jsonPath();
        assertThat(json.getList("achievement"), hasSize(Achievement.values().length));
        Map<String, Object> practices = json.getMap("find { it.achievement == 'PRACTICES' }");
        assertThat(practices.get("scope"), equalTo("TEAM"));
        assertThat(practices.get("kind"), equalTo("STARS"));
        assertThat(practices.get("stars"), equalTo(List.of(10, 25, 50, 100, 250)));
        Map<String, Object> loeli = json.getMap("find { it.achievement == 'NO_SHOW' }");
        assertThat(loeli.get("rarity"), equalTo("LOELI"));
        assertThat(loeli.get("secret"), equalTo(true));
        assertThat(loeli.get("enabledByDefault"), equalTo(false));
        assertThat(json.getBoolean("find { it.achievement == 'LIGHTNING' }.computed"), equalTo(false));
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
    void err04AJuniorTeamGetsTheTamerLooksAndNeverALoeli() {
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
        // Switched on while the team was active: gone all the same
        assertThat(all.getBoolean("teams[0].settings.find { it.achievement == 'NO_SHOW' }.enabled"), equalTo(false));
        put(petra, team + "/achievements/NO_SHOW", setting(true, 0, null)).statusCode(409).body("rule", equalTo("ERR-04"));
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
        assertThat(open.getString("closesAt"), equalTo("2026-11-25T13:00:00+01:00"));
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
        assertThat(earned(eva, TEAM_2, "CLEAN_SHEET").get("count"), equalTo(1));
        assertThat(earned(eva, TEAM_2, "BLIND_SAVE"), nullValue());
        // Ella is the goalie, Zoe was not there
        assertThat(earned(mine("ella"), TEAM_2, "BLIND_SAVE").get("count"), equalTo(1));
        assertThat(earned(mine("zoe"), TEAM_2, "BEATEN"), nullValue());
        assertThat(news("eva"), hasItem("ACHIEVEMENT BEATEN"));
        assertThat(eva.getList("teams[0].opponents.opponent"), contains("UH Testingen"));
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
}
