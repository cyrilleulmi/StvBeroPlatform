package ch.stvbero.platform.attendance.event;

import ch.stvbero.platform.core.error.Concurrently;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import io.restassured.response.ValidatableResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.allOf;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

/**
 * F-05: match days and call-up (AUF-10 to AUF-28, RR-03, S9, S11). IDs from docs/test-data.md.
 */
@QuarkusTest
class MatchDaysTest {

    static final String TEAM_1 = "10000000-0000-4000-8000-000000000001";
    static final String PETRA = "20000000-0000-4000-8000-000000000002";
    static final String ANNA = "20000000-0000-4000-8000-000000000005";
    static final String NINA = "20000000-0000-4000-8000-000000000009";
    static final String KIM = "20000000-0000-4000-8000-000000000011";
    static final String TINA = "20000000-0000-4000-8000-000000000016";
    static final String T01 = "40000000-0000-4000-8000-000000000001";
    static final String T04 = "40000000-0000-4000-8000-000000000004";
    static final String T05 = "40000000-0000-4000-8000-000000000005";
    static final String MATCH_01 = "50000000-0000-4000-8000-000000000001";
    static final String MATCH_02 = "50000000-0000-4000-8000-000000000002";
    static final String MATCH_03 = "50000000-0000-4000-8000-000000000003";

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static ValidatableResponse event(String session, String id) {
        return given().cookie("stv_session", session).get("/api/events/" + id).then();
    }

    private static ValidatableResponse callUp(String session, String id) {
        return given().cookie("stv_session", session).get("/api/events/" + id + "/call-up").then();
    }

