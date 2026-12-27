package ch.stvbero.platform.testsupport;

import org.junit.platform.launcher.LauncherSession;
import org.junit.platform.launcher.LauncherSessionListener;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.stream.Stream;
import java.util.zip.CRC32;

/**
 * Gives every test JVM of {@code mvn test} a database of its own (E-257), because every test resets «its» database.
 * Surefire starts {@code test.forks} JVMs and numbers them; JVM 2 of {@code STV_DB_URL=…/stv_test} works on
 * {@code stv_test_fork2}. The database of the URL itself is not touched.
 * <p>
 * Runs before Quarkus starts (registered in {@code META-INF/services}). It creates the database when it is missing
 * or was built from other migrations (another branch), otherwise it is used again. Commits in it do not wait for the
 * disk: the data is thrown away anyway, and the setting is on this database only, never on the server.
 * <p>
 * Without the property {@code stv.test.fork} (IDE, {@code mvn quarkus:test}) nothing changes: the tests run on
 * {@code STV_DB_URL}.
 */
public class ForkDatabase implements LauncherSessionListener {

    private static final String DEFAULT_URL = "jdbc:postgresql://localhost:5432/stv";

    private static boolean done;

    /** Where a fork works: the address of its database, its name, and where to connect to create it. */
    record Target(String url, String name, String maintenanceUrl) {

        static Target of(String url, String fork) {
            int query = url.indexOf('?');
            String address = query < 0 ? url : url.substring(0, query);
            String parameters = query < 0 ? "" : url.substring(query);
            int slash = address.lastIndexOf('/') + 1;
            String name = address.substring(slash) + "_" + fork;
            return new Target(address.substring(0, slash) + name + parameters, name,
                    address.substring(0, slash) + "postgres" + parameters);
        }
    }

    /** Surefire opens a session per test class; the database is prepared once per JVM. */
    @Override
    public void launcherSessionOpened(LauncherSession session) {
        String fork = System.getProperty("stv.test.fork", "");
        if (done || !fork.matches("fork\\d+")) {
            return;
        }
        done = true;
        Target target = Target.of(setting("STV_DB_URL", DEFAULT_URL), fork);
        try {
            prepare(target);
        } catch (SQLException | IOException e) {
            throw new IllegalStateException("The test database " + target.name() + " could not be created through "
                    + target.maintenanceUrl() + ": is PostgreSQL running, and may the role create databases?", e);
        }
        // application.properties reads ${STV_DB_URL:…}; a system property wins over the environment
        System.setProperty("STV_DB_URL", target.url());
    }

    private static void prepare(Target target) throws SQLException, IOException {
        String migrations = "migrations " + migrations(Path.of("src/main/resources/db/migration"));
        String name = '"' + target.name() + '"';
        try (Connection connection = DriverManager.getConnection(target.maintenanceUrl(),
                setting("STV_DB_USER", "stv"), setting("STV_DB_PASSWORD", "stv"));
             Statement statement = connection.createStatement()) {
            try (ResultSet found = statement.executeQuery(
                    "select shobj_description(oid, 'pg_database') from pg_database where datname = '" + target.name() + "'")) {
                if (found.next() && migrations.equals(found.getString(1))) {
                    return;
                }
            }
            statement.execute("drop database if exists " + name + " with (force)");
            statement.execute("create database " + name);
            statement.execute("alter database " + name + " set synchronous_commit = off");
            statement.execute("comment on database " + name + " is '" + migrations + "'");
        }
    }

    /** Checksum over names and contents of the migrations. */
    static String migrations(Path folder) throws IOException {
        CRC32 checksum = new CRC32();
        List<Path> files;
        try (Stream<Path> list = Files.list(folder)) {
            files = list.sorted().toList();
        }
        for (Path file : files) {
            checksum.update(file.getFileName().toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
            checksum.update(Files.readAllBytes(file));
        }
        return Long.toHexString(checksum.getValue());
    }

    private static String setting(String name, String fallback) {
        String value = System.getProperty(name, System.getenv(name));
        return value == null || value.isBlank() ? fallback : value;
    }
}
