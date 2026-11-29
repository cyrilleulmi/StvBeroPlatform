package ch.stvbero.platform.notification;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static ch.stvbero.platform.notification.NotificationChannelsTest.AUTH;
import static ch.stvbero.platform.notification.NotificationChannelsTest.LEA_ENDPOINT;
import static ch.stvbero.platform.notification.NotificationChannelsTest.P256DH;
import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.hasItem;

/**
 * Devices with push (F-19, BEN-16, BEN-17): logging out removes this device (E-137), only real push services are
 * accepted and a person has at most ten devices (E-138). Seed: Lea has push on one phone.
 */
@QuarkusTest
class PushDevicesTest {

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static void logout(String session, String body) {
        var request = given().contentType(ContentType.JSON).body(body);
        if (session != null) {
            request.cookie("stv_session", session);
        }
        request.post("/api/logout").then().statusCode(204);
    }

    private static List<String> endpoints(String session) {
        return given().cookie("stv_session", session).get("/api/me/notification-settings").then().statusCode(200)
                .extract().jsonPath().getList("devices.endpoint");
    }

    private static io.restassured.response.ValidatableResponse register(String session, String endpoint) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON)
                .body("{\"endpoint\":\"" + endpoint + "\",\"keys\":{\"p256dh\":\"" + P256DH + "\",\"auth\":\"" + AUTH + "\"}}")
                .post("/api/me/push-subscriptions").then();
    }

    // ------------------------------------------------------------------ E-137: logout

    @Test
    void logoutRemovesThePushSubscriptionOfThisDevice() {
        String lea = login("lea");
        logout(lea, "{\"pushEndpoint\":\"" + LEA_ENDPOINT + "\"}");
        given().cookie("stv_session", lea).get("/api/me").then().statusCode(401);
        assertThat(endpoints(login("lea")), empty());
    }

    @Test
    void logoutWithAnExpiredSessionStillRemovesTheDevice() {
        logout("gibt-es-nicht", "{\"pushEndpoint\":\"" + LEA_ENDPOINT + "\"}");
        assertThat(endpoints(login("lea")), empty());
        // Without any cookie as well
        register(login("lea"), LEA_ENDPOINT).statusCode(201);
        logout(null, "{\"pushEndpoint\":\"  " + LEA_ENDPOINT + "  \"}");
        assertThat(endpoints(login("lea")), empty());
    }

    @Test
    void logoutWithoutOrWithAnUnusableEndpointAlwaysSucceedsAndKeepsTheDevices() {
        String lea = login("lea");
        logout(lea, "{}");
        logout(null, "{\"pushEndpoint\":null}");
        logout(null, "{\"pushEndpoint\":\"\"}");
        logout(null, "{\"pushEndpoint\":\"https://push.example.test/gibt-es-nicht\"}");
        logout(null, "{\"pushEndpoint\":\"" + "x".repeat(5000) + "\"}");
        logout(null, "null");
        logout(null, "{\"pushEndpoint\":42}");
        logout(null, "kein JSON {");
        given().post("/api/logout").then().statusCode(204);
        given().contentType(ContentType.TEXT).body("{\"pushEndpoint\":\"x\"}").post("/api/logout").then().statusCode(204);
        assertThat(endpoints(login("lea")), contains(LEA_ENDPOINT));
    }

    // ------------------------------------------------------------------ E-138: push services and limit

    @Test
    void onlyTheConfiguredPushServicesAreAccepted() {
        String anna = login("anna");
        for (String endpoint : List.of("https://evil.example.com/x", "https://localhost:8081/api/test/reset",
                "https://169.254.169.254/latest/meta-data", "https://push.example.test.evil.example/x")) {
            register(anna, endpoint).statusCode(400).body("fields[0].field", equalTo("endpoint"));
        }
        assertThat(endpoints(anna), empty());
        register(anna, "https://push.example.test/anna-phone").statusCode(201);
        assertThat(endpoints(anna), contains("https://push.example.test/anna-phone"));
    }

    @Test
    void atMostTenDevicesTheOldestGoes() {
        String anna = login("anna");
        List<String> registered = new ArrayList<>();
        for (int i = 0; i < DeliveryRules.MAX_DEVICES + 2; i++) {
            String endpoint = "https://push.example.test/anna-" + i;
            register(anna, endpoint).statusCode(201).body("endpoint", equalTo(endpoint));
            registered.add(endpoint);
        }
        List<String> now = endpoints(anna);
        assertThat(now, hasSize(DeliveryRules.MAX_DEVICES));
        assertThat(now, not(hasItem(registered.get(0))));
        assertThat(now, not(hasItem(registered.get(1))));
        assertThat(now, hasItem(registered.get(registered.size() - 1)));
        // Registering a device again that is already there keeps it, even if it is the oldest
        register(anna, registered.get(2)).statusCode(201);
        assertThat(endpoints(anna), hasItem(registered.get(2)));
        assertThat(endpoints(anna), hasSize(DeliveryRules.MAX_DEVICES));
        // Others are not affected
        assertThat(endpoints(login("lea")), contains(LEA_ENDPOINT));
    }
}
