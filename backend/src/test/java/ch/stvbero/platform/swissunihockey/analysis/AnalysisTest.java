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
import static org.hamcrest.Matchers.nullValue;

/**
 * SUH-17: the team analysis against the simulator, which knows the whole group of Team 1 with a cup match in summer
 * and matches of the season before (docs/test-data.md, simulated league). IDs from docs/test-data.md.
 */
@QuarkusTest
class AnalysisTest {

    static final String TEAM_1 = "10000000-0000-4000-8000-000000000001";
    static final String TEAM_2 = "10000000-0000-4000-8000-000000000002";
    static final String T04 = "40000000-0000-4000-8000-000000000004";
    static final int OWN = 900001;
    static final int MUSTERDORF = 900011;
    static final int BEISPIELSTADT = 900012;
    static final int WALDBERG = 900014;

    /** Only this season, next to the own team: the figures add up to the table. */
    static final String SEASON_COMPARED = "range=SEASON&compare=true";

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static ValidatableResponse analysis(String person, String team, int suTeamId, String query) {
        return given().cookie("stv_session", login(person))
                .get("/api/teams/" + team + "/analysis/" + suTeamId + (query.isEmpty() ? "" : "?" + query)).then();
    }

    private static ValidatableResponse analysis(String person, String team, int suTeamId) {
        return analysis(person, team, suTeamId, "");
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

    // ------------------------------------------------------------------ One team, the time span

    @Test
    void suh17OnlyTheAnalysedTeamOverItsLastTenMatches() {
        analysis("anna", TEAM_1, MUSTERDORF).statusCode(200)
                .body("teamId", equalTo(TEAM_1))
                .body("teamName", equalTo("Team 1"))
                .body("range.kind", equalTo("MATCHES"))
                .body("range.count", equalTo(10))
                .body("range.season", equalTo("2026/27"))
                .body("loadedAt", notNullValue())
                .body("complete", equalTo(true))
                .body("comparable", equalTo(true))
                // Not asked for: no own team and nothing between the two
                .body("own", nullValue())
                .body("nextMeeting", nullValue())
                .body("headToHead", nullValue())
                .body("commonOpponents", hasSize(0))
                .body("team.suTeamId", equalTo(MUSTERDORF))
                .body("team.name", equalTo("UHC Musterdorf"))
                .body("team.league", equalTo("Herren Kleinfeld 3. Liga"))
                .body("team.group", equalTo("Gruppe 12"))
                .body("team.standing.rank", equalTo(1))
                .body("team.standing.points", equalTo(11))
                // Six of the championship, the cup match of August and three of the four of 2025/26
                .body("team.results", hasSize(10))
                .body("team.results.suMatchId", contains(5000118, 5000015, 5000111, 5000107, 5000105, 5000101,
                        5000090, 4900021, 4900015, 4900008))
                .body("team.total.matches", equalTo(10))
                .body("team.total.wins", equalTo(9))
                .body("team.total.draws", equalTo(1))
                .body("team.total.losses", equalTo(0))
                .body("team.total.goalsFor", equalTo(65))
                .body("team.total.goalsAgainst", equalTo(30))
                .body("team.reports.matches", equalTo(10))
                .body("team.reports.withReport", equalTo(10))
                .body("team.form", hasSize(5))
                .body("team.scorers[0].fullName", equalTo("Reto Zeller"))
                // The next matches do not depend on the time span
                .body("team.upcoming.opponent", contains("Team 1", "Floorball Seetal"));
    }

    @Test
    void suh17TheLastMatchesAsManyAsAskedFor() {
        analysis("anna", TEAM_1, MUSTERDORF, "range=MATCHES&count=3").statusCode(200)
                .body("range.count", equalTo(3))
                .body("team.results.suMatchId", contains(5000118, 5000015, 5000111))
                .body("team.total.matches", equalTo(3))
                .body("team.total.goalsFor", equalTo(17))
                .body("team.reports.matches", equalTo(3));
        // More than swiss unihockey has: every match of the two seasons it knows
        analysis("anna", TEAM_1, MUSTERDORF, "range=MATCHES&count=50").statusCode(200)
                .body("team.results", hasSize(11))
                .body("team.results[10].suMatchId", equalTo(4900003));
    }

    @Test
    void suh17OnlyThisSeasonWithoutTheCupMatchOfTheSummer() {
        analysis("anna", TEAM_1, MUSTERDORF, "range=SEASON").statusCode(200)
                .body("range.kind", equalTo("SEASON"))
                .body("range.count", nullValue())
                // The matches of the championship add up to the table; the cup match of 22 August counts for 2025/26
                .body("team.results", hasSize(6))
                .body("team.total.matches", equalTo(6))
                .body("team.total.wins", equalTo(5))
                .body("team.total.draws", equalTo(1))
                .body("team.total.goalsFor", equalTo(38))
                .body("team.total.goalsAgainst", equalTo(17))
                // Home and away are gone: a match day is at one place for all (E-201)
                .body("team.home", nullValue())
                .body("team.form.opponent", contains("UH Talmatt", "Team 1", "STV Hügelwil",
                        "Unihockey Bergdorf", "UHC Waldberg"))
                .body("team.form.outcome", contains("WIN", "WIN", "DRAW", "WIN", "WIN"))
                .body("team.streak.length", equalTo(2))
                .body("team.highestWin.opponent", equalTo("UH Talmatt"))
                .body("team.highestWin.goalsFor", equalTo(8))
                .body("team.highestLoss", nullValue());
    }

    @Test
    void suh17TheLastSeasonsCountTheSummerForTheSeasonBefore() {
        analysis("anna", TEAM_1, MUSTERDORF, "range=SEASONS&count=1").statusCode(200)
                .body("range.kind", equalTo("SEASONS"))
                .body("range.count", equalTo(1))
                .body("team.results", hasSize(6));
        // Without a count: two seasons, 2025/26 with the cup match of August 2026
        analysis("anna", TEAM_1, MUSTERDORF, "range=SEASONS").statusCode(200)
                .body("range.count", equalTo(2))
                .body("team.results", hasSize(11))
                .body("team.results[6].suMatchId", equalTo(5000090))
                .body("team.results[6].startTime", equalTo("2026-08-22T18:00:00+02:00"))
                .body("team.total.matches", equalTo(11))
                .body("team.total.goalsFor", equalTo(69));
    }

    @Test
    void suh17CountOutOfRangeIsRefused() {
        analysis("anna", TEAM_1, MUSTERDORF, "range=MATCHES&count=0").statusCode(400)
                .body("fields[0].field", equalTo("count"));
        analysis("anna", TEAM_1, MUSTERDORF, "range=MATCHES&count=51").statusCode(400);
        analysis("anna", TEAM_1, MUSTERDORF, "range=SEASONS&count=6").statusCode(400);
    }

    @Test
    void suh17ScorersPeriodsAndFirstGoalsFromTheReports() {
        analysis("anna", TEAM_1, MUSTERDORF, SEASON_COMPARED).statusCode(200)
                .body("team.reports.matches", equalTo(6))
                .body("team.reports.withReport", equalTo(6))
                .body("team.scorers", hasSize(5))
                .body("team.scorers[0].name", equalTo("R. Zeller"))
                // From the line-ups: he changed from the 9 to the 19 in November
                .body("team.scorers[0].fullName", equalTo("Reto Zeller"))
                .body("team.scorers[0].number", equalTo(19))
                .body("team.scorers[0].earlierNumbers", contains(9))
                .body("team.scorers[1].fullName", equalTo("Dario Gisler"))
                .body("team.scorers[1].number", equalTo(21))
                .body("team.scorers[1].earlierNumbers", hasSize(0))
                .body("own.scorers[0].fullName", equalTo("Anna Muster"))
                .body("own.scorers[0].number", equalTo(7))
                .body("team.scorers[0].goals", equalTo(16))
                .body("team.scorers[0].assists", equalTo(2))
                .body("team.scorers[0].points", equalTo(18))
                .body("team.scorers[0].matches", equalTo(6))
                .body("team.scorers[0].played", equalTo(6))
                // More points with fewer goals: sorted by points
                .body("team.scorers.name", contains("R. Zeller", "D. Gisler", "T. Amrein", "F. Imhof", "P. Stalder"))
                .body("team.periods.period", contains(1, 2))
                .body("team.periods.goalsFor", contains(26, 12))
                .body("team.periods.goalsAgainst", contains(13, 4))
                .body("team.firstGoal.matches", equalTo(6))
                .body("team.firstGoal.scoredFirst", equalTo(3))
                .body("team.firstGoal.wonScoringFirst", equalTo(3))
                .body("team.firstGoal.concededFirst", equalTo(3))
                .body("team.firstGoal.wonConcedingFirst", equalTo(2))
                .body("team.firstGoal.trailed", equalTo(3))
                .body("team.firstGoal.wonTrailing", equalTo(2))
                // The own team led first in five matches and was still behind in two of them
                .body("own.firstGoal.trailed", equalTo(3))
                .body("own.firstGoal.wonTrailing", equalTo(1))
                .body("team.penalties.count", equalTo(9))
                .body("team.penalties.minutes", equalTo(18))
                .body("own.scorers[0].name", equalTo("A. Muster"))
                .body("own.scorers[0].goals", equalTo(14))
                .body("team.history.season", contains("2026/27", "2025/26", "2024/25"))
                .body("team.history[0].rank", equalTo("1."));
    }

    @Test
    void suh17ReportWithoutGoalsDoesNotCount() {
        // «UHC Waldberg – UH Talmatt 1:1» has no goals in its report
        analysis("anna", TEAM_1, WALDBERG, "range=SEASON").statusCode(200)
                .body("team.reports.matches", equalTo(6))
                .body("team.reports.withReport", equalTo(5))
                .body("team.total.goalsFor", equalTo(22))
                .body("team.firstGoal.matches", equalTo(5));
    }

    // ------------------------------------------------------------------ Next to the own team

    @Test
    void suh17TheOwnTeamNextToItOverTheSameTimeSpan() {
        analysis("anna", TEAM_1, MUSTERDORF, SEASON_COMPARED).statusCode(200)
                .body("comparable", equalTo(true))
                .body("own.suTeamId", equalTo(OWN))
                .body("own.name", equalTo("Team 1"))
                .body("own.league", equalTo("Herren Kleinfeld 3. Liga"))
                .body("own.standing.rank", equalTo(2))
                .body("own.standing.points", equalTo(9))
                .body("own.total.matches", equalTo(6))
                .body("own.total.goalsFor", equalTo(31))
                .body("own.form.outcome", contains("WIN", "LOSS", "WIN", "DRAW", "WIN"))
                .body("own.streak.outcome", equalTo("WIN"))
                .body("own.streak.length", equalTo(1))
                .body("own.upcoming[0].eventId", equalTo(T04))
                .body("team.total.matches", equalTo(6));
        // The last ten matches of each of the two: the own team has six of this season and four of 2025/26
        analysis("anna", TEAM_1, MUSTERDORF, "compare=true").statusCode(200)
                .body("own.results", hasSize(10))
                .body("own.results.suMatchId", contains(5000016, 5000015, 5000014, 5000013, 5000012, 5000011,
                        4900030, 4900021, 4900012, 4900008))
                .body("team.results", hasSize(10));
    }

    @Test
    void suh17HeadToHeadOverTheSeasonsAndTheNextMeeting() {
        analysis("anna", TEAM_1, MUSTERDORF, SEASON_COMPARED).statusCode(200)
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
        // Not met yet in this season: only the seasons before. The time span does not limit the matches between
        // the two
        analysis("anna", TEAM_1, BEISPIELSTADT, SEASON_COMPARED).statusCode(200)
                .body("headToHead.matches.suMatchId", contains(4900030, 4900012))
                .body("headToHead.matches.outcome", contains("WIN", "DRAW"))
                .body("nextMeeting.suMatchId", equalTo(5000002))
                .body("nextMeeting.home", equalTo(false));
        analysis("anna", TEAM_1, MUSTERDORF, "compare=true").statusCode(200)
                .body("headToHead.matches.suMatchId", contains(5000015, 4900021, 4900008, 4800017));
    }

    @Test
    void suh17CommonOpponentsInTheOrderOfTheTable() {
        analysis("anna", TEAM_1, MUSTERDORF, SEASON_COMPARED).statusCode(200)
                .body("commonOpponents.name", contains("UHC Waldberg", "Unihockey Bergdorf", "STV Hügelwil",
                        "UH Talmatt"))
                .body("commonOpponents.rank", contains(5, 6, 7, 8))
                .body("commonOpponents[0].own[0].goalsFor", equalTo(5))
                .body("commonOpponents[0].own[0].goalsAgainst", equalTo(2))
                .body("commonOpponents[0].team[0].goalsFor", equalTo(7))
                .body("commonOpponents[0].team[0].goalsAgainst", equalTo(3));
        // Over the last ten matches both have also played «Unihockey Beispielstadt»
        analysis("anna", TEAM_1, MUSTERDORF, "compare=true").statusCode(200)
                .body("commonOpponents.name", contains("Unihockey Beispielstadt", "UHC Waldberg",
                        "Unihockey Bergdorf", "STV Hügelwil", "UH Talmatt"))
                .body("commonOpponents[4].team", hasSize(2));
    }

    // ------------------------------------------------------------------ Any team

    @Test
    void suh17TheOwnTeamCanBeAnalysedButNotComparedWithItself() {
        analysis("anna", TEAM_1, OWN, "range=SEASON&compare=true").statusCode(200)
                .body("comparable", equalTo(false))
                .body("own", nullValue())
                .body("headToHead", nullValue())
                .body("team.name", equalTo("Team 1"))
                .body("team.standing.rank", equalTo(2))
                .body("team.total.matches", equalTo(6))
                .body("team.scorers[0].fullName", equalTo("Anna Muster"));
    }

    @Test
    void suh17ATeamWithoutALinkAnalysesButDoesNotCompare() {
        // Team 2 is not linked with swiss unihockey: nothing to put next to the analysed team
        analysis("marc", TEAM_2, MUSTERDORF, "compare=true").statusCode(200)
                .body("teamName", equalTo("Team 2"))
                .body("comparable", equalTo(false))
                .body("own", nullValue())
                .body("team.name", equalTo("UHC Musterdorf"))
                .body("team.standing.rank", equalTo(1))
                .body("team.results", hasSize(10));
    }

    @Test
    void suh17ATeamSwissUnihockeyDoesNotKnow() {
        // A team of the club in the simulator, without table, matches and seasons
        analysis("anna", TEAM_1, 900002).statusCode(404)
                .body("detail", equalTo("swiss unihockey kennt kein Team mit der ID 900002."));
        analysis("anna", "10000000-0000-4000-8000-00000000ffff", MUSTERDORF).statusCode(404);
    }

    @Test
    void suh17ATeamIdSwissUnihockeyAnswersWithNotFoundIsNoOutage() {
        // The simulator answers «Team not found» for 999999, like the real interface for a mistyped team ID
        analysis("anna", TEAM_1, 999999).statusCode(404)
                .body("detail", equalTo("swiss unihockey kennt kein Team mit der ID 999999."));
        analysis("anna", TEAM_1, 999999, "range=SEASON&compare=true").statusCode(404);
    }

    // ------------------------------------------------------------------ Where the analysis opens from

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

    // ------------------------------------------------------------------ Who

    @Test
    void suh17OnlyForThoseWhoSeeTheTeam() {
        analysis("petra", TEAM_1, MUSTERDORF).statusCode(200);
        analysis("alex", TEAM_1, MUSTERDORF).statusCode(200);
        analysis("eva", TEAM_1, MUSTERDORF).statusCode(403);    // player of Team 2 only
        given().get("/api/teams/" + TEAM_1 + "/analysis/" + MUSTERDORF).then().statusCode(401);
    }

    // ------------------------------------------------------------------ swiss unihockey not reachable (SUH-09)

    @Test
    void suh09WithoutSwissUnihockeyTheTableStaysAndThePartIsMissing() {
        outage(MUSTERDORF);

        analysis("anna", TEAM_1, MUSTERDORF, SEASON_COMPARED).statusCode(200)
                .body("complete", equalTo(false))
                .body("loadedAt", nullValue())
                // A team of the own table is known from the league data last loaded
                .body("team.name", equalTo("UHC Musterdorf"))
                .body("team.league", equalTo("Herren Kleinfeld 3. Liga"))
                .body("team.standing.rank", equalTo(1))
                .body("team.results", hasSize(0))
                .body("team.scorers", hasSize(0))
                .body("team.history", hasSize(0))
                // The own matches are known from the league data; only the report of the match against the
                // analysed team is missing
                .body("own.results", hasSize(6))
                .body("own.reports.withReport", equalTo(5))
                .body("headToHead.matches.suMatchId", contains(5000015));
    }

    @Test
    void suh17WhatWasLoadedIsKeptAndUsedWhenSwissUnihockeyIsDown() {
        analysis("anna", TEAM_1, MUSTERDORF, SEASON_COMPARED).statusCode(200).body("complete", equalTo(true));
        outage(MUSTERDORF);

        // Still fresh: swiss unihockey is not asked again
        analysis("anna", TEAM_1, MUSTERDORF, SEASON_COMPARED).statusCode(200)
                .body("complete", equalTo(true))
                .body("team.results", hasSize(6))
                .body("team.scorers[0].name", equalTo("R. Zeller"))
                .body("headToHead.matches", hasSize(4));

        // No match since: days later still nothing is asked for (SUH-19)
        clock("2026-11-20T10:00:00+01:00");
        analysis("anna", TEAM_1, MUSTERDORF, SEASON_COMPARED).statusCode(200).body("complete", equalTo(true));

        // After its next match the list is asked for again: not reachable, so the kept one is shown
        clock("2026-11-22T10:30:00+01:00");
        analysis("anna", TEAM_1, MUSTERDORF, SEASON_COMPARED).statusCode(200)
                .body("complete", equalTo(false))
                .body("loadedAt", notNullValue())
                .body("team.results", hasSize(6))
                .body("team.scorers[0].goals", equalTo(16));
    }
}
