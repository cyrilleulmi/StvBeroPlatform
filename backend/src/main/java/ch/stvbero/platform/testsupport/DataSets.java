package ch.stvbero.platform.testsupport;

import ch.stvbero.platform.driver.LiveRouting;
import ch.stvbero.platform.driver.RoutingSimulator;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.mode.Simulation;
import ch.stvbero.platform.notification.Deliveries;
import ch.stvbero.platform.notification.DeliverySimulator;
import ch.stvbero.platform.swissunihockey.SuSimulator;
import ch.stvbero.platform.swissunihockey.SuSource;
import io.quarkus.arc.properties.IfBuildProperty;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jboss.logging.Logger;

import java.time.Duration;
import java.util.Set;

/**
 * The two data sets of the profiles dev and test (docs/test-data.md), switched at runtime:
 * <ul>
 *   <li>{@link DataSet#TEST}: the fixed seed with simulators and a fixed clock. All automated tests use it;
 *       {@code POST /api/test/reset} loads it.</li>
 *   <li>{@link DataSet#CLUB}: the club with its real teams, mocked matches (or real ones, {@link SuSource}), real
 *       routes and the running clock; {@code POST /api/test/reset?dataset=CLUB} loads it. Default when starting in dev.</li>
 * </ul>
 * On start the data set follows {@code stv.simulation}: simulated means the test data set.
 */
@ApplicationScoped
@IfBuildProperty(name = "stv.test-support", stringValue = "true")
public class DataSets {

    private static final Logger LOG = Logger.getLogger(DataSets.class);

    /** SQL states of a deadlock and of a lock that was not free in time. */
    private static final Set<String> BLOCKED = Set.of("40P01", "55P03");

    private static final Duration RETRY_FOR = Duration.ofSeconds(10);

    /** Which data the app holds. */
    @Schema(name = "DataSet")
    public enum DataSet {
        TEST, CLUB
    }

    /** What the test mode login shows about the data set. */
    @Schema(name = "DataSetState")
    public record State(DataSet dataset,
                        @Schema(description = "swiss unihockey and routing are simulated") boolean simulated,
                        @Schema(description = "The matches of the club data are still being loaded") boolean loading,
                        @Schema(description = "Where the data of swiss unihockey comes from: SIMULATOR (test data set), MOCK (no requests) or LIVE (the real interface)")
                        SuSource.Kind swissUnihockey,
                        @Schema(description = "Which service calculates routes: SIMULATOR, GOOGLE, OPEN_ROUTE_SERVICE or OPEN_STREET_MAP")
                        String routing) {
    }

    @Inject
    Seed seed;

    @Inject
    SeedSnapshot snapshot;

    @Inject
    BackendClock clock;

    @Inject
    ClubSeed club;

    @Inject
    ClubLoader loader;

    @Inject
    SeedPins pins;

    @Inject
    SeedSignIns signIns;

    @Inject
    SeedPreTrainings preTrainings;

    @Inject
    SeedAchievements achievements;

    @Inject
    Simulation simulation;

    @Inject
    Deliveries deliveries;

    @Inject
    SuSimulator suSimulator;

    @Inject
    SuSource suSource;

    @Inject
    DeliverySimulator deliverySimulator;

    @Inject
    ch.stvbero.platform.core.auth.RecordedLoginMails loginMails;

    @Inject
    ch.stvbero.platform.core.auth.AddressLimiter loginLimiter;

    @Inject
    ch.stvbero.platform.core.mail.EmailBudget emailBudget;

    @Inject
    RoutingSimulator routingSimulator;

    @Inject
    LiveRouting liveRouting;

    private volatile DataSet current = DataSet.TEST;

    void onStart(@Observes StartupEvent event) {
        load(simulation.on() ? DataSet.TEST : DataSet.CLUB);
    }

    /** Empties the database and fills in the data set; resets the simulators. */
    public void load(DataSet dataSet) {
        deliveries.exclusively(() -> {
            simulation.set(dataSet == DataSet.TEST);
            current = dataSet;
            if (dataSet == DataSet.TEST) {
                loadTest();
            } else {
                retryWhenBlocked(club::reset);
                pins.club();
                preTrainings.club();
                achievements.club();
            }
            suSimulator.reset();
            deliverySimulator.reset();
            routingSimulator.reset();
            loginMails.clear();
            loginLimiter.clear();
            emailBudget.setLimitForTest(null);
        });
        LOG.infof("Data set %s loaded", dataSet);
        if (dataSet == DataSet.CLUB) {
            loader.start();
        }
    }

    /**
     * The seed runs once per start of the app; after that its copy is restored, which gives the same state. Seed and
     * copy are one transaction, so that nothing a request writes in between gets into the copy.
     */
    private void loadTest() {
        retryWhenBlocked(() -> QuarkusTransaction.requiringNew().run(() -> {
            if (!snapshot.restore()) {
                seed.reset();
                pins.test();
                signIns.test();
                achievements.test();
                snapshot.take();
            }
        }));
        clock.fixAt(Seed.DEFAULT_NOW.atZone(BackendClock.ZONE).toInstant());
    }

    /**
     * A request or a job of the app that is still running may hold a table the reset empties; PostgreSQL then ends
     * one of the two as a deadlock, or the reset gives its locks back first (SeedSnapshot). The reset is a new
     * transaction each time, so it simply tries again.
     */
    private static void retryWhenBlocked(Runnable reset) {
        long giveUpAt = System.nanoTime() + RETRY_FOR.toNanos();
        for (int attempt = 1; ; attempt++) {
            try {
                reset.run();
                return;
            } catch (RuntimeException e) {
                if (System.nanoTime() > giveUpAt || !blocked(e)) {
                    throw e;
                }
                LOG.infof("The reset met requests that are still running, trying again (attempt %d)", attempt);
            }
        }
    }

    private static boolean blocked(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof java.sql.SQLException sql && BLOCKED.contains(sql.getSQLState())) {
                return true;
            }
        }
        return false;
    }

    public State state() {
        return new State(current, simulation.on(), current == DataSet.CLUB && loader.loading(), suSource.kind(),
                simulation.on() ? "SIMULATOR" : liveRouting.service().name());
    }
}
