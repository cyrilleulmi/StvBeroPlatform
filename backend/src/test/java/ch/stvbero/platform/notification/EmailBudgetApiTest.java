package ch.stvbero.platform.notification;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * BEN-24 (E-257): the daily limit of the e-mail provider. Every e-mail handed over counts (login codes and
 * notifications); while fewer than 30 are left for the day, reminders go out without e-mail.
 */
@QuarkusTest
class EmailBudgetApiTest {

    static final String T01 = "40000000-0000-4000-8000-000000000001";

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static void limit(Integer dailyLimit) {
        given().contentType(ContentType.JSON).body("{\"dailyLimit\":" + dailyLimit + "}")
                .put("/api/test/email-budget").then().statusCode(204);
    }

    private static int sentToday() {
        return given().get("/api/test/email-budget").then().statusCode(200).extract().path("sentToday");
    }

    private static void clock(String now) {
        given().contentType(ContentType.JSON).body("{\"now\":\"" + now + "\"}").put("/api/test/clock").then()
                .statusCode(204);
    }

    /** The reminders created by the job, each with its deliveries. */
    private static List<Map<String, Object>> reminders() {
        return given().get("/api/test/notifications").then().statusCode(200).extract().jsonPath()
                .getList("findAll { it.type == 'REMINDER' && !it.id.startsWith('90000000') }");
    }

    @SuppressWarnings("unchecked")
    private static List<Object> emails(List<Map<String, Object>> notifications) {
        return notifications.stream().flatMap(n -> ((List<Map<String, Object>>) n.get("deliveries")).stream())
                .filter(d -> "EMAIL".equals(d.get("channel"))).map(d -> (Object) d).toList();
    }

    @Test
    void ben24EveryEmailCounts() {
        assertEquals(0, sentToday());
        given().cookie("stv_session", login("petra")).contentType(ContentType.JSON)
                .body("{\"reason\":\"Halle gesperrt\"}").post("/api/events/" + T01 + "/cancel").then().statusCode(200);
        // Twelve members of Team 1 and Team 2 except Petra; Kim switched e-mails off
        assertEquals(11, sentToday());
        given().contentType(ContentType.JSON).body("{\"email\":\"anna@example.ch\"}").post("/api/login/code").then()
                .statusCode(204);
        assertEquals(12, sentToday());
        // An address nobody has gets no e-mail and does not count
        given().contentType(ContentType.JSON).body("{\"email\":\"niemand@example.ch\"}").post("/api/login/code").then()
                .statusCode(204);
        assertEquals(12, sentToday());
    }

    @Test
    void ben24RemindersGoByEmailWhile30AreLeft() {
        // 31 left: the first reminder leaves 30, so the second still goes
        limit(31);
        clock("2026-11-16T06:31:00+01:00");
        assertThat(emails(reminders()), hasSize(2));
    }

    @Test
    void ben24TheLastReminderBelowTheReserveGoesWithoutEmail() {
        // 30 left: the first reminder leaves 29, the second goes without e-mail
        limit(30);
        clock("2026-11-16T06:31:00+01:00");
        List<Map<String, Object>> reminders = reminders();
        assertThat(reminders, hasSize(2));
        assertThat(emails(reminders), hasSize(1));
        assertEquals(1, sentToday());
    }

    @Test
    void ben24Below30LeftRemindersGoWithoutEmail() {
        limit(29);
        given().get("/api/test/email-budget").then().body("remindersAllowed", org.hamcrest.Matchers.equalTo(false));
        clock("2026-11-16T06:31:00+01:00");
        List<Map<String, Object>> reminders = reminders();
        // Still in the app (BEN-14), only the e-mail is left out
        assertThat(reminders, hasSize(2));
        assertThat(emails(reminders), empty());
        assertEquals(0, sentToday());

        // Other notifications still go by e-mail
        given().cookie("stv_session", login("petra")).contentType(ContentType.JSON)
                .body("{\"reason\":\"Halle gesperrt\"}").post("/api/events/" + T01 + "/cancel").then().statusCode(200);
        assertEquals(11, sentToday());
    }
}
