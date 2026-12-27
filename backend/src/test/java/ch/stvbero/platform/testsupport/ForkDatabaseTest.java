package ch.stvbero.platform.testsupport;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

class ForkDatabaseTest {

    @Test
    void theDatabaseOfAForkIsNamedAfterTheConfiguredOne() {
        assertEquals(new ForkDatabase.Target("jdbc:postgresql://localhost:5432/stv_test_fork2", "stv_test_fork2",
                "jdbc:postgresql://localhost:5432/postgres"),
                ForkDatabase.Target.of("jdbc:postgresql://localhost:5432/stv_test", "fork2"));
        assertEquals(new ForkDatabase.Target("jdbc:postgresql://db/stv_fork1?ssl=true&x=a/b", "stv_fork1",
                "jdbc:postgresql://db/postgres?ssl=true&x=a/b"),
                ForkDatabase.Target.of("jdbc:postgresql://db/stv?ssl=true&x=a/b", "fork1"));
    }

    @Test
    void otherMigrationsGiveAnotherChecksum(@TempDir Path folder) throws IOException {
        Files.writeString(folder.resolve("V1__a.sql"), "create table a (id int)");
        String before = ForkDatabase.migrations(folder);
        assertEquals(before, ForkDatabase.migrations(folder));
        Files.writeString(folder.resolve("V1__a.sql"), "create table a (id bigint)");
        assertNotEquals(before, ForkDatabase.migrations(folder));
    }
}
