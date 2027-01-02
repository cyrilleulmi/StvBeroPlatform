package ch.stvbero.platform.swissunihockey;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * SUH-17: what the team analysis reads from swiss unihockey. The match report, the line-up, the
 * «Direktbegegnungen» and the «Teamstatistik» as recorded from {@code wc.swissunihockey.ch} on 29.11.2026
 * (src/test/resources/swissunihockey/live-game-summary.json, live-game-lineup.json, live-games-direct.json,
 * live-team-statistics.json; the names of the players and the referee are made up), through a local HTTP server. And the free text of reports as
 * seen in other leagues.
 */
class SuReportTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 11, 29);

    private HttpServer server;
    private final List<URI> requests = new ArrayList<>();
    private volatile String summary = "live-game-summary.json";
    private volatile String detail = "live-game-detail.json";

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/games", exchange -> {
            String path = exchange.getRequestURI().getPath();
            if (path.endsWith("/summary")) {
                answer(exchange, 200, resource(summary));
            } else if (path.endsWith("/players")) {
                answer(exchange, 200, resource("live-game-lineup.json"));
            } else if (String.valueOf(exchange.getRequestURI().getQuery()).contains("mode=direct")) {
                answer(exchange, 200, resource("live-games-direct.json"));
            } else if (path.matches("/games/[0-9]+")) {
                answer(exchange, 200, resource(detail));
            } else {
                answer(exchange, 404, "{}".getBytes(StandardCharsets.UTF_8));
            }
        });
        server.createContext("/teams", exchange -> answer(exchange, 200, resource("live-team-statistics.json")));
        server.start();
    }

    private static byte[] resource(String file) throws IOException {
        try (InputStream in = SuReportTest.class.getResourceAsStream("/swissunihockey/" + file)) {
            return in.readAllBytes();
        }
    }

    private void answer(HttpExchange exchange, int status, byte[] content) throws IOException {
        synchronized (requests) {
            requests.add(exchange.getRequestURI());
        }
        exchange.getResponseHeaders().add("Content-Type", "application/json; charset=utf-8");
        exchange.sendResponseHeaders(status, content.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(content);
        }
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    private SuApi api() {
        return new SuApi(URI.create("http://127.0.0.1:" + server.getAddress().getPort()), Duration.ofSeconds(5));
    }

    // ------------------------------------------------------------------ Recorded responses

    @Test
    void e201TheCompetitionOfAMatchIsTheSubtitleOfItsDetail() {
        // Recorded on 30.11.2026 (live-game-detail.json, the referee made up): a cup match of the summer
        assertEquals("Mobiliar Ligacup Männer 1/64-Final 2026/27", api().competition(1096133));
        assertEquals("/games/1096133", requests.get(requests.size() - 1).getPath());
    }

    @Test
    void suh17RealMatchReportHasPeriodsGoalsWithAssistAndPenalties() {
        SuMatchReport report = api().report(1116957);

        assertEquals("/games/1116957/summary", requests.get(0).getPath());
        assertEquals(1116957, report.suMatchId());
        assertEquals("5:1", report.result());
        assertEquals(List.of("4:0", "1:1", "0:0"), report.periods());
        assertEquals(6, report.goals().size());
        assertEquals(new SuMatchReport.Goal(12, "A. Beispiel", "C. Muster", 1, 0, true), report.goals().get(0));
        assertEquals(new SuMatchReport.Goal(14, "N. Hofer", null, 2, 0, true), report.goals().get(1));
        assertEquals(new SuMatchReport.Goal(23, "G. Keller", null, 4, 1, false), report.goals().get(4));
        assertEquals(new SuMatchReport.Goal(39, "C. Muster", "E. Jung", 5, 1, true), report.goals().get(5));
        assertEquals(List.of(new SuMatchReport.Penalty("Eintracht Beromünster", 1, 2)), report.penalties());
    }

    @Test
    void suh18AForfeitHasNoReportAndThatIsAnAnswer() {
        // Answer seen live on 28.12.2026 for a match that counts 5:0 without having been played
        summary = "live-game-summary-forfeit.json";

        assertThrows(SuNotFound.class, () -> api().report(1116969));
        // Only the report says so: the same text in another answer is not «there is none»
        detail = "live-game-summary-forfeit.json";
        assertEquals(SuUnavailable.class, assertThrows(SuUnavailable.class, () -> api().competition(1116969)).getClass());
    }

    @Test
    void suh17RealLineUpHasJerseyNumbersAndFullNames() {
        // Index 0 is the home team, 1 the away team
        SuLineup lineup = api().lineup(1116957, true);
        api().lineup(1116957, false);

        assertEquals("/games/1116957/teams/0/players", requests.get(0).getPath());
        assertEquals("/games/1116957/teams/1/players", requests.get(1).getPath());
        assertEquals(1116957, lineup.suMatchId());
        assertEquals("I. M. Davos-Klosters", lineup.team());
        assertEquals(11, lineup.players().size());
        assertEquals(new SuLineup.Player(71, "Carla Muster", "Stürmerin"), lineup.players().get(0));
        assertEquals(new SuLineup.Player(65, "Anna Beispiel", null), lineup.players().get(1));
    }

    @Test
    void suh17MatchWithoutLineUpIsEmpty() throws IOException {
        SuLineup lineup = SuReport.lineup(1104904, new ObjectMapper().readTree("""
                {"data":{"title":"Aufstellung UHC KTV Muotathal","headers":[{"key":"number"},{"key":"position"},
                  {"key":"name"}],"regions":[{"rows":[]}]}}"""));

        assertEquals("UHC KTV Muotathal", lineup.team());
        assertTrue(lineup.players().isEmpty());
    }

    @Test
    void suh17RealDirectEncountersGoBackOverTheSeasons() {
        List<SuEncounter> encounters = api().encounters(1116957, TODAY);

        assertTrue(requests.get(0).getQuery().contains("mode=direct"));
        assertTrue(requests.get(0).getQuery().contains("game_id=1116957"));
        assertTrue(requests.get(0).getQuery().contains("amount=" + SuApi.ENCOUNTERS));
        assertEquals(List.of(1116957, 1082336, 1082331), encounters.stream().map(SuEncounter::suMatchId).toList());
        assertEquals("I. M. Davos-Klosters", encounters.get(0).homeTeam());
        assertEquals("Eintracht Beromünster", encounters.get(0).awayTeam());
        assertEquals("5:1", encounters.get(0).result());
        assertEquals("2026-02-01T09:50:00Z", encounters.get(1).startTime().toString());
        assertEquals("4:10", encounters.get(1).result());
    }

    @Test
    void suh17RealTeamStatisticsListTheSeasons() {
        List<SuSeasonRecord> history = api().history(429496);

        assertEquals("/teams/429496/statistics", requests.get(0).getPath());
        assertEquals(26, history.size());
        assertEquals(new SuSeasonRecord("2026/27", "Damen KF 1. Liga", "6.", null,
                "Mobiliar Ligacup Frauen 1/16-Final (ausgeschieden)"), history.get(0));
        assertEquals("Playoff-Viertelfinals (ausgeschieden)", history.get(5).playoff());
        assertEquals("Mobiliar Unihockey Cup Damen 1/16-Final (ausgeschieden), Ligacup Damen 1/32-Final (ausgeschieden)",
                history.get(5).cup());
    }

    @Test
    void suh09AnErrorInsteadOfTheReportIsUnavailable() {
        summary = "games-unerwartet.json";

        assertThrows(SuUnavailable.class, () -> api().report(1116988));
    }

    // ------------------------------------------------------------------ The free text of a report

    @Test
    void suh17ScorerWithoutANameCountsForNobody() {
        List<SuMatchReport.Goal> goals = SuReport.goals("1. ??? 0:1. 4. C. Gebhard (A. Geiser) 0:2. 13. M. Luc 1:2.");

        assertEquals(3, goals.size());
        assertNull(goals.get(0).scorer());
        assertNull(goals.get(0).assist());
        assertEquals(false, goals.get(0).homeScored());
        assertEquals("C. Gebhard", goals.get(1).scorer());
        assertEquals("A. Geiser", goals.get(1).assist());
        assertEquals(true, goals.get(2).homeScored());
    }

    @Test
    void suh17NamesWithSpacesAndHyphensAreKept() {
        List<SuMatchReport.Goal> goals = SuReport.goals(
                "38. N. Kilchsperger (M. Dal Din) 0:1. 52. B. Pfiffner-Scherrer 1:1.");

        assertEquals("M. Dal Din", goals.get(0).assist());
        assertEquals("B. Pfiffner-Scherrer", goals.get(1).scorer());
    }

    @Test
    void suh17GoalsEndWhereTheRunningScoreDoesNotContinue() {
        // 3:1 after 1:0 cannot be: nothing after it is certain
        List<SuMatchReport.Goal> goals = SuReport.goals("3. A. Eins 1:0. 9. B. Zwei 3:1. 12. C. Drei 4:1.");

        assertEquals(1, goals.size());
        assertEquals("A. Eins", goals.get(0).scorer());
    }

    @Test
    void suh17ResultAndPeriodsFromTheTitle() {
        // A team name with a number, a title without periods, an empty title
        assertEquals("5:6", SuReport.result("UHC JW Sursee 86 - Eintracht Beromünster 5:6 (3:5, 2:1, 0:0)"));
        assertEquals(List.of("3:5", "2:1", "0:0"),
                SuReport.periods("UHC JW Sursee 86 - Eintracht Beromünster 5:6 (3:5, 2:1, 0:0)"));
        assertEquals("3:2", SuReport.result("UHC KTV Muotathal - Eintracht Beromünster 3:2"));
        assertEquals(List.of(), SuReport.periods("UHC KTV Muotathal - Eintracht Beromünster 3:2"));
        assertNull(SuReport.result(""));
    }

    @Test
    void suh17PenaltiesPerTeamAlsoWithFullStopsInTheName() {
        List<SuMatchReport.Penalty> penalties = SuReport.penalties(
                "3mal 2 Minuten gegen I. M. Davos-Klosters. 2mal 2 Minuten, 1mal 10 Minuten gegen UHC Muster.");

        assertEquals(List.of(new SuMatchReport.Penalty("I. M. Davos-Klosters", 3, 2),
                new SuMatchReport.Penalty("UHC Muster", 2, 2), new SuMatchReport.Penalty("UHC Muster", 1, 10)), penalties);
        assertEquals(List.of(), SuReport.penalties(""));
    }

    @Test
    void suh17ReportWithoutGoalsIsEmpty() throws IOException {
        // As delivered for many matches of the lower leagues: title without periods, no text
        SuMatchReport report = SuReport.report(1104904, new ObjectMapper().readTree("""
                {"data":{"regions":[{"rows":[{"cells":[
                  {"text":["UHC KTV Muotathal - Eintracht Beromünster 3:2"]},
                  {"text":["Sporthalle Waltenschwil, Waltenschwil. SR Muster."]},
                  {"text":[]}]}]}]}}"""));

        assertEquals("3:2", report.result());
        assertTrue(report.goals().isEmpty());
        assertTrue(report.periods().isEmpty());
        assertTrue(report.penalties().isEmpty());
    }

    // ------------------------------------------------------------------ A running match (SUH-08)

    @Test
    void suh08ScoreOfARunningMatchIsNoResult() throws IOException {
        // «0:0*» as recorded for a match that had started
        List<SuMatch> matches = SuTable.matches(new ObjectMapper().readTree("""
                {"data":{"regions":[{"rows":[
                  {"link":{"ids":[1116988]},"cells":[{"text":["29.11.2026","16:20"]},
                    {"text":["MZH Hofacker","Rickenbach Sulz"]},{"text":["Legion Wasserschloss"]},
                    {"text":["I. M. Davos-Klosters"]},{"text":["0:0*"]}]},
                  {"link":{"ids":[1116985]},"cells":[{"text":["29.11.2026","13:35"]},
                    {"text":["MZH Hofacker","Rickenbach Sulz"]},{"text":["UHCevi Gossau"]},
                    {"text":["I. M. Davos-Klosters"]},{"text":["6:5"]}]}]}]}}"""), TODAY);

        assertNull(matches.get(0).result());
        assertEquals("6:5", matches.get(1).result());
    }
}
