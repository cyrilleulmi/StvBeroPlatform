package ch.stvbero.platform.driver;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * E-205: the route of a match day is worked out before anybody opens its driver list or timeline, so that the time
 * bar of an event list begins with the departure. In tests the background is off ({@code stv.routes.warm-up}); what
 * it does for one match day ({@link TimelineService#prepare}) and which match days it takes are checked here.
 */
@QuarkusTest
class RouteWarmUpTest {

    static final String TEAM_1 = "10000000-0000-4000-8000-000000000001";
    static final String DAY = "/api/events?from=2026-12-06&to=2026-12-06";

    @Inject
    TimelineService timeline;

    @Inject
    RouteWarmUp warmUp;

    @Inject
    jakarta.persistence.EntityManager em;

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static String create(String session, String meetingPoint) {
        return given().cookie("stv_session", session).contentType(ContentType.JSON)
                .body("{\"type\":\"MATCH_DAY\",\"title\":\"Spieltag\",\"start\":\"2026-12-06T10:00:00+01:00\","
                        + "\"end\":\"2026-12-06T12:00:00+01:00\",\"teamIds\":[\"" + TEAM_1 + "\"],"
                        + "\"location\":{\"name\":\"Sporthalle Seefeld\"}" + meetingPoint + "}")
                .post("/api/events").then().statusCode(201).extract().path("id");
    }

    /** A match day with meeting point and venue, a match at 10:00, no meeting time, no automatic departure. */
    private static String matchDay(String session) {
        String variant = ch.stvbero.platform.attendance.variant.VariantRules.standardId(UUID.fromString(TEAM_1),
                ch.stvbero.platform.attendance.variant.VariantKind.MATCH_DAY).toString();
        given().cookie("stv_session", session).contentType(ContentType.JSON)
                .body("{\"name\":\"Spieltag\",\"color\":\"VIOLET\",\"autoDeparture\":false}")
                .put("/api/teams/" + TEAM_1 + "/event-variants/" + variant).then().statusCode(200);
        String id = create(session, ",\"meetingPoint\":{\"location\":\"Parkplatz Sporthalle Nord\"}");
        given().cookie("stv_session", session).contentType(ContentType.JSON)
                .body("{\"opponent\":\"UHC Drei\",\"startTime\":\"2026-12-06T10:00:00+01:00\",\"home\":false}")
                .post("/api/events/" + id + "/matches").then().statusCode(201);
        return id;
    }

    @Test
    void e205PreparingAMatchDayGivesTheListItsDepartureAndReturn() {
        String petra = login("petra");
        String id = matchDay(petra);
        String inList = "find { it.id == '" + id + "' }.";
        // As after the import of swiss unihockey before E-205: a match day nobody has opened, without a route
        io.quarkus.narayana.jta.QuarkusTransaction.requiringNew().run(() -> em
                .createNativeQuery("delete from route where event_id = ?").setParameter(1, UUID.fromString(id))
                .executeUpdate());
        given().cookie("stv_session", petra).get(DAY).then().statusCode(200)
                .body(inList + "departure", nullValue())
                .body(inList + "approximateReturn", nullValue());

        assertTrue(timeline.prepare(UUID.fromString(id)));

        given().cookie("stv_session", petra).get(DAY).then().statusCode(200)
                .body(inList + "departure", notNullValue())
                .body(inList + "approximateReturn", notNullValue());
        // Nothing left to do: the event need not be read again
        assertFalse(timeline.prepare(UUID.fromString(id)));
    }

    @Test
    void e205AMatchDayWithoutAMeetingPointHasNothingToPrepare() {
        String petra = login("petra");
        String id = create(petra, "");
        assertFalse(timeline.prepare(UUID.fromString(id)));
        given().cookie("stv_session", petra).get(DAY).then().statusCode(200)
                .body("find { it.id == '" + id + "' }.approximateReturn", nullValue());
        // An event that does not exist never fails either
        assertFalse(timeline.prepare(UUID.randomUUID()));
    }

    @Test
    void e205AMatchDayIsHandedToTheBackgroundOnceInAWhile() {
        UUID one = UUID.randomUUID();
        UUID two = UUID.randomUUID();
        assertEquals(List.of(one, two), warmUp.due(List.of(one, two, one)));
        // Asked again by the next list: both are waiting or were tried a moment ago
        assertTrue(warmUp.due(List.of(one, two)).isEmpty());
        UUID three = UUID.randomUUID();
        assertEquals(List.of(three), warmUp.due(List.of(two, three)));
        // Ten minutes later they are tried again
        given().contentType(ContentType.JSON).body("{\"now\":\"2026-11-16T06:11:00+01:00\"}").put("/api/test/clock")
                .then().statusCode(204);
        assertEquals(List.of(one), warmUp.due(List.of(one)));
    }
}
