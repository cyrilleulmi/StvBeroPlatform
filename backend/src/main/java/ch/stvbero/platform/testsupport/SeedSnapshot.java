package ch.stvbero.platform.testsupport;

import io.quarkus.arc.properties.IfBuildProperty;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import org.hibernate.Session;

import java.sql.Statement;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * A copy of the freshly seeded test data set inside the database (schema {@value #SCHEMA}), so that the resets after
 * the first one do not insert it row by row again (E-257). A reset happens before almost every test.
 * <p>
 * {@link #restore()} empties and refills only the tables that were written since the last reset, and those that
 * refer to them. Everything else is untouched, so it is what the seed put there, down to the order of the rows. A
 * table counts as written when its number of rows or its newest row version ({@code xmin}) changed; PostgreSQL keeps
 * both itself, so it does not matter who wrote (a request, a test through the entity manager, the club data set).
 * <p>
 * The copy belongs to this start of the app: the first reset after a start always runs the seed, so a changed seed or
 * schema can never meet an old copy.
 */
@ApplicationScoped
@IfBuildProperty(name = "stv.test-support", stringValue = "true")
public class SeedSnapshot {

    static final String SCHEMA = "seed_snapshot";

    @Inject
    EntityManager em;

    /** The tables in an order in which they can be filled (a table after those it refers to); null: no copy yet. */
    private volatile List<String> tables;

    /** Table → the tables that refer to it. */
    private Map<String, Set<String>> referredBy;

    /** Table → state right after the last reset. */
    private Map<String, String> marks;

    /** Sets the identity columns back to where they were after the seed. */
    private List<String> sequences;

    /** Copies what the database holds now. A role that may not create a schema goes on without a copy. */
    @Transactional
    public void take() {
        tables = null;
        if (!(boolean) em.createNativeQuery("select has_database_privilege(current_database(), 'CREATE')")
                .getSingleResult()) {
            return;
        }
        List<String> names = strings("""
                select quote_ident(tablename) from pg_tables
                where schemaname = current_schema() and tablename <> 'flyway_schema_history' order by tablename""");
        referredBy = references();
        List<String> sorted = parentsFirst(names, referredBy);
        List<String> script = new ArrayList<>();
        script.add("drop schema if exists " + SCHEMA + " cascade");
        script.add("create schema " + SCHEMA);
        sorted.forEach(table -> script.add("create table " + copyOf(table) + " as table " + table));
        execute(script);
        sequences = strings("""
                select format('select setval(%L, %s, %L)', format('%I.%I', schemaname, sequencename),
                              coalesce(last_value, start_value), last_value is not null)
                from pg_sequences where schemaname = current_schema()""");
        marks = marks(sorted);
        tables = sorted;
    }

    /** Brings the database back to the copy; false if there is none, then the seed has to run. */
    @Transactional
    public boolean restore() {
        List<String> all = tables;
        if (all == null) {
            return false;
        }
        // Waits for requests that are still writing, as emptying every table did. Without it they could commit into
        // a table that looks untouched now.
        // A request that holds one table and waits for another would be a deadlock: whoever does not get all locks
        // soon gives them back and tries again (DataSets), well before PostgreSQL looks for deadlocks (1 s).
        execute(List.of("set local lock_timeout = '100ms'",
                "lock table " + String.join(", ", all) + " in access exclusive mode",
                "set local lock_timeout to default"));
        Map<String, String> now = marks(all);
        Set<String> written = withReferring(all.stream().filter(t -> !now.get(t).equals(marks.get(t))).toList());
        List<String> script = new ArrayList<>();
        if (!written.isEmpty()) {
            script.add("truncate table " + String.join(", ", written));
            all.stream().filter(written::contains).forEach(table -> script.add("insert into " + table
                    + " overriding system value select * from " + copyOf(table)));
        }
        script.addAll(sequences);
        execute(script);
        if (!written.isEmpty()) {
            marks = marks(all);
        }
        return true;
    }

    private static String copyOf(String table) {
        return SCHEMA + "." + table;
    }

    /** Number of rows and newest row version of each table. */
    private Map<String, String> marks(List<String> of) {
        return pairs(of.stream()
                .map(table -> "select '" + table + "', count(*) || ':' || coalesce(max(xmin::text::bigint), 0) from " + table)
                .collect(Collectors.joining(" union all ")))
                .stream().collect(Collectors.toMap(row -> (String) row[0], row -> (String) row[1]));
    }

    private Map<String, Set<String>> references() {
        Map<String, Set<String>> result = new HashMap<>();
        pairs("""
                select distinct quote_ident(target.relname), quote_ident(source.relname) from pg_constraint c
                join pg_class source on source.oid = c.conrelid join pg_class target on target.oid = c.confrelid
                where c.contype = 'f' and c.connamespace = current_schema()::regnamespace and source.oid <> target.oid""")
                .forEach(row -> result.computeIfAbsent((String) row[0], key -> new HashSet<>()).add((String) row[1]));
        return result;
    }

    private Set<String> withReferring(Collection<String> start) {
        Set<String> result = new LinkedHashSet<>();
        List<String> open = new ArrayList<>(start);
        while (!open.isEmpty()) {
            String table = open.removeLast();
            if (result.add(table)) {
                open.addAll(referredBy.getOrDefault(table, Set.of()));
            }
        }
        return result;
    }

    static List<String> parentsFirst(List<String> names, Map<String, Set<String>> referredBy) {
        Map<String, Set<String>> waitsFor = names.stream()
                .collect(Collectors.toMap(Function.identity(), name -> new HashSet<>(), (a, b) -> a, LinkedHashMap::new));
        referredBy.forEach((target, sources) -> sources.forEach(source -> waitsFor.get(source).add(target)));
        List<String> sorted = new ArrayList<>();
        while (!waitsFor.isEmpty()) {
            List<String> ready = waitsFor.keySet().stream().filter(name -> waitsFor.get(name).isEmpty()).toList();
            if (ready.isEmpty()) {
                throw new IllegalStateException("Tables refer to each other in a circle: " + waitsFor.keySet());
            }
            sorted.addAll(ready);
            ready.forEach(waitsFor::remove);
            waitsFor.values().forEach(targets -> ready.forEach(targets::remove));
        }
        return sorted;
    }

    @SuppressWarnings("unchecked")
    private List<String> strings(String sql) {
        return em.createNativeQuery(sql).getResultList();
    }

    @SuppressWarnings("unchecked")
    private List<Object[]> pairs(String sql) {
        return em.createNativeQuery(sql).getResultList();
    }

    /** All statements in one round trip. */
    private void execute(List<String> script) {
        em.flush();
        em.clear();
        em.unwrap(Session.class).doWork(connection -> {
            try (Statement statement = connection.createStatement()) {
                statement.execute(String.join(";\n", script));
            }
        });
    }
}
