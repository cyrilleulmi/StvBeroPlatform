package ch.stvbero.platform.swissunihockey.comparison;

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
import static org.hamcrest.Matchers.nullValue;

/**
 * SUH-17: the team comparison against the simulator, which knows the whole group of Team 1 (docs/test-data.md,
 * simulated league). IDs from docs/test-data.md.
 */
@QuarkusTest
class ComparisonTest {

    static final String TEAM_1 = "10000000-0000-4000-8000-000000000001";
    static final String TEAM_2 = "10000000-0000-4000-8000-000000000002";
    static final String T04 = "40000000-0000-4000-8000-000000000004";
    static final int MUSTERDORF = 900011;
    static final int BEISPIELSTADT = 900012;
    static final int WALDBERG = 900014;

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static ValidatableResponse comparison(String person, String team, int opponent) {
        return given().cookie("stv_session", login(person))
                .get("/api/teams/" + team + "/league/comparison/" + opponent).then();
    }

    private static void outage(int suTeamId) {
        given().contentType(ContentType.JSON)
                .body("{\"suTeamId\":" + suTeamId + ",\"matches\":[],\"unavailable\":true}")
                .put("/api/test/swiss-unihockey/matches").then().statusCode(204);
    }

    private static void clock(String now) {
        given().contentType(ContentType.JSON).body("{\"now\":\"" + now + "\"}").put("/api/test/clock").then()
                .statusCode(204);
    }

    // ------------------------------------------------------------------ Both teams

    @Test
    void suh17BothTeamsWithTableBalanceAndForm() {
        comparison("anna", TEAM_1, MUSTERDORF).statusCode(200)
                .body("teamId", equalTo(TEAM_1))
                .body("teamName", equalTo("Team 1"))
                .body("league", equalTo("Herren Kleinfeld 3. Liga"))
                .body("group", equalTo("Gruppe 12"))
                .body("loadedAt", equalTo("2026-11-16T04:30:00+01:00"))
                .body("complete", equalTo(true))
                .body("own.suTeamId", equalTo(900001))
                .body("own.name", equalTo("Team 1"))
                .body("own.standing.rank", equalTo(2))
                .body("own.standing.points", equalTo(9))
                .body("own.total.matches", equalTo(6))
                .body("own.total.goalsFor", equalTo(31))
                .body("own.form.outcome", contains("WIN", "LOSS", "WIN", "DRAW", "WIN"))
                .body("own.streak.outcome", equalTo("WIN"))
                .body("own.streak.length", equalTo(1))
                .body("opponent.suTeamId", equalTo(MUSTERDORF))
                .body("opponent.name", equalTo("UHC Musterdorf"))
                .body("opponent.standing.rank", equalTo(1))
                .body("opponent.standing.points", equalTo(11))
                // The matches of the simulated league add up to the table
                .body("opponent.total.matches", equalTo(6))
                .body("opponent.total.wins", equalTo(5))
                .body("opponent.total.draws", equalTo(1))
                .body("opponent.total.goalsFor", equalTo(38))
                .body("opponent.total.goalsAgainst", equalTo(17))
                .body("opponent.home.matches", equalTo(2))
                .body("opponent.away.matches", equalTo(4))
                .body("opponent.form.opponent", contains("UH Talmatt", "Team 1", "STV Hügelwil",
                        "Unihockey Bergdorf", "UHC Waldberg"))
                .body("opponent.form.outcome", contains("WIN", "WIN", "DRAW", "WIN", "WIN"))
                .body("opponent.streak.length", equalTo(2))
                .body("opponent.highestWin.opponent", equalTo("UH Talmatt"))
                .body("opponent.highestWin.goalsFor", equalTo(8))
                .body("opponent.highestLoss", nullValue())
                .body("opponent.results", hasSize(6))
                .body("opponent.upcoming.opponent", contains("Team 1", "Floorball Seetal"));
    }

