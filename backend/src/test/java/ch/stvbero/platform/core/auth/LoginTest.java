package ch.stvbero.platform.core.auth;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Login with a code by e-mail (LGN, E-254), with the e-mails recorded instead of sent (LGN-11). */
@QuarkusTest
class LoginTest {

    static final String ANNA = "20000000-0000-4000-8000-000000000005";
    static final String LEA = "20000000-0000-4000-8000-000000000006";
    static final String SARA = "20000000-0000-4000-8000-000000000008";
    static final String ZOE = "20000000-0000-4000-8000-000000000014";
    static final String TEAM_1 = "10000000-0000-4000-8000-000000000001";

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    static void requestCode(String email) {
        given().contentType(ContentType.JSON).body("{\"email\":\"" + email + "\"}")
                .post("/api/login/code").then().statusCode(204);
    }

    static List<String> codes(String email) {
        return given().queryParam("email", email).get("/api/test/login-mails").then().statusCode(200)
                .extract().jsonPath().getList("code", String.class);
    }

    static Response login(String email, String code) {
        return given().contentType(ContentType.JSON)
                .body("{\"email\":\"" + email + "\",\"code\":\"" + code + "\"}").post("/api/login");
    }

    @Test
    void lgn02CodeByEmailSignsIn() {
        requestCode(" Anna@Example.CH ");
        List<String> mails = codes("anna@example.ch");
        assertEquals(1, mails.size());
        String code = mails.getFirst();
        assertTrue(code.matches("\\d{6}"), code);
        given().queryParam("email", "anna@example.ch").get("/api/test/login-mails").then()
                .body("[0].subject", equalTo(code + " ist dein Code für STV Bero"))
                .body("[0].link", containsString("/anmelden?email=anna%40example.ch&code=" + code));

        String session = login("anna@example.ch", code).then().statusCode(200)
                .body("signedIn", equalTo(true))
                .body("choices", nullValue())
                .extract().cookie("stv_session");
        given().cookie("stv_session", session).get("/api/me").then().statusCode(200).body("id", equalTo(ANNA));

        // LGN-03: a code works once
        login("anna@example.ch", code).then().statusCode(422).body("rule", equalTo("LGN-03"));
    }

    @Test
    void lgn04UnknownAddressGetsTheSameAnswerButNoEmail() {
        requestCode("niemand@example.ch");
        assertEquals(0, codes("niemand@example.ch").size());
        login("niemand@example.ch", "000000").then().statusCode(422).body("rule", equalTo("LGN-03"));
    }

    @Test
    void lgn01InvalidAddressGives400() {
        given().contentType(ContentType.JSON).body("{\"email\":\"keine-adresse\"}")
                .post("/api/login/code").then().statusCode(400).body("fields[0].field", equalTo("email"));
        given().contentType(ContentType.JSON).body("{\"email\":\"\"}")
                .post("/api/login/code").then().statusCode(400);
    }

