package ch.stvbero.platform.swissunihockey.analysis;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;

/**
 * E-201: the team analysis without the cup matches, the first and the second match of a day, the matches a period
 * was played in and the matches a scorer played. Against the simulator: «UHC Musterdorf» has a cup match on
 * 22.08.2026 (5000090, three periods) and two matches on 24.10.2026 (5000107 at 11:00, 5000111 at 17:00), see
 * docs/test-data.md.
 */
@QuarkusTest
class AnalysisCupTest {

    static final String TEAM_1 = "10000000-0000-4000-8000-000000000001";
    static final int MUSTERDORF = 900011;

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static ValidatableResponse analysis(String query) {
        return given().cookie("stv_session", login("anna"))
                .get("/api/teams/" + TEAM_1 + "/analysis/" + MUSTERDORF + (query.isEmpty() ? "" : "?" + query)).then();
    }

    @Test
    void e201WithoutTheCupMatchesTheNextOlderMatchTakesItsPlace() {
        // With the cup, as before: the cup match of August is one of the last ten
        analysis("").statusCode(200)
                .body("range.cup", equalTo(true))
                .body("team.results.suMatchId", hasItem(5000090))
                .body("team.total.matches", equalTo(10));

        // Without: ten matches again, the fourth of 2025/26 instead of the cup match
        analysis("cup=false").statusCode(200)
                .body("range.cup", equalTo(false))
                .body("complete", equalTo(true))
                .body("team.total.matches", equalTo(10))
                .body("team.results.suMatchId", not(hasItem(5000090)))
                .body("team.results.suMatchId", hasItem(4900003));
    }

    @Test
    void e201AThirdPeriodOnlyInTheCupMatch() {
        analysis("").statusCode(200)
                .body("team.periods.period", contains(1, 2, 3))
                .body("team.periods[0].matches", equalTo(10))
                .body("team.periods[1].matches", equalTo(10))
                .body("team.periods[2].matches", equalTo(1));

        analysis("cup=false").statusCode(200)
                .body("team.periods", hasSize(2))
                .body("team.periods[0].matches", equalTo(10));
    }

    @Test
    void e201TheFirstAndTheSecondMatchOfADayWithTwo() {
        // 24.10.2026: won 9:3 at 11:00 against «Unihockey Bergdorf», drew 3:3 at 17:00 against «STV Hügelwil»
        analysis("range=SEASON").statusCode(200)
                .body("team.firstOfDay.matches", equalTo(1))
                .body("team.firstOfDay.wins", equalTo(1))
                .body("team.firstOfDay.goalsFor", equalTo(9))
                .body("team.secondOfDay.matches", equalTo(1))
                .body("team.secondOfDay.draws", equalTo(1))
                .body("team.secondOfDay.losses", equalTo(0));
    }

    @Test
    void e201AScorerWithTheMatchesShePlayed() {
        // «Pascal Stalder» is missing in the line-up of the one match he has no point in
        analysis("range=SEASON").statusCode(200)
                .body("team.scorers.find { it.name == 'R. Zeller' }.played", equalTo(6))
                .body("team.scorers.find { it.name == 'P. Stalder' }.played", equalTo(5))
                .body("team.scorers.find { it.name == 'P. Stalder' }.matches", equalTo(5));
    }
}