    @Test
    void suh17ScorersPeriodsAndFirstGoalsFromTheReports() {
        comparison("anna", TEAM_1, MUSTERDORF).statusCode(200)
                .body("opponent.reports.matches", equalTo(6))
                .body("opponent.reports.withReport", equalTo(6))
                .body("opponent.scorers", hasSize(5))
                .body("opponent.scorers[0].name", equalTo("R. Zeller"))
                // From the line-ups: he changed from the 9 to the 19 in November
                .body("opponent.scorers[0].fullName", equalTo("Reto Zeller"))
                .body("opponent.scorers[0].number", equalTo(19))
                .body("opponent.scorers[0].earlierNumbers", contains(9))
                .body("opponent.scorers[1].fullName", equalTo("Dario Gisler"))
                .body("opponent.scorers[1].number", equalTo(21))
                .body("opponent.scorers[1].earlierNumbers", hasSize(0))
                .body("own.scorers[0].fullName", equalTo("Anna Muster"))
                .body("own.scorers[0].number", equalTo(7))
                .body("opponent.scorers[0].goals", equalTo(16))
                .body("opponent.scorers[0].assists", equalTo(2))
                .body("opponent.scorers[0].points", equalTo(18))
                .body("opponent.scorers[0].matches", equalTo(6))
                .body("opponent.scorers[0].recentGoals", equalTo(9))
                // More points with fewer goals: sorted by points
                .body("opponent.scorers.name", contains("R. Zeller", "D. Gisler", "T. Amrein", "F. Imhof", "P. Stalder"))
                .body("opponent.periods.period", contains(1, 2))
                .body("opponent.periods.goalsFor", contains(26, 12))
                .body("opponent.periods.goalsAgainst", contains(13, 4))
                .body("opponent.firstGoal.matches", equalTo(6))
                .body("opponent.firstGoal.scoredFirst", equalTo(3))
                .body("opponent.firstGoal.wonScoringFirst", equalTo(3))
                .body("opponent.firstGoal.concededFirst", equalTo(3))
                .body("opponent.firstGoal.wonConcedingFirst", equalTo(2))
                .body("opponent.penalties.count", equalTo(9))
                .body("opponent.penalties.minutes", equalTo(18))
                .body("own.scorers[0].name", equalTo("A. Muster"))
                .body("own.scorers[0].goals", equalTo(14))
                .body("opponent.history.season", contains("2026/27", "2025/26", "2024/25"))
                .body("opponent.history[0].rank", equalTo("1."));
    }

    @Test
    void suh17ReportWithoutGoalsDoesNotCount() {
        // «UHC Waldberg – UH Talmatt 1:1» has no goals in its report
        comparison("anna", TEAM_1, WALDBERG).statusCode(200)
                .body("opponent.reports.matches", equalTo(6))
                .body("opponent.reports.withReport", equalTo(5))
                .body("opponent.total.goalsFor", equalTo(22))
                .body("opponent.firstGoal.matches", equalTo(5));
    }

    @Test
    void suh17HeadToHeadOverTheSeasonsAndTheNextMeeting() {
        comparison("anna", TEAM_1, MUSTERDORF).statusCode(200)
                .body("headToHead.matches.suMatchId", contains(5000015, 4900021, 4900008, 4800017))
                .body("headToHead.matches.outcome", contains("LOSS", "LOSS", "LOSS", "WIN"))
                .body("headToHead.matches[0].home", equalTo(false))
                .body("headToHead.matches[0].goalsFor", equalTo(3))
                .body("headToHead.matches[0].goalsAgainst", equalTo(6))
                .body("headToHead.total.matches", equalTo(4))
                .body("headToHead.total.wins", equalTo(1))
                .body("headToHead.total.losses", equalTo(3))
                .body("headToHead.total.goalsFor", equalTo(16))
                .body("headToHead.total.goalsAgainst", equalTo(22))
                .body("nextMeeting.suMatchId", equalTo(5000001))
                .body("nextMeeting.startTime", equalTo("2026-11-22T09:30:00+01:00"))
                .body("nextMeeting.home", equalTo(true))
                .body("nextMeeting.hall", equalTo("Sporthalle Seefeld"))
                .body("nextMeeting.eventId", equalTo(T04));
        // Not met yet in this season: only the seasons before
        comparison("anna", TEAM_1, BEISPIELSTADT).statusCode(200)
                .body("headToHead.matches.suMatchId", contains(4900030, 4900012))
                .body("headToHead.matches.outcome", contains("WIN", "DRAW"))
                .body("nextMeeting.suMatchId", equalTo(5000002))
                .body("nextMeeting.home", equalTo(false));
    }

