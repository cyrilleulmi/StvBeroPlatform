package ch.stvbero.platform.architecture;

import org.junit.jupiter.api.Test;
import org.junit.platform.suite.api.ExcludePackages;
import org.junit.platform.suite.api.SelectPackages;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@code mvn test} hands each test JVM a group of test classes (E-257): Quarkus starts once per group, not once per
 * class. The groups take about the same time. This test sees to it that no test class is forgotten: every one
 * belongs to exactly one group and has a name the groups find.
 */
class TestGroupsTest {

    private static final List<Class<?>> GROUPS = List.of(EventsTestGroup.class, AchievementTestGroup.class,
            DriverTestGroup.class, CoreTestGroup.class);

    @Test
    void everyTestClassRunsInExactlyOneGroup() throws IOException {
        Path root = Path.of("src/test/java");
        List<String> problems = new ArrayList<>();
        int found = 0;
        try (Stream<Path> files = Files.walk(root)) {
            for (Path file : (Iterable<Path>) files.filter(f -> f.toString().endsWith(".java"))::iterator) {
                if (!Files.readString(file).matches("(?s).*\\R\\s*@(Test|ParameterizedTest|RepeatedTest|TestFactory)\\b.*")) {
                    continue;
                }
                found++;
                String name = root.relativize(file).toString().replace('\\', '.').replace('/', '.').replace(".java", "");
                if (!name.endsWith("Test")) {
                    problems.add(name + " does not end with «Test»: no group finds it");
                }
                List<String> groups = GROUPS.stream().filter(group -> has(group, name)).map(Class::getSimpleName).toList();
                if (groups.size() != 1) {
                    problems.add(name + " belongs to the groups " + groups + ", it has to be exactly one");
                }
            }
        }
        assertEquals(List.of(), problems);
        assertTrue(found > 100, "the test sees the test classes");
    }

    private static boolean has(Class<?> group, String testClass) {
        ExcludePackages without = group.getAnnotation(ExcludePackages.class);
        return in(testClass, group.getAnnotation(SelectPackages.class).value())
                && (without == null || !in(testClass, without.value()));
    }

    private static boolean in(String testClass, String[] packages) {
        return Stream.of(packages).anyMatch(name -> testClass.startsWith(name + "."));
    }
}
