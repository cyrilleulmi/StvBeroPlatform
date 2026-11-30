package ch.stvbero.platform.notification;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * BEN-23 (E-199): late cancellations of a practice reach the coaches by push only if they switched it on; the list
 * in the app and the e-mail have them as before. Seed: Petra coaches Team 1, Anna and Lea are «dabei» at event 01
 * (Tue 17.11.2026 18:30, response deadline Mon 16.11. 18:30), docs/test-data.md.
 */
@QuarkusTest
class PracticePushTest {

    static final String T01 = "40000000-0000-4000-8000-000000000001";
    static final String PETRA = "20000000-0000-4000-8000-000000000002";
    static final String P256DH = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
    static final String AUTH = "BTBZMqHH6r4Tts7J_aSIgg";

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
        // After the response deadline of event 01: a change away from «dabei» is a late cancellation
        given().contentType(ContentType.JSON).body("{\"now\":\"2026-11-17T10:00:00+01:00\"}").put("/api/test/clock")
                .then().statusCode(204);
    }

    private static void decline(String key) {
        given().cookie("stv_session", login(key)).contentType(ContentType.JSON).body("{\"status\":\"DECLINED\"}")
                .put("/api/events/" + T01 + "/responses/me").then().statusCode(200);
    }

    /** Petra's deliveries of the late cancellations created by the test, by channel. */
    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> petra(String channel) {
        JsonPath json = given().get("/api/test/notifications").then().statusCode(200).extract().jsonPath();
        List<Map<String, Object>> notifications = json.getList(
                "findAll { it.type == 'LATE_CANCELLATION' && !it.id.startsWith('90000000') && it.recipient.id == '"
                        + PETRA + "' }");
        return notifications.stream().flatMap(n -> ((List<Map<String, Object>>) n.get("deliveries")).stream())
                .filter(d -> channel.equals(d.get("channel"))).toList();
    }

    @Test
    void ben23NoPushForALateCancellationOfAPracticeByDefault() {
        String petra = login("petra");
        given().cookie("stv_session", petra).header("User-Agent", "Mozilla/5.0 (Windows NT 10.0) Firefox/132.0")
                .contentType(ContentType.JSON)
                .body("{\"endpoint\":\"https://push.example.test/petra-laptop\",\"keys\":{\"p256dh\":\"" + P256DH
                        + "\",\"auth\":\"" + AUTH + "\"}}")
                .post("/api/me/push-subscriptions").then().statusCode(201);
        given().cookie("stv_session", petra).get("/api/me/notification-settings").then().statusCode(200)
                .body("practicePush", equalTo(false));

        decline("anna");

        // In the app and by e-mail, but not by push
        assertThat(petra("EMAIL"), hasSize(1));
        assertThat(petra("PUSH"), empty());

        // Switched on: the next one comes by push too; e-mail stays as it was
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body("{\"practicePush\":true}")
                .put("/api/me/notification-settings").then().statusCode(200)
                .body("practicePush", equalTo(true)).body("email", equalTo(true));
        decline("lea");

        List<Map<String, Object>> pushes = petra("PUSH");
        assertThat(pushes, hasSize(1));
        assertEquals("https://push.example.test/petra-laptop", pushes.getFirst().get("address"));
        assertThat(petra("EMAIL"), hasSize(2));

        // E-mail off keeps the choice for push
        given().cookie("stv_session", petra).contentType(ContentType.JSON).body("{\"email\":false}")
                .put("/api/me/notification-settings").then().statusCode(200)
                .body("email", equalTo(false)).body("practicePush", equalTo(true));
    }
}
