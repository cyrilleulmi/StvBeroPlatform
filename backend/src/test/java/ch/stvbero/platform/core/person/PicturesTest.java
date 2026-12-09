package ch.stvbero.platform.core.person;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;

/** The picture of a person through the API (ERR-81), in the test data set. */
@QuarkusTest
class PicturesTest {

    static final String ANNA = "20000000-0000-4000-8000-000000000005";
    static final String JPEG = "image/jpeg";

    @BeforeEach
    void reset() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    private static ValidatableResponse get(String key, String path) {
        return given().cookie("stv_session", login(key)).get(path).then();
    }

    private static ValidatableResponse choose(String key, String picture) {
        return given().cookie("stv_session", login(key)).contentType(ContentType.JSON)
                .body("{\"picture\":\"" + picture + "\"}").put("/api/pictures/me").then();
    }

    private static ValidatableResponse upload(String key, String type, byte[] bytes) {
        return given().cookie("stv_session", login(key)).contentType(type).body(bytes).put("/api/pictures/me/photo")
                .then();
    }

    @Test
    void err81EverybodyPicksHerPicture() {
        given().get("/api/pictures").then().statusCode(401);
        given().get("/api/pictures/me").then().statusCode(401);
        // Her mascot, unless she picks something else
        get("anna", "/api/pictures/me").statusCode(200).body("picture", equalTo("MASCOT"))
                .body("photoVersion", nullValue());
        get("lea", "/api/pictures").statusCode(200).body("", empty());

        choose("anna", "INITIALS").statusCode(200).body("picture", equalTo("INITIALS"));
        get("lea", "/api/pictures").statusCode(200).body("personId", equalTo(java.util.List.of(ANNA)))
                .body("[0].picture", equalTo("INITIALS")).body("[0].photoVersion", nullValue());
        // A photo can only be picked once there is one
        choose("anna", "PHOTO").statusCode(409).body("rule", equalTo("ERR-81"));
        choose("anna", "SELFIE").statusCode(400);
        choose("anna", "MASCOT").statusCode(200);
        get("lea", "/api/pictures").statusCode(200).body("", empty());
    }

    @Test
    void err81APhotoIsStoredSmallAndShowsForEverybodyWhoIsLoggedIn() throws IOException {
        get("lea", "/api/pictures/" + ANNA + "/photo").statusCode(404);
        upload("anna", JPEG, "no image".getBytes()).statusCode(400);
        upload("anna", "image/png", PictureRulesTest.stripes(300, 300, "png")).statusCode(415);
        get("anna", "/api/pictures/me").statusCode(200).body("picture", equalTo("MASCOT"));

        // Uploading picks it
        upload("anna", JPEG, PictureRulesTest.stripes(900, 300, "jpg")).statusCode(200)
                .body("picture", equalTo("PHOTO")).body("photoVersion", notNullValue());
        get("lea", "/api/pictures").statusCode(200).body("[0].personId", equalTo(ANNA))
                .body("[0].picture", equalTo("PHOTO")).body("[0].photoVersion", notNullValue());
        given().get("/api/pictures/" + ANNA + "/photo").then().statusCode(401);
        byte[] stored = get("lea", "/api/pictures/" + ANNA + "/photo").statusCode(200).contentType(JPEG).extract()
                .asByteArray();
        BufferedImage image = ImageIO.read(new ByteArrayInputStream(stored));
        assertThat(image.getWidth(), equalTo(PictureRules.SIZE));
        assertThat(image.getHeight(), equalTo(PictureRules.SIZE));

        // While it is not her picture only she gets it
        choose("anna", "MASCOT").statusCode(200).body("picture", equalTo("MASCOT")).body("photoVersion", notNullValue());
        get("lea", "/api/pictures/" + ANNA + "/photo").statusCode(404);
        get("anna", "/api/pictures/" + ANNA + "/photo").statusCode(200);
        choose("anna", "PHOTO").statusCode(200);

        // Deleting it gives her the mascot back
        given().cookie("stv_session", login("anna")).delete("/api/pictures/me/photo").then().statusCode(200)
                .body("picture", equalTo("MASCOT")).body("photoVersion", nullValue());
        get("lea", "/api/pictures").statusCode(200).body("", empty());
        get("anna", "/api/pictures/" + ANNA + "/photo").statusCode(404);
    }
}