    @Test
    void suh17CommonOpponentsInTheOrderOfTheTable() {
        comparison("anna", TEAM_1, MUSTERDORF).statusCode(200)
                .body("commonOpponents.team", contains("UHC Waldberg", "Unihockey Bergdorf", "STV Hügelwil",
                        "UH Talmatt"))
                .body("commonOpponents.rank", contains(5, 6, 7, 8))
                .body("commonOpponents[0].own[0].goalsFor", equalTo(5))
                .body("commonOpponents[0].own[0].goalsAgainst", equalTo(2))
                .body("commonOpponents[0].opponent[0].goalsFor", equalTo(7))
                .body("commonOpponents[0].opponent[0].goalsAgainst", equalTo(3));
    }

    // ------------------------------------------------------------------ Where the comparison opens from

    @Test
    void suh17LeagueAndMatchDayNameTheOpponentAtSwissUnihockey() {
        given().cookie("stv_session", login("anna")).get("/api/teams/" + TEAM_1 + "/league").then().statusCode(200)
                .body("table.suTeamId", contains(900011, 900001, 900012, 900013, 900014, 900015, 900016, 900017))
                .body("upcoming.opponentSuTeamId", contains(900011, 900012, 900017, 900013))
                .body("results[0].opponentSuTeamId", equalTo(900015));
        given().cookie("stv_session", login("anna")).get("/api/events/" + T04).then().statusCode(200)
                .body("standing.teamId", equalTo(TEAM_1))
                .body("matches.opponentSuTeamId", contains(900011, 900012));
    }

    // ------------------------------------------------------------------ Who and what

    @Test
    void suh17OnlyForThoseWhoSeeTheTeam() {
        comparison("petra", TEAM_1, MUSTERDORF).statusCode(200);
        comparison("alex", TEAM_1, MUSTERDORF).statusCode(200);
        comparison("eva", TEAM_1, MUSTERDORF).statusCode(403);    // player of Team 2 only
        given().get("/api/teams/" + TEAM_1 + "/league/comparison/" + MUSTERDORF).then().statusCode(401);
    }

    @Test
    void suh17OnlyAnotherTeamOfTheTable() {
        comparison("anna", TEAM_1, 900001).statusCode(404);    // the own team
        comparison("anna", TEAM_1, 900002).statusCode(404);    // a team of the club, not of the table
        comparison("marc", TEAM_2, MUSTERDORF).statusCode(409).body("rule", equalTo("SUH-02"));    // not linked
        comparison("anna", "10000000-0000-4000-8000-00000000ffff", MUSTERDORF).statusCode(404);
    }

    // ------------------------------------------------------------------ swiss unihockey not reachable (SUH-09)

    @Test
    void suh09WithoutSwissUnihockeyTheTableStaysAndThePartIsMissing() {
        outage(MUSTERDORF);

        comparison("anna", TEAM_1, MUSTERDORF).statusCode(200)
                .body("complete", equalTo(false))
                .body("opponent.standing.rank", equalTo(1))
                .body("opponent.results", hasSize(0))
                .body("opponent.scorers", hasSize(0))
                .body("opponent.history", hasSize(0))
                // The own matches are known from the league data; only the report of the match against the
                // opponent is missing
                .body("own.results", hasSize(6))
                .body("own.reports.withReport", equalTo(5))
                .body("headToHead.matches.suMatchId", contains(5000015));
    }

    @Test
    void suh17WhatWasLoadedIsKeptAndUsedWhenSwissUnihockeyIsDown() {
        comparison("anna", TEAM_1, MUSTERDORF).statusCode(200).body("complete", equalTo(true));
        outage(MUSTERDORF);

        // Still fresh: swiss unihockey is not asked again
        comparison("anna", TEAM_1, MUSTERDORF).statusCode(200)
                .body("complete", equalTo(true))
                .body("opponent.results", hasSize(6))
                .body("opponent.scorers[0].name", equalTo("R. Zeller"))
                .body("headToHead.matches", hasSize(4));

        // The match list is asked again after three hours: not reachable, so the kept one is shown
        clock("2026-11-16T10:00:00+01:00");
        comparison("anna", TEAM_1, MUSTERDORF).statusCode(200)
                .body("complete", equalTo(false))
                .body("opponent.results", hasSize(6))
                .body("opponent.scorers[0].goals", equalTo(16));
    }
}
