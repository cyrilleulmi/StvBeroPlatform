package ch.stvbero.platform.core.mail;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.OptionalInt;

/**
 * The daily limit of the e-mail provider (BEN-24, E-257), e.g. 100 per day with the free plan of Resend. Counts the
 * e-mails handed to the mail server per day in UTC, as the provider counts: login codes and notifications. While
 * fewer than the reserve (30) are left for the day, reminders go out without e-mail, so that login codes and the
 * other notifications still get through. Without a limit ({@code STV_MAIL_DAILY_LIMIT} empty) everything goes out.
 */
@ApplicationScoped
public class EmailBudget {

    @Inject
    Clock clock;

    @Inject
    EntityManager em;

    @ConfigProperty(name = "stv.email.daily-limit")
    Optional<Integer> configuredLimit;

    @ConfigProperty(name = "stv.email.reminder-reserve", defaultValue = "30")
    int reserve;

    /** Set by the test support ({@code PUT /api/test/email-budget}); {@code null}: the configuration applies. */
    private volatile Optional<Integer> testLimit;

    /** Counts one e-mail handed over today; in the transaction of the caller. */
    @Transactional
    public void count() {
        em.createNativeQuery("insert into email_day (day, sent) values (?1, 1) "
                        + "on conflict (day) do update set sent = email_day.sent + 1")
                .setParameter(1, today()).executeUpdate();
    }

    @Transactional
    public int sentToday() {
        Object sent = em.createNativeQuery("select sent from email_day where day = ?1")
                .setParameter(1, today()).getResultStream().findFirst().orElse(0);
        return ((Number) sent).intValue();
    }

    /** E-mails left for today; empty without a limit. */
    public OptionalInt remaining() {
        Optional<Integer> limit = limit();
        return limit.isEmpty() ? OptionalInt.empty() : OptionalInt.of(Math.max(0, limit.get() - sentToday()));
    }

    /** Whether a reminder may still go out by e-mail today (BEN-24). */
    public boolean remindersAllowed() {
        return remindersAllowed(remaining(), reserve);
    }

    static boolean remindersAllowed(OptionalInt remaining, int reserve) {
        return remaining.isEmpty() || remaining.getAsInt() >= reserve;
    }

    public Optional<Integer> limit() {
        return testLimit != null ? testLimit : configuredLimit;
    }

    /** Test support: another daily limit until the next reset; {@code null} brings back the configuration. */
    public void setLimitForTest(Integer limit) {
        testLimit = limit == null ? null : Optional.of(limit);
    }

    private LocalDate today() {
        return LocalDate.ofInstant(clock.instant(), ZoneOffset.UTC);
    }
}
