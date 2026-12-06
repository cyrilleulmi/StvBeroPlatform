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
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

/**
 * Switching the achievements off per team and per person (ERR-78, ERR-79) and the «Teamfoto» (ERR-80), through the
 * API in the test data set: Petra coaches Team 1, in which Anna, Sara, Lea, Jana and Kim play; Lea also plays in
 * Team 2. The match day of Sun 22.11.2026 is Team 1's.
 */
@QuarkusTest
class ParticipationTest {

    static final String TEAM_1 = AchievementsTest.TEAM_1;
    static final String TEAM_2 = AchievementsTest.TEAM_2;
    static final String ANNA = AchievementsTest.ANNA;
    static final String LEA = AchievementsTest.LEA;
    static final String SARA = AchievementsTest.SARA;
    static final String E01 = AchievementsTest.E01;
    static final String E04 = AchievementsTest.E04;
    static final String VOTE = "/api/events/" + E04 + "/vote";
    static final String OFF = "{\"enabled\":false}";
    static final String ON = "{\"enabled\":true}";

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
        put(login("alex"), "/api/achievements/settings/enabled", ON).statusCode(204);
    }

    private static ValidatableResponse get(String key, String path) {
        return given().cookie("stv_session", login(key)).get(path).then();
    }

    private static ValidatableResponse put(String session, String path, String body) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON).body(body).put(path).then();
    }

    private static void clock(String now) {
        given().contentType(ContentType.JSON).body("{\"now\":\"" + now + "\"}").put("/api/test/clock").then().statusCode(204);
    }

    private static void vote(String key, String mvp) {
        put(login(key), VOTE, "{\"mvp\":" + (mvp == null ? "null" : "\"" + mvp + "\"") + ",\"tokens\":[]}").statusCode(200);
    }

    private static void team1(boolean enabled) {
        put(login("petra"), "/api/achievements/settings/teams/" + TEAM_1 + "/enabled", enabled ? ON : OFF).statusCode(204);
    }

    private static Map<String, Object> earned(JsonPath mine, String team, String achievement) {
        List<Map<String, Object>> list = mine.getList("teams.find { it.team.id == '" + team + "' }.earned");
        return list == null ? null
                : list.stream().filter(e -> achievement.equals(e.get("achievement"))).findFirst().orElse(null);
    }

    // ------------------------------------------------------------------ ERR-78: a team

    @Test
    void err78ATeamThatIsSwitchedOffTakesNoPart() {
        get("anna", "/api/achievements/participation").statusCode(200).body("club", equalTo(true))
                .body("mine", equalTo(true)).body("takesPart", equalTo(true)).body("teams.enabled", contains(true));
        // Coaches and admins switch it, players do not
        put(login("anna"), "/api/achievements/settings/teams/" + TEAM_1 + "/enabled", OFF).statusCode(403);
        team1(false);
        get("petra", "/api/achievements/settings").statusCode(200)
                .body("teams.find { it.team.id == '" + TEAM_1 + "' }.enabled", equalTo(false))
                .body("teams.find { it.team.id == '" + TEAM_2 + "' }.enabled", equalTo(true))
                // What the team chose per achievement stays as it was
                .body("teams.find { it.team.id == '" + TEAM_1 + "' }.settings.find { it.achievement == 'MVP' }.enabled",
                        equalTo(true));

        // Anna is only in Team 1: for her the achievements are off
        get("anna", "/api/achievements/participation").statusCode(200).body("mine", equalTo(true))
                .body("takesPart", equalTo(false)).body("teams.enabled", contains(false));
        get("anna", "/api/achievements/me").statusCode(404);
        get("anna", "/api/achievements/mascot").statusCode(404);
        get("anna", "/api/achievements/news").statusCode(200).body("enabled", equalTo(false));
        get("anna", "/api/tiles").statusCode(200).body("id", not(hasItem("errungenschaften")));
        get("kim", "/api/achievements/mascots").statusCode(200).body("personId", not(hasItem(ANNA)))
                .body("personId", hasItem(LEA));
        // Its coach still gets to the settings
        get("petra", "/api/tiles").statusCode(200).body("id", hasItem("errungenschaften"));
        // Lea also plays in Team 2: she takes part, without anything of Team 1
        get("lea", "/api/achievements/me").statusCode(200).body("teams.team.id", contains(TEAM_2));
        // No vote after its match day, no «Teamfoto»
        clock("2026-11-22T13:10:00+01:00");
        get("lea", VOTE).statusCode(404);
        get("petra", VOTE).statusCode(404);
        get("lea", "/api/achievements/teams/" + TEAM_1 + "/photo").statusCode(404);
        get("lea", "/api/achievements/by-hand/teams/" + TEAM_1).statusCode(403);
        get("petra", "/api/achievements/by-hand/teams/" + TEAM_1).statusCode(200).body("takesPart", not(hasItem(true)));

        team1(true);
        get("anna", "/api/achievements/me").statusCode(200).body("teams.team.id", contains(TEAM_1));
        get("anna", VOTE).statusCode(200).body("state", equalTo("OPEN"));
    }

    @Test
    void err78NothingIsAwardedInATeamThatIsOffAndItComesWhenItIsOnAgain() {
        clock("2026-11-22T13:10:00+01:00");
        for (String voter : List.of("anna", "sara", "petra", "jana")) {
            vote(voter, LEA);
        }
        vote("lea", ANNA);
        get("jana", VOTE).statusCode(200).body("state", equalTo("CLOSED"));
        // The team is switched off before anybody looked at her achievements
        team1(false);
        JsonPath off = get("lea", "/api/achievements/me").statusCode(200).extract().jsonPath();
        assertThat(earned(off, TEAM_1, "MVP"), nullValue());
        get("lea", "/api/achievements/mvps").statusCode(200).body("", empty());
        get("lea", "/api/achievements/news").statusCode(200).body("news.achievement", not(hasItem("MVP")));

        team1(true);
        JsonPath on = get("lea", "/api/achievements/me").statusCode(200).extract().jsonPath();
        assertThat(earned(on, TEAM_1, "MVP").get("count"), equalTo(1));
    }

    // ------------------------------------------------------------------ ERR-79: a person

    @Test
    void err79APersonSwitchesAllOfItOffForHerself() {
        clock("2026-11-22T13:10:00+01:00");
        put(login("sara"), "/api/achievements/participation", OFF).statusCode(200).body("club", equalTo(true))
                .body("mine", equalTo(false)).body("takesPart", equalTo(false)).body("teams.enabled", contains(true));
        put(login("sara"), "/api/achievements/participation", "{}").statusCode(400);

        // She sees nothing of them
        get("sara", "/api/achievements/me").statusCode(404);
        get("sara", "/api/achievements/mascot").statusCode(404);
        get("sara", "/api/achievements/news").statusCode(200).body("enabled", equalTo(false));
        get("sara", "/api/tiles").statusCode(200).body("id", not(hasItem("errungenschaften")));
        get("sara", VOTE).statusCode(404);
        get("sara", "/api/achievements/teams/" + TEAM_1 + "/photo").statusCode(404);
        // Nobody sees her mascot, and coaches see nothing of her
        get("kim", "/api/achievements/mascots").statusCode(200).body("personId", not(hasItem(SARA)))
                .body("personId", hasItem(ANNA));
        get("petra", "/api/achievements/persons/" + SARA).statusCode(404);
        get("petra", "/api/achievements/by-hand/teams/" + TEAM_1).statusCode(200)
                .body("find { it.person.id == '" + SARA + "' }.takesPart", equalTo(false))
                .body("find { it.person.id == '" + SARA + "' }.awards", equalTo(0))
                .body("find { it.person.id == '" + ANNA + "' }.takesPart", equalTo(true));
        given().cookie("stv_session", login("petra")).contentType(ContentType.JSON)
                .body("{\"personId\":\"" + SARA + "\",\"achievement\":\"TOKEN_WALL\"}")
                .post("/api/achievements/by-hand/teams/" + TEAM_1).then().statusCode(409).body("rule", equalTo("ERR-79"));

        // She is no candidate of the vote and is not waited for: with the four others it is closed
        get("anna", VOTE).statusCode(200).body("candidates.firstName", contains("Lea", "Jana"));
        put(login("anna"), VOTE, "{\"mvp\":\"" + SARA + "\",\"tokens\":[]}").statusCode(422);
        vote("anna", LEA);
        vote("lea", ANNA);
        vote("petra", LEA);
        get("jana", VOTE).statusCode(200).body("state", equalTo("OPEN"));
        vote("jana", LEA);
        get("jana", VOTE).statusCode(200).body("state", equalTo("CLOSED")).body("voters", equalTo(4));

        // Switched on again, everything is back
        put(login("sara"), "/api/achievements/participation", ON).statusCode(200).body("takesPart", equalTo(true));
        get("sara", "/api/achievements/me").statusCode(200);
        get("sara", "/api/tiles").statusCode(200).body("id", hasItem("errungenschaften"));
        get("kim", "/api/achievements/mascots").statusCode(200).body("personId", hasItem(SARA));
    }

    @Test
    void err79TheSeriesGoesOnWhereItStoodAndSkipsTheTimeInBetween() {
        // Anna answers everything of the first week: a level
        put(login("anna"), "/api/events/" + E01 + "/responses/me", "{\"status\":\"ATTENDING\"}").statusCode(200);
        clock("2026-11-23T06:00:00+01:00");
        get("anna", "/api/achievements/me").statusCode(200).body("series.level", equalTo(1));
        // She switches off; the week after, a response deadline passes without her answer
        put(login("anna"), "/api/achievements/participation", OFF).statusCode(200);
        clock("2026-11-30T06:00:00+01:00");
        put(login("anna"), "/api/achievements/participation", ON).statusCode(200);
        // The missed week is neither a step nor a fall
        get("anna", "/api/achievements/me").statusCode(200).body("series.level", equalTo(1))
                .body("series.best", equalTo(1)).body("series.total", equalTo(1));
        get("anna", "/api/achievements/news").statusCode(200).body("news.kind", not(hasItem("LEVEL_DOWN")));
    }

    // ------------------------------------------------------------------ ERR-80: the «Teamfoto»

    @Test
    void err80TheTeamPhotoShowsTheMascotOfEverybodyWhoTakesPart() {
        given().get("/api/achievements/teams/" + TEAM_1 + "/photo").then().statusCode(401);
        JsonPath photo = get("anna", "/api/achievements/teams/" + TEAM_1 + "/photo").statusCode(200).extract().jsonPath();
        assertThat(photo.getString("team.name"), equalTo("Team 1"));
        // By last name; the coach is on it too
        assertThat(photo.getList("members.person.firstName"), hasItem("Petra"));
        assertThat(photo.getList("members.person.id"), hasItem(SARA));
        assertThat(photo.getString("members.find { it.person.firstName == 'Petra' }.role"), equalTo("COACH"));
        // E-244: the group of the team she is in, to line them up by lines; Kim has none
        assertThat(photo.getString("members.find { it.person.id == '" + ANNA + "' }.group.name"), equalTo("Linie 1"));
        assertThat(photo.getString("members.find { it.person.id == '" + ANNA + "' }.group.type"), equalTo("LINE"));
        assertThat(photo.getInt("members.find { it.person.id == '" + ANNA + "' }.group.sortOrder"), equalTo(1));
        assertThat(photo.getList("members.findAll { it.group?.type == 'GOALIES' }.group.name"), hasItem("Goalies"));
        assertThat(photo.getString("members.find { it.person.firstName == 'Kim' }.group"), nullValue());
        assertThat(photo.getString("members.find { it.person.firstName == 'Petra' }.group"), nullValue());
        assertThat(photo.getInt("members.find { it.person.id == '" + ANNA + "' }.mascot.level"), equalTo(0));
        assertThat(photo.getString("members.find { it.person.id == '" + ANNA + "' }.mascot.personId"), equalTo(ANNA));
        // Not in the team: only coaches and admins
        get("eva", "/api/achievements/teams/" + TEAM_1 + "/photo").statusCode(403);
        get("marc", "/api/achievements/teams/" + TEAM_1 + "/photo").statusCode(200);
        get("alex", "/api/achievements/teams/" + TEAM_1 + "/photo").statusCode(200);
        get("alex", "/api/achievements/teams/00000000-0000-4000-8000-000000000000/photo").statusCode(404);

        // Who switched off is not on it
        put(login("sara"), "/api/achievements/participation", OFF).statusCode(200);
        get("anna", "/api/achievements/teams/" + TEAM_1 + "/photo").statusCode(200)
                .body("members.person.id", not(hasItem(SARA))).body("members.person.id", hasItem(ANNA));
        // While the club has achievements off there is none
        put(login("alex"), "/api/achievements/settings/enabled", OFF).statusCode(204);
        get("anna", "/api/achievements/teams/" + TEAM_1 + "/photo").statusCode(404);
    }
}
