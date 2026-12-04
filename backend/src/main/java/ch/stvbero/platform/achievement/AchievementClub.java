package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.time.LocalDate;
import java.util.List;

/**
 * Whether the club uses achievements at all, and since when (ERR-01, ERR-06). Off until an admin switches them
 * on; the day they were first switched on stays, also when they are switched off and on again. Nothing before that
 * day counts.
 */
@ApplicationScoped
public class AchievementClub {

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    public boolean enabled() {
        return startedOn() != null;
    }

    /** The day achievements began to count, or {@code null} while they are switched off. */
    public LocalDate startedOn() {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("select enabled, started_on from achievement_club").getResultList();
        if (rows.isEmpty() || !((Boolean) rows.get(0)[0])) {
            return null;
        }
        return FactsLoader.date(rows.get(0)[1]);
    }

    @Transactional
    public void set(CurrentUser user, boolean enabled) {
        user.checkAdmin();
        em.createNativeQuery("""
                        insert into achievement_club (only_row, enabled, started_on) values (true, ?1, ?2)
                        on conflict (only_row) do update set enabled = excluded.enabled""")
                .setParameter(1, enabled).setParameter(2, Periods.day(clock.now())).executeUpdate();
    }
}
