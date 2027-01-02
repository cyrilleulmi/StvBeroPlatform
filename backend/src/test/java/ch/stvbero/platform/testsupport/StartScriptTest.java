package ch.stvbero.platform.testsupport;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.DisabledOnOs;
import org.junit.jupiter.api.condition.OS;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * E-270: {@code docker/start.sh} refuses to start where the data would be lost or the image does not fit. A stand-in
 * for {@code java} says what the app would have been started with.
 */
@DisabledOnOs(OS.WINDOWS)
class StartScriptTest {

    private static final String DATABASE = "jdbc:postgresql://db:5432/stv";

    @TempDir
    Path app;

    private record Result(int exit, String output) {
    }

    @BeforeEach
    void standInForJava() throws IOException {
        Path java = Files.writeString(app.resolve("java"), """
                #!/bin/sh
                echo "app profile=$QUARKUS_PROFILE reset=${STV_RESET_AT_START-unset}"
                """);
        assertTrue(java.toFile().setExecutable(true));
    }

    @Test
    void productionWithoutADatabaseIsRefused() throws Exception {
        for (Map<String, String> environment : List.of(Map.<String, String>of(), Map.of("STV_DB_URL", ""),
                Map.of("STV_RESET_AT_START", "true"))) {
            refused("prod", environment, "STV_DB_URL is missing");
        }
    }

    @Test
    void anotherProfileThanTheOneOfTheImageIsRefused() throws Exception {
        refused("preview", Map.of("STV_DB_URL", DATABASE, "QUARKUS_PROFILE", "prod"), "built with PROFILE=preview");
        refused("preview", Map.of("STV_DB_URL", DATABASE, "PROFILE", "prod"), "built with PROFILE=preview");
        refused("prod", Map.of("STV_DB_URL", DATABASE, "QUARKUS_PROFILE", "preview"), "built with PROFILE=prod");
    }

    @Test
    void keepingTheDataWithoutADatabaseIsRefused() throws Exception {
        refused("preview", Map.of("STV_RESET_AT_START", "false"), "asks to keep the data");
    }

    @Test
    void aDatabaseOfItsOwnKeepsItsDataUnlessTheResetIsAskedFor() throws Exception {
        started("prod", Map.of("STV_DB_URL", DATABASE), "app profile=prod reset=unset");
        started("preview", Map.of("STV_DB_URL", DATABASE), "app profile=preview reset=unset");
        started("preview", Map.of("STV_DB_URL", DATABASE, "STV_RESET_AT_START", ""), "app profile=preview reset=unset");
        // As the app stvbero-dev on Coolify runs (E-268)
        started("preview", Map.of("STV_DB_URL", DATABASE, "STV_RESET_AT_START", "false", "PROFILE", "preview"),
                "app profile=preview reset=false");
        started("preview", Map.of("STV_DB_URL", DATABASE, "STV_RESET_AT_START", "true"), "app profile=preview reset=true");
    }

    private void refused(String built, Map<String, String> environment, String reason) throws Exception {
        Result result = run(built, environment);
        assertEquals(1, result.exit(), result.output());
        assertTrue(result.output().contains("REFUSED") && result.output().contains(reason), result.output());
        assertFalse(result.output().contains("app profile="), result.output());
    }

    private void started(String built, Map<String, String> environment, String with) throws Exception {
        Result result = run(built, environment);
        assertEquals(0, result.exit(), result.output());
        assertTrue(result.output().contains(with), result.output());
    }

    private Result run(String built, Map<String, String> environment) throws Exception {
        Files.writeString(app.resolve("built-profile"), built + "\n");
        ProcessBuilder builder = new ProcessBuilder("sh", Path.of("../docker/start.sh").toAbsolutePath().toString())
                .directory(app.toFile()).redirectErrorStream(true);
        String path = builder.environment().get("PATH");
        builder.environment().clear();
        builder.environment().put("PATH", app + ":" + path);
        builder.environment().putAll(environment);
        Process process = builder.start();
        String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        return new Result(process.waitFor(), output);
    }
}