    @Test
    void lgn03WrongCodeCountsAndUsesTheCodeUpAfterFive() {
        requestCode("anna@example.ch");
        String code = codes("anna@example.ch").getFirst();
        String wrong = code.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) {
            login("anna@example.ch", wrong).then().statusCode(422)
                    .body("detail", equalTo("Der Code stimmt nicht oder ist abgelaufen. Fordere einen neuen an."));
        }
        login("anna@example.ch", code).then().statusCode(422);
    }

    @Test
    void lgn03CodeWithSpacesAndOfAnotherAddress() {
        requestCode("anna@example.ch");
        requestCode("mia@example.ch");
        String annas = codes("anna@example.ch").getFirst();
        String mias = codes("mia@example.ch").getFirst();
        if (!annas.equals(mias)) {
            login("anna@example.ch", mias).then().statusCode(422);
        }
        login("anna@example.ch", annas.substring(0, 3) + " " + annas.substring(3)).then().statusCode(200)
                .body("signedIn", equalTo(true));
    }

    @Test
    void lgn02CodeExpiresAfterTenMinutes() {
        requestCode("anna@example.ch");
        String code = codes("anna@example.ch").getFirst();
        clock("2026-11-16T06:10:00+01:00");
        login("anna@example.ch", code).then().statusCode(422);
    }

    @Test
    void lgn02NewCodeReplacesTheEarlierOne() {
        requestCode("anna@example.ch");
        String first = codes("anna@example.ch").getFirst();
        requestCode("anna@example.ch");
        String second = codes("anna@example.ch").getFirst();
        if (!first.equals(second)) {
            login("anna@example.ch", first).then().statusCode(422);
        }
        login("anna@example.ch", second).then().statusCode(200);
    }

    @Test
    void lgn04AtMostFiveCodesPerAddressAndHour() {
        for (int i = 0; i < 5; i++) {
            requestCode("anna@example.ch");
        }
        given().contentType(ContentType.JSON).body("{\"email\":\"anna@example.ch\"}")
                .post("/api/login/code").then().statusCode(429).body("rule", equalTo("LGN-04"));
        // The same for an address nobody has
        for (int i = 0; i < 5; i++) {
            requestCode("niemand@example.ch");
        }
        given().contentType(ContentType.JSON).body("{\"email\":\"niemand@example.ch\"}")
                .post("/api/login/code").then().statusCode(429);
        clock("2026-11-16T07:01:00+01:00");
        requestCode("anna@example.ch");
    }

    @Test
    void lgn04AtMostTwentyRequestsPerNetworkAddress() {
        for (int i = 0; i < 20; i++) {
            given().header("Fly-Client-IP", "203.0.113.7").contentType(ContentType.JSON)
                    .body("{\"email\":\"person" + i + "@example.ch\"}").post("/api/login/code").then().statusCode(204);
        }
        given().header("Fly-Client-IP", "203.0.113.7").contentType(ContentType.JSON)
                .body("{\"email\":\"anna@example.ch\"}").post("/api/login/code").then().statusCode(429);
        given().header("Fly-Client-IP", "203.0.113.8").contentType(ContentType.JSON)
                .body("{\"email\":\"anna@example.ch\"}").post("/api/login/code").then().statusCode(204);
    }

    @Test
    void lgn07SeveralPeopleShareTheAddress() {
        String alex = AuthTest.login("alex");
        String nora = given().cookie("stv_session", alex).contentType(ContentType.JSON)
                .body("{\"firstName\":\"Nora\",\"lastName\":\"Graf\",\"email\":\"LEA@example.ch\"}")
                .queryParam("allowDuplicate", true).post("/api/persons").then().statusCode(201).extract().path("id");

        requestCode("lea@example.ch");
        String code = codes("lea@example.ch").getFirst();
        login("lea@example.ch", code).then().statusCode(200)
                .body("signedIn", equalTo(false))
                .body("choices.firstName", contains("Lea", "Nora"));

        String session = given().contentType(ContentType.JSON)
                .body("{\"email\":\"lea@example.ch\",\"code\":\"" + code + "\",\"personId\":\"" + nora + "\"}")
                .post("/api/login").then().statusCode(200).body("signedIn", equalTo(true))
                .extract().cookie("stv_session");
        given().cookie("stv_session", session).get("/api/session").then().body("signedIn", equalTo(true));
        // LGN-06: Nora got an account at her first login; the code is used
        login("lea@example.ch", code).then().statusCode(422);
    }

    @Test
    void lgn07PersonOfAnotherAddressIsRefused() {
        requestCode("anna@example.ch");
        String code = codes("anna@example.ch").getFirst();
        given().contentType(ContentType.JSON)
                .body("{\"email\":\"anna@example.ch\",\"code\":\"" + code + "\",\"personId\":\"" + LEA + "\"}")
                .post("/api/login").then().statusCode(422);
    }

    @Test
    void lgn06PersonWithoutAccountGetsOneAtTheFirstLogin() {
        String alex = AuthTest.login("alex");
        given().cookie("stv_session", alex).contentType(ContentType.JSON)
                .body("{\"firstName\":\"Neu\",\"lastName\":\"Mitglied\",\"email\":\"neu@example.ch\"}")
                .post("/api/persons").then().statusCode(201);
        requestCode("neu@example.ch");
        String session = login("neu@example.ch", codes("neu@example.ch").getFirst()).then().statusCode(200)
                .extract().cookie("stv_session");
        // No current-season team: /api/me answers with the person all the same
        given().cookie("stv_session", session).get("/api/me").then().statusCode(200).body("firstName", equalTo("Neu"));
    }

    @Test
    void lgn10CoachesSeeWhoHasNeverSignedIn() {
        String petra = AuthTest.login("petra");
        given().cookie("stv_session", petra).get("/api/teams/" + TEAM_1).then().statusCode(200)
                .body("neverSignedIn", contains(SARA))
                .body("withoutEmail", hasSize(0));
        // Players do not see it
        given().cookie("stv_session", AuthTest.login("anna")).get("/api/teams/" + TEAM_1).then().statusCode(200)
                .body("neverSignedIn", nullValue())
                .body("withoutEmail", nullValue());

        // After her first login Sara is no longer in the list
        requestCode("sara@example.ch");
        login("sara@example.ch", codes("sara@example.ch").getFirst()).then().statusCode(200);
        given().cookie("stv_session", petra).get("/api/teams/" + TEAM_1).then()
                .body("neverSignedIn", hasSize(0));
    }

    @Test
    void lgn10MemberWithoutEmailIsNamed() {
        String alex = AuthTest.login("alex");
        given().cookie("stv_session", alex).contentType(ContentType.JSON)
                .body("{\"firstName\":\"Sara\",\"lastName\":\"Brun\",\"email\":\"\"}")
                .put("/api/persons/" + SARA).then().statusCode(200);
        given().cookie("stv_session", alex).get("/api/teams/" + TEAM_1).then()
                .body("neverSignedIn", contains(SARA))
                .body("withoutEmail", contains(SARA));
    }

    @Test
    void lgn08OnlyTheHashOfTheTokenIsStored() {
        String session = AuthTest.login("anna");
        // The stored value is the SHA-256 of the token; used as a cookie it signs nobody in
        given().cookie("stv_session", LoginRules.sha256(session)).get("/api/me").then().statusCode(401);
        given().cookie("stv_session", session).get("/api/me").then().statusCode(200);
    }

    @Test
    void lgn09SessionExpiresAfter90DaysWithoutUse() {
        String session = AuthTest.login("anna");
        clock("2027-02-13T06:00:00+01:00");
        given().cookie("stv_session", session).get("/api/session").then().body("signedIn", equalTo(true));
        clock("2027-05-13T06:00:00+02:00");
        given().cookie("stv_session", session).get("/api/session").then().body("signedIn", equalTo(true));
        // 90 days and one hour after the last use
        clock("2027-08-11T07:01:00+02:00");
        given().cookie("stv_session", session).get("/api/me").then().statusCode(401);
    }

    @Test
    void lgn09SessionEndsAfterOneYearInAnyCase() {
        String session = AuthTest.login("anna");
        String[] steps = {"2027-01-16T06:00:00+01:00", "2027-03-16T06:00:00+01:00", "2027-05-16T06:00:00+02:00",
                "2027-07-16T06:00:00+02:00", "2027-09-16T06:00:00+02:00", "2027-11-15T06:00:00+01:00"};
        for (String step : steps) {
            clock(step);
            given().cookie("stv_session", session).get("/api/me").then().statusCode(not(equalTo(401)));
        }
        clock("2027-11-16T06:01:00+01:00");
        given().cookie("stv_session", session).get("/api/me").then().statusCode(401);
    }

    @Test
    void lgn09CookieLastsAYear() {
        requestCode("anna@example.ch");
        String header = login("anna@example.ch", codes("anna@example.ch").getFirst()).then().statusCode(200)
                .extract().header("Set-Cookie");
        assertTrue(header.contains("Max-Age=31536000"), header);
        assertTrue(header.contains("HttpOnly"), header);
        assertNotEquals(-1, header.indexOf("SameSite=Lax"), header);
    }

    private static void clock(String now) {
        given().contentType(ContentType.JSON).body("{\"now\":\"" + now + "\"}").put("/api/test/clock").then()
                .statusCode(204);
    }
}
