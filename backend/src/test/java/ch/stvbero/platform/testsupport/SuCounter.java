package ch.stvbero.platform.testsupport;

import com.sun.net.httpserver.HttpServer;
import io.quarkus.test.junit.QuarkusTestProfile;
import org.eclipse.microprofile.config.ConfigProvider;
import org.hamcrest.Matcher;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.fail;

/**
 * A server of the tests in the place of swiss unihockey and of the routing services: it answers everything with 503
 * and counts the requests to swiss unihockey. {@code /count} says how many there were.
 */
final class SuCounter {

    private SuCounter() {
    }

    /** As in dev and in the hosted test environments: nobody set STV_SU_LIVE. */
    public static class DefaultSetting implements QuarkusTestProfile {
        @Override
        public Map<String, String> getConfigOverrides() {
            return overrides("");
        }
    }

    public static class Live implements QuarkusTestProfile {
        @Override
        public Map<String, String> getConfigOverrides() {
            return overrides("true");
        }
    }

    private static Map<String, String> overrides(String live) {
        String base = "http://localhost:" + start();
        return Map.of("stv.swiss-unihockey.live", live, "stv.swiss-unihockey.url", base + "/su",
                "stv.swiss-unihockey.cache-dir", "", "test.su-counter", base + "/count",
                "stv.routing.osm.geocoder-url", base + "/routing", "stv.routing.osm.router-url", base + "/routing");
    }

    private static int start() {
        try {
            AtomicInteger count = new AtomicInteger();
            HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
            server.createContext("/", exchange -> {
                exchange.sendResponseHeaders(503, -1);
                exchange.close();
            });
            server.createContext("/su", exchange -> {
                count.incrementAndGet();
                exchange.sendResponseHeaders(503, -1);
                exchange.close();
            });
            server.createContext("/count", exchange -> {
                byte[] body = ("{\"count\":" + count.get() + "}").getBytes();
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            });
            server.start();
            return server.getAddress().getPort();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    static void requests(Matcher<Integer> expected) {
        given().get(ConfigProvider.getConfig().getValue("test.su-counter", String.class)).then().statusCode(200)
                .body("count", expected);
    }

    static void waitUntilLoaded() throws InterruptedException {
        for (int i = 0; i < 300; i++) {
            if (!given().get("/api/test/dataset").then().statusCode(200).extract().<Boolean>path("loading")) {
                return;
            }
            Thread.sleep(200);
        }
        fail("the club data did not load within a minute");
    }
}
