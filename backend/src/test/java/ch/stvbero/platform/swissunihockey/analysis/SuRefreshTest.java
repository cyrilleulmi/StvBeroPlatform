package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.CountingSource;
import ch.stvbero.platform.swissunihockey.SuSource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * SUH-19: the requests swiss unihockey really gets, in the background and when a page is opened. The group of Team 1
 * (docs/test-data.md): Team 1 plays on 22.11. at 09:30 against «UHC Musterdorf» (5000001) and at 11:45 against «Unihockey
 * Beispielstadt» (5000002), on 28.11. the others play without Team 1 (5000119 at 14:00, 5000120 at 17:00).
 */
@QuarkusTest
class SuRefreshTest {

    private static final String OWN = "matches 900001";
    private static final String TABLE = "table 900001";

    @Inject
    SuRefresh refresh;

    @Inject
    BackendClock clock;

    private final CountingSource source = new CountingSource();

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
        QuarkusMock.installMockForType(source, SuSource.class);
    }

    private List<String> runAt(int day, int hour, int minute) {
        clock.fixAt(LocalDateTime.of(2026, 11, day, hour, minute).atZone(BackendClock.ZONE).toInstant());
        refresh.run();
        return source.requests();
    }

    private static ValidatableResponse scorers() {
        return given().cookie("stv_session", login("anna")).get("/api/teams/" + AnalysisTest.TEAM_1 + "/league/scorers")
                .then().statusCode(200);
    }

    @Test
    void firstTheListsOfTheGroupThenOnlyTheDailyLook() {
        List<String> first = runAt(16, 6, 0);
        assertEquals(8, first.stream().filter(r -> r.startsWith("matches")).count(), first::toString);
        assertEquals(List.of("report 5000016", "report 5000118"),
                first.stream().filter(r -> r.startsWith("report")).toList(), "only the matches just played");
        assertEquals(List.of(), runAt(16, 6, 2));
        assertEquals(List.of(), runAt(16, 23, 0));
        // A weekday without a match: «are there matches?», once
        assertEquals(List.of(OWN), runAt(17, 4, 30));
        assertEquals(List.of(), runAt(17, 20, 0));
    }

    @Test
    void matchDay() {
        runAt(16, 6, 0);
        assertEquals(List.of(OWN), runAt(22, 4, 30));
        assertEquals(List.of(), runAt(22, 9, 58), "no match can be over yet");
        assertEquals(List.of(OWN), runAt(22, 10, 0));
        assertEquals(List.of(), runAt(22, 10, 8));
        assertEquals(List.of(OWN), runAt(22, 10, 10));

        source.result(5000001, "4:2");
        assertEquals(List.of(OWN, "report 5000001", TABLE), runAt(22, 10, 20), "result, report, then the table");
        // Nothing is missing until the second match is due
        assertEquals(List.of(), runAt(22, 12, 10));
        source.result(5000002, "3:3");
        assertEquals(List.of(OWN, "report 5000002", TABLE), runAt(22, 12, 20));

        // Once more three hours after each start, and the next morning
        assertEquals(List.of(OWN, "report 5000001", TABLE), runAt(22, 12, 30));
        assertEquals(List.of(), runAt(22, 14, 0));
        assertEquals(List.of(OWN, "report 5000002", TABLE), runAt(22, 15, 0));
        assertEquals(List.of(), runAt(22, 23, 0));
        assertEquals(List.of(OWN, "report 5000001", "report 5000002", TABLE), runAt(23, 4, 30));
        assertEquals(List.of(), runAt(23, 11, 0));
        // Neither Team 1 nor «Unihockey Beispielstadt» has a match ahead any more: once a week from now on
        assertEquals(List.of("matches 900012"), runAt(23, 20, 0));
        assertEquals(List.of(), runAt(24, 4, 30));
        assertFalse(runAt(29, 4, 30).contains(OWN));
        assertTrue(runAt(30, 4, 30).contains(OWN));
    }

    @Test
    void theScorersFollowTheBackgroundWithoutRequestsOfTheirOwn() {
        runAt(16, 6, 0);
        scorers().body("complete", equalTo(true)).body("reloadAfterSeconds", nullValue()).body("matches", equalTo(24));
        // The reports of the earlier rounds are loaded on first use, and the competitions only where there is a cup match
        List<String> opened = source.requests();
        assertEquals(22, opened.stream().filter(r -> r.startsWith("report")).count(), opened::toString);
        assertTrue(opened.stream().filter(r -> r.startsWith("competition")).count() <= 2, opened::toString);
        scorers();
        assertEquals(List.of(), source.requests());

        runAt(22, 4, 30);
        source.result(5000001, "4:2");
        runAt(22, 10, 20);
        // The table of 04:30 does not count the match yet when the page is opened first: still no competitions
        scorers().body("matches", equalTo(25)).body("loadedAt", equalTo("2026-11-22T10:20:00+01:00"))
                .body("reloadAfterSeconds", equalTo(6900)).body("scorers.name", hasItem("N. Neu"));
        assertEquals(List.of(), source.requests());
    }

    @Test
    void matchesOfTheOthersCountOnDaysTheOwnTeamDoesNotPlay() {
        runAt(16, 6, 0);
        source.result(5000001, "4:2");
        source.result(5000002, "3:3");
        runAt(23, 4, 30);
        runAt(28, 4, 30);
        // One list covers both teams of the match
        List<String> due = runAt(28, 14, 30);
        assertEquals(1, due.size(), due::toString);
        source.result(5000119, "2:5");
        due = runAt(28, 15, 0);
        assertEquals(3, due.size(), due::toString);
        assertTrue(due.containsAll(List.of("report 5000119", TABLE)), due::toString);
        // The page says when to look again: half an hour after the match at 17:00
        scorers().body("reloadAfterSeconds", equalTo(9000));
    }

    @Test
    void postponedMatchAndMatchWithoutAResult() {
        runAt(16, 6, 0);
        runAt(22, 4, 30);
        source.postpone(5000002, LocalDateTime.of(2026, 12, 20, 11, 30).atZone(BackendClock.ZONE).toInstant());
        assertEquals(List.of(OWN), runAt(22, 10, 0));
        // The first match never gets a result: every ten minutes until 15:30, then once a day
        assertEquals(List.of(OWN), runAt(22, 15, 20));
        assertEquals(List.of(), runAt(22, 15, 40));
        assertEquals(List.of(), runAt(22, 23, 0));
        assertEquals(List.of(OWN), runAt(23, 4, 30));
        assertEquals(List.of(), runAt(23, 12, 0));
    }

    @Test
    void outageIsTriedAgainAndNotOnEveryPageView() {
        runAt(16, 6, 0);
        source.down = true;
        assertEquals(List.of(OWN), runAt(17, 4, 30));
        assertEquals(List.of(), runAt(17, 4, 32));
        assertEquals(List.of(OWN), runAt(17, 7, 30), "after three hours");
        // The page asks for the reports of the earlier rounds: a few, then it gives up
        scorers().body("complete", equalTo(false)).body("loading", equalTo(false));
        int asked = source.requests().size();
        assertTrue(asked < 8, asked + " requests");
        scorers().body("complete", equalTo(false));
        assertEquals(List.of(), source.requests());

        source.down = false;
        assertEquals(List.of(OWN), runAt(17, 10, 30));
        scorers().body("complete", equalTo(true)).body("withReport", equalTo(23));
    }

    @RepeatedTest(5)
    void pagesOpenedAtTheSameTimeShareTheRequests() throws Exception {
        String session = login("anna");
        source.gate = new CountDownLatch(1);
        List<CompletableFuture<Integer>> pages = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            pages.add(CompletableFuture.supplyAsync(() -> given().cookie("stv_session", session)
                    .get("/api/teams/" + AnalysisTest.TEAM_1 + "/league/scorers").statusCode()));
        }
        source.gate.countDown();
        for (CompletableFuture<Integer> page : pages) {
            assertEquals(200, page.get(30, TimeUnit.SECONDS));
        }
        List<String> requests = source.requests();
        assertEquals(requests.stream().distinct().toList(), requests, "nothing was asked for twice");
    }

    @Test
    void theAnalysisAsksForNothingTheGroupAlreadyHas() {
        runAt(16, 6, 0);
        String path = "/api/teams/" + AnalysisTest.TEAM_1 + "/analysis/" + AnalysisTest.MUSTERDORF;
        given().cookie("stv_session", login("anna")).get(path).then().statusCode(200).body("complete", equalTo(true));
        List<String> first = source.requests();
        assertTrue(first.stream().noneMatch(r -> r.startsWith("table") || r.equals("report 5000118")), first::toString);
        assertEquals(List.of("matches 900011"), first.stream().filter(r -> r.startsWith("matches")).toList(),
                "only the season before");
        clock.fixAt(LocalDateTime.of(2026, 11, 21, 20, 0).atZone(BackendClock.ZONE).toInstant());
        given().cookie("stv_session", login("anna")).get(path).then().statusCode(200).body("complete", equalTo(true));
        assertEquals(List.of(), source.requests(), "the same week, no match since");
    }
}