    private static ValidatableResponse setCallUp(String session, String id, String body) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON).body(body)
                .put("/api/events/" + id + "/call-up").then();
    }

    private static ValidatableResponse publish(String session, String id) {
        return given().cookie("stv_session", session).post("/api/events/" + id + "/call-up/publish").then();
    }

    private static ValidatableResponse addMatch(String session, String event, String body) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON).body(body)
                .post("/api/events/" + event + "/matches").then();
    }

    private static ValidatableResponse updateMatch(String session, String event, String match, String body) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON).body(body)
                .put("/api/events/" + event + "/matches/" + match).then();
    }

    private static ValidatableResponse deleteMatch(String session, String event, String match) {
        return given().cookie("stv_session", session).delete("/api/events/" + event + "/matches/" + match).then();
    }

    private static void clock(String now) {
        given().contentType(ContentType.JSON).body("{\"now\":\"" + now + "\"}").put("/api/test/clock").then().statusCode(204);
    }

    private static String personIds(String... ids) {
        return "{\"personIds\":[" + String.join(",", List.of(ids).stream().map(id -> "\"" + id + "\"").toList()) + "]}";
    }

    // ------------------------------------------------------------------ Seed (criterion 1)

    @Test
    void seedEvent04WithMatchesMeetingPointAndDraft() {
        JsonPath json = event(login("petra"), T04).statusCode(200).extract().jsonPath();
        // AUF-14: by start time
        assertThat(json.getList("matches.id"), contains(MATCH_01, MATCH_02));
        assertThat(json.getList("matches.opponent"), contains("UHC Musterdorf", "Unihockey Beispielstadt"));
        assertThat(json.getList("matches.home"), contains(true, false));
        assertThat(json.getList("matches.startTime"), contains("2026-11-22T09:30:00+01:00", "2026-11-22T11:45:00+01:00"));
        assertThat(json.getList("matches.source"), everyItem(equalTo("SWISS_UNIHOCKEY")));
        assertThat(json.getList("matches.suMatchId"), contains(5000001, 5000002));
        assertThat(json.getString("meetingPoint.location"), equalTo("Parkplatz Sporthalle Nord"));
        assertThat(json.getString("meetingPoint.time"), equalTo("2026-11-22T08:00:00+01:00"));
        assertThat(json.getString("location.mapsUrl"), equalTo("https://www.google.com/maps/search/?api=1&query=Sporthalle+Seefeld+Musterdorf"));
        assertThat(json.getString("notes"), equalTo("Weisse Trikots mitnehmen"));
        assertThat(json.getString("callUpStatus"), equalTo("DRAFT"));
        // Petra is coach in Team 1: no own call-up status
        assertThat(json.get("myCallUp"), nullValue());
    }

    @Test
    void seedEvent05PublishedWithAMatch() {
        JsonPath json = event(login("marc"), T05).statusCode(200).extract().jsonPath();
        assertThat(json.getList("matches.id"), contains(MATCH_03));
        assertThat(json.getString("matches[0].source"), equalTo("MANUAL"));
        assertThat(json.getString("callUpStatus"), equalTo("PUBLISHED"));
        // AUF-24: every player sees her status; Petra is a player in Team 2
        assertThat(event(login("eva"), T05).extract().path("myCallUp"), equalTo("CALLED_UP"));
        assertThat(event(login("petra"), T05).extract().path("myCallUp"), equalTo("CALLED_UP"));
        assertThat(event(login("lea"), T05).extract().path("myCallUp"), equalTo("NOT_CALLED_UP"));
    }

    @Test
    void auf23DraftStaysHiddenFromPlayers() {
        JsonPath json = event(login("anna"), T04).statusCode(200).extract().jsonPath();
        assertThat(json.getString("callUpStatus"), equalTo("NONE"));
        assertThat(json.getString("myCallUp"), equalTo("NO_CALL_UP_YET"));
    }

    @Test
    void practiceHasNoMatchesAndNoCallUp() {
        JsonPath json = event(login("anna"), T01).statusCode(200).extract().jsonPath();
        assertThat(json.get("matches"), nullValue());
        assertThat(json.get("callUpStatus"), nullValue());
        assertThat(json.get("myCallUp"), nullValue());
    }

    // ------------------------------------------------------------------ Read call-up (criteria 4, 7)

    @Test
    void auf21Auf22SelectionByLinesWithResponseStatus() {
        JsonPath json = callUp(login("petra"), T04).statusCode(200).extract().jsonPath();
        assertThat(json.getString("status"), equalTo("DRAFT"));
        assertThat(json.getInt("calledUpCount"), equalTo(5));
        assertThat(json.get("publishedAt"), nullValue());
        assertThat(json.getList("groups.name"), contains("Linie 1", "Linie 2", "Goalies", "Ohne Linie"));
        assertThat(json.getList("groups.type"), contains("LINE", "LINE", "GOALIES", "NO_LINE"));
        assertThat(json.getList("groups[0].entries.person.firstName"), contains("Mia", "Lea", "Anna"));
        assertThat(json.getList("groups[0].entries.response.status"), contains("MAYBE", "ATTENDING", "ATTENDING"));
        assertThat(json.getString("groups[0].entries[0].response.comment"), equalTo("Muss evtl. arbeiten"));
        assertThat(json.getList("groups[0].entries.calledUp"), contains(true, true, true));
        assertThat(json.getList("groups[1].entries.person.firstName"), contains("Sara", "Nina"));
        assertThat(json.getList("groups[1].entries.response.status"), contains("ATTENDING", "PENDING"));
        assertThat(json.getList("groups[1].entries.calledUp"), contains(true, false));
        assertThat(json.getList("groups[2].entries.person.firstName"), contains("Jana"));
        assertThat(json.getList("groups[3].entries.person.firstName"), contains("Kim"));
        assertThat(json.getList("groups[3].entries.response.status"), contains("DECLINED"));
    }

    @Test
    void auf28CoachesAreNotInTheSelection() {
        JsonPath json = callUp(login("petra"), T04).statusCode(200).extract().jsonPath();
        assertThat(json.getList("groups.entries.person.id.flatten()"), not(hasItem(PETRA)));
        assertThat(json.getList("groups.entries.person.id.flatten()").size(), equalTo(7));
    }

    @Test
    void s11CallUpOnlyForCoachesAndAdmins() {
        callUp(login("anna"), T04).statusCode(403).body("rule", equalTo("RR-07"));
        // Lea is a player only: no call-up. Marc is coach of Team 2 and manages Team 1's call-up too (F-12).
        callUp(login("lea"), T05).statusCode(403);
        setCallUp(login("lea"), T05, personIds(ANNA)).statusCode(403);
        callUp(login("marc"), T04).statusCode(200);
        setCallUp(login("anna"), T04, personIds(ANNA)).statusCode(403);
        publish(login("anna"), T04).statusCode(403);
        callUp(login("alex"), T04).statusCode(200);
        callUp(login("marc"), T05).statusCode(200);
    }

    @Test
    void auf02NoCallUpForPractices() {
        callUp(login("petra"), T01).statusCode(409).body("rule", equalTo("AUF-02"));
        setCallUp(login("petra"), T01, personIds(ANNA)).statusCode(409);
    }

    @Test
    void callUpOfUnknownEventGives404() {
        callUp(login("petra"), "40000000-0000-4000-8000-000000000099").statusCode(404);
    }

    // ------------------------------------------------------------------ Set and publish call-up

    @Test
    void auf22PendingAndDeclinedCanAlsoBeCalledUp() {
        String petra = login("petra");
        JsonPath json = setCallUp(petra, T04, personIds(NINA, KIM)).statusCode(200).extract().jsonPath();
        assertThat(json.getInt("calledUpCount"), equalTo(2));
        assertThat(json.getString("status"), equalTo("DRAFT"));
        assertThat(json.getList("groups[1].entries.calledUp"), contains(false, true));
        assertThat(json.getList("groups[3].entries.calledUp"), contains(true));
        // stays saved
        assertThat(callUp(petra, T04).extract().path("calledUpCount"), equalTo(2));
    }

    @Test
    void auf28CoachAndOutsidersCannotBeCalledUp() {
        String petra = login("petra");
        setCallUp(petra, T04, personIds(ANNA, PETRA)).statusCode(422).body("rule", equalTo("AUF-28"));
        setCallUp(petra, T04, personIds(TINA)).statusCode(422);
        setCallUp(petra, T04, "{}").statusCode(400);
        assertThat(callUp(petra, T04).extract().path("calledUpCount"), equalTo(5));
    }

    @Test
    void s9PublishingShowsPlayersTheirStatus() {
        String petra = login("petra");
        assertThat(event(login("anna"), T04).extract().path("myCallUp"), equalTo("NO_CALL_UP_YET"));

        JsonPath json = publish(petra, T04).statusCode(200).extract().jsonPath();
        assertThat(json.getString("status"), equalTo("PUBLISHED"));
        assertThat(json.getString("publishedAt"), equalTo("2026-11-16T06:00:00+01:00"));

        assertThat(event(login("anna"), T04).extract().path("myCallUp"), equalTo("CALLED_UP"));
        assertThat(event(login("kim"), T04).extract().path("myCallUp"), equalTo("NOT_CALLED_UP"));
        assertThat(event(login("nina"), T04).extract().path("callUpStatus"), equalTo("PUBLISHED"));

        // only once
        publish(petra, T04).statusCode(409).body("rule", equalTo("AUF-23"));
        // A change afterwards: stays published, Kim now called up (AUF-27)
        setCallUp(petra, T04, personIds(ANNA, KIM)).statusCode(200).body("status", equalTo("PUBLISHED"));
        assertThat(event(login("kim"), T04).extract().path("myCallUp"), equalTo("CALLED_UP"));
        assertThat(event(login("lea"), T04).extract().path("myCallUp"), equalTo("NOT_CALLED_UP"));
    }

    @Test
    void auf23EmptyCallUpCannotBePublished() {
        String petra = login("petra");
        setCallUp(petra, T04, personIds()).statusCode(200).body("status", equalTo("NONE"));
        publish(petra, T04).statusCode(409).body("rule", equalTo("AUF-23"));
    }

    @Test
    void ter06PastOrCancelledCanNoLongerBeChanged() {
        String petra = login("petra");
        clock("2026-11-22T14:00:00+01:00");
        setCallUp(petra, T04, personIds(ANNA)).statusCode(409).body("rule", equalTo("TER-06"));
        publish(petra, T04).statusCode(409);
        callUp(petra, T04).statusCode(200);
    }

    @Test
    void e151ChangeTouchesOnlyThePlayersNamed() {
        String petra = login("petra");
        String marc = login("marc");
        // Both coaches loaded the same selection (Anna called up, Kim not); each changes one player.
        changeCallUp(petra, T04, "[\"" + KIM + "\"]", "[]").statusCode(200).body("calledUpCount", equalTo(6));
        changeCallUp(marc, T04, "[]", "[\"" + ANNA + "\"]").statusCode(200).body("calledUpCount", equalTo(5));
        JsonPath json = callUp(petra, T04).extract().jsonPath();
        assertThat(json.getList("groups.entries.flatten().findAll { it.calledUp }.person.id"),
                allOf(hasItem(KIM), not(hasItem(ANNA))));
        // Adding twice or removing someone not called up changes nothing
        changeCallUp(petra, T04, "[\"" + KIM + "\"]", "[\"" + ANNA + "\"]").statusCode(200)
                .body("calledUpCount", equalTo(5));
        // Rules as for the whole selection
        changeCallUp(petra, T04, "[\"" + KIM + "\"]", "[\"" + KIM + "\"]").statusCode(422);
        changeCallUp(petra, T04, "[\"" + PETRA + "\"]", "[]").statusCode(422).body("rule", equalTo("AUF-28"));
        changeCallUp(login("anna"), T04, "[]", "[]").statusCode(403);
        changeCallUp(petra, T01, "[]", "[]").statusCode(409);
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body("{\"add\":[]}")
                .post("/api/events/" + T04 + "/call-up/change").then().statusCode(400);
    }

    private static ValidatableResponse changeCallUp(String session, String id, String add, String remove) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON)
                .body("{\"add\":" + add + ",\"remove\":" + remove + "}")
                .post("/api/events/" + id + "/call-up/change").then();
    }

    @Test
    void concurrentSaveNeverGives500() {
        String petra = login("petra");
        List<Integer> codes = Concurrently.statusCodes(4,
                () -> setCallUp(petra, T04, personIds(ANNA)).extract().statusCode());
        assertThat(codes, everyItem(equalTo(200)));
    }

    // ------------------------------------------------------------------ Matches (criteria 2, 8)

    @Test
    void auf16CreateManualMatchDayWithMatches() {
        String petra = login("petra");
        String eventId = given().cookie("stv_session", petra).contentType(ContentType.JSON).body("""
                        {"type":"MATCH_DAY","title":"Spieltag","start":"2026-12-06T10:00:00+01:00",
                         "end":"2026-12-06T14:00:00+01:00","teamIds":["%s"],
                         "location":{"name":"Halle Ost","mapsUrl":"https://maps.google.com/?q=Halle+Ost"},
                         "notes":"Rote Trikots","meetingPoint":{"time":"2026-12-06T09:00:00+01:00","location":"Bahnhof"}}
                        """.formatted(TEAM_1))
                .post("/api/events").then().statusCode(201).extract().path("id");
        addMatch(petra, eventId, """
                {"opponent":"UHC Zwei","startTime":"2026-12-06T12:00:00+01:00","home":false}""").statusCode(201)
                .body("source", equalTo("MANUAL"));
        addMatch(petra, eventId, """
                {"opponent":"UHC Eins","startTime":"2026-12-06T10:00:00+01:00","home":true}""").statusCode(201);

        JsonPath json = event(petra, eventId).statusCode(200).extract().jsonPath();
        assertThat(json.getList("matches.opponent"), contains("UHC Eins", "UHC Zwei"));
        assertThat(json.getList("matches.home"), contains(true, false));
        assertThat(json.getString("meetingPoint.location"), equalTo("Bahnhof"));
        assertThat(json.getString("location.mapsUrl"), equalTo("https://maps.google.com/?q=Halle+Ost"));
        assertThat(json.getString("notes"), equalTo("Rote Trikots"));
        assertThat(json.getString("callUpStatus"), equalTo("NONE"));
        assertThat(event(login("anna"), eventId).extract().path("myCallUp"), equalTo("NO_CALL_UP_YET"));
    }

    @Test
    void addMatchRules() {
        String petra = login("petra");
        String newMatch = """
                {"opponent":"UHC Drei","startTime":"2026-11-22T12:30:00+01:00","home":true}""";
        addMatch(login("anna"), T04, newMatch).statusCode(403);
        addMatch(login("lea"), T04, newMatch).statusCode(403);
        addMatch(petra, T01, newMatch).statusCode(409).body("rule", equalTo("AUF-01"))
                .body("detail", equalTo("Nur ein Spieltag hat Spiele."));
        addMatch(petra, T04, """
                {"opponent":"UHC Drei","startTime":"2026-11-23T12:30:00+01:00","home":true}""")
                .statusCode(400).body("fields[0].field", equalTo("startTime"));
        addMatch(petra, T04, """
                {"opponent":"","startTime":"2026-11-22T12:30:00+01:00","home":true}""").statusCode(400);
        addMatch(petra, T04, newMatch).statusCode(201);
        assertThat(event(petra, T04).extract().jsonPath().getList("matches.opponent"),
                contains("UHC Musterdorf", "Unihockey Beispielstadt", "UHC Drei"));
    }

    @Test
    void auf15EnterResultAlsoAfterTheMatchDay() {
        String petra = login("petra");
        clock("2026-11-23T08:00:00+01:00");
        updateMatch(petra, T04, MATCH_01, """
                {"opponent":"UHC Musterdorf","startTime":"2026-11-22T09:30:00+01:00","home":true,"result":"5:3"}""")
                .statusCode(200).body("result", equalTo("5:3"));
        assertThat(event(login("anna"), T04).extract().path("matches[0].result"), equalTo("5:3"));
        updateMatch(petra, T04, MATCH_01, """
                {"opponent":"UHC Musterdorf","startTime":"2026-11-22T09:30:00+01:00","home":true,"result":"5-3"}""")
                .statusCode(400);
        updateMatch(login("anna"), T04, MATCH_01, """
                {"opponent":"UHC Musterdorf","startTime":"2026-11-22T09:30:00+01:00","home":true,"result":"1:0"}""")
                .statusCode(403);
    }

    @Test
    void auf15NoResultBeforeTheMatchHasStarted() {
        String petra = login("petra");
        String withResult = """
                {"opponent":"UHC Musterdorf","startTime":"2026-11-22T09:30:00+01:00","home":true,"result":"5:3"}""";
        updateMatch(petra, T04, MATCH_01, withResult).statusCode(409).body("rule", equalTo("AUF-15"))
                .body("detail", equalTo("Ein Resultat lässt sich erst eintragen, wenn das Spiel begonnen hat."));
        addMatch(petra, T04, """
                {"opponent":"UHC Drei","startTime":"2026-11-22T12:30:00+01:00","home":true,"result":"1:1"}""")
                .statusCode(409).body("rule", equalTo("AUF-15"));
        // Changing the match without a result still works
        updateMatch(petra, T04, MATCH_01, withResult.replace(",\"result\":\"5:3\"", "")).statusCode(200);
        clock("2026-11-22T09:30:00+01:00");
        updateMatch(petra, T04, MATCH_01, withResult).statusCode(200).body("result", equalTo("5:3"));
    }

    @Test
    void suh06ImportedMatchesAreProtected() {
        String petra = login("petra");
        updateMatch(petra, T04, MATCH_02, """
                {"opponent":"Andere","startTime":"2026-11-22T11:45:00+01:00","home":false}""")
                .statusCode(409).body("rule", equalTo("SUH-06"));
        deleteMatch(petra, T04, MATCH_02).statusCode(409);
        // Match of another event
        updateMatch(petra, T04, MATCH_03, """
                {"opponent":"UH Testingen","startTime":"2026-11-22T11:45:00+01:00","home":true}""").statusCode(404);
    }

    @Test
    void updateAndDeleteManuallyCreatedMatch() {
        String marc = login("marc");
        updateMatch(marc, T05, MATCH_03, """
                {"opponent":"UH Testingen II","startTime":"2026-11-28T14:15:00+01:00","home":false}""")
                .statusCode(200).body("opponent", equalTo("UH Testingen II")).body("home", equalTo(false));
        deleteMatch(login("lea"), T05, MATCH_03).statusCode(403);
        deleteMatch(marc, T05, MATCH_03).statusCode(204);
        assertThat(event(marc, T05).extract().jsonPath().getList("matches"), equalTo(List.of()));
        deleteMatch(marc, T05, MATCH_03).statusCode(404);
    }

    @Test
    void movingMatchDayMovesManuallyCreatedMatches() {
        String marc = login("marc");
        given().cookie("stv_session", marc).contentType(ContentType.JSON).body("""
                        {"type":"MATCH_DAY","title":"Spieltag","start":"2026-11-29T14:00:00+01:00",
                         "end":"2026-11-29T16:00:00+01:00","teamIds":["10000000-0000-4000-8000-000000000002"]}""")
                .put("/api/events/" + T05).then().statusCode(200)
                .body("matches[0].startTime", equalTo("2026-11-29T14:00:00+01:00"));
    }

    @Test
    void o48ImportedMatchDayOnlyReschedulableOnSameDayResultStaysEditable() {
        String petra = login("petra");
        String rescheduled = """
                {"type":"MATCH_DAY","title":"Spieltag","start":"2026-11-29T09:30:00+01:00",
                 "end":"2026-11-29T13:00:00+01:00","teamIds":["%s"]}""".formatted(TEAM_1);
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body(rescheduled)
                .put("/api/events/" + T04).then().statusCode(422)
                .body("rule", equalTo("SUH-05")).body("fields[0].field", equalTo("start"));
        // Match day and matches stay on 22.11.
        event(petra, T04).body("start", equalTo("2026-11-22T09:30:00+01:00"))
                .body("matches[0].startTime", equalTo("2026-11-22T09:30:00+01:00"));
        // Moving within the same day works
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body("""
                        {"type":"MATCH_DAY","title":"Spieltag","start":"2026-11-22T09:00:00+01:00",
                         "end":"2026-11-22T13:00:00+01:00","teamIds":["%s"]}""".formatted(TEAM_1))
                .put("/api/events/" + T04).then().statusCode(200);
        clock("2026-11-22T10:00:00+01:00");
        updateMatch(petra, T04, MATCH_01, """
                {"opponent":"UHC Musterdorf","startTime":"2026-11-22T09:30:00+01:00","home":true,"result":"2:1"}""")
                .statusCode(200).body("result", equalTo("2:1"));
    }

    @Test
    void auf01MatchDayWithMatchesStaysMatchDay() {
        given().cookie("stv_session", login("petra")).contentType(ContentType.JSON).body("""
                        {"type":"PRACTICE","title":"Training","start":"2026-11-22T09:30:00+01:00",
                         "end":"2026-11-22T13:00:00+01:00","teamIds":["%s"]}""".formatted(TEAM_1))
                .put("/api/events/" + T04).then().statusCode(409).body("rule", equalTo("AUF-01"));
    }

    @Test
    void auf03MatchDayBelongsToExactlyOneTeam() {
        // existing from F-03, here only as a check that match days still have one team
        JsonPath json = event(login("alex"), T04).statusCode(200).extract().jsonPath();
        assertThat(json.getList("teams.id"), containsInAnyOrder(TEAM_1));
    }

    // ------------------------------------------------------------------ Table ranks (AUF-34)

    @Test
    void auf34MatchDayShowsTheRanksOfTheLeagueTable() {
        // League of Team 1 in the seed: UHC Musterdorf 1st, Team 1 2nd, Unihockey Beispielstadt 3rd of 8
        event(login("anna"), T04).statusCode(200)
                .body("standing.rank", equalTo(2)).body("standing.teams", equalTo(8))
                .body("standing.league", equalTo("Herren Kleinfeld 3. Liga")).body("standing.group", equalTo("Gruppe 12"))
                .body("standing.teamId", equalTo(TEAM_1))
                .body("matches.opponentRank", org.hamcrest.Matchers.contains(1, 3));
    }

    @Test
    void auf34WithoutLeagueDataThereAreNoRanks() {
        // Team 2 is not linked with swiss unihockey
        event(login("marc"), T05).statusCode(200).body("standing", org.hamcrest.Matchers.nullValue())
                .body("matches[0].opponentRank", org.hamcrest.Matchers.nullValue());
        // An opponent that is not in the table has no rank
        String petra = login("petra");
        given().cookie("stv_session", petra).contentType(ContentType.JSON)
                .body("{\"opponent\":\"UHC Unbekannt\",\"startTime\":\"2026-11-22T13:00:00+01:00\",\"home\":true}")
                .post("/api/events/" + T04 + "/matches").then().statusCode(201);
        event(petra, T04).body("matches.opponentRank", org.hamcrest.Matchers.contains(1, 3, null));
    }

    @Test
    void ter33AMatchDayTellsWhenItsMatchesArePlayed() {
        String petra = login("petra");
        JsonPath detail = event(petra, T04).statusCode(200).extract().jsonPath();
        List<String> starts = detail.getList("matches.startTime");
        List<String> slotStarts = detail.getList("matchSlots.start");
        assertThat(slotStarts.size(), equalTo(starts.size()));
        // Each match lasts the match duration of the team, 50 minutes by default (TML-02)
        java.time.OffsetDateTime start = java.time.OffsetDateTime.parse(detail.getString("matchSlots[0].start"));
        java.time.OffsetDateTime end = java.time.OffsetDateTime.parse(detail.getString("matchSlots[0].end"));
        assertThat(java.time.Duration.between(start, end).toMinutes(), equalTo(50L));
        assertThat(start.toInstant(), equalTo(java.time.OffsetDateTime.parse(starts.get(0)).toInstant()));

        // The event list carries them too, and only for match days
        JsonPath list = given().cookie("stv_session", petra).get("/api/events?from=2026-11-01&to=2026-12-31").then()
                .statusCode(200).extract().jsonPath();
        assertThat(list.getList("find { it.id == '" + T04 + "' }.matchSlots.start"), equalTo(slotStarts));
        assertThat(list.getList("findAll { it.type != 'MATCH_DAY' }.matchSlots"), everyItem(nullValue()));
    }
}

