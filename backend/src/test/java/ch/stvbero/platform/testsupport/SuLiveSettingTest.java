package ch.stvbero.platform.testsupport;

import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.TestProfile;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThan;

/** STV_SU_LIVE=true: the club data set asks the real interface again (E-275); the test data set never does. */
@QuarkusTest
@TestProfile(SuCounter.Live.class)
class SuLiveSettingTest {

    @AfterEach
    void cleanUp() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    @Test
    void onlyTheClubDataSetAsksSwissUnihockey() throws InterruptedException {
        given().post("/api/test/reset").then().statusCode(204);
        given().get("/api/test/dataset").then().body("swissUnihockey", equalTo("SIMULATOR"));
        SuCounter.requests(equalTo(0));

        given().queryParam("dataset", "CLUB").post("/api/test/reset").then().statusCode(204);
        SuCounter.waitUntilLoaded();
        given().get("/api/test/dataset").then().body("swissUnihockey", equalTo("LIVE"));
        SuCounter.requests(greaterThan(0));
    }
}
