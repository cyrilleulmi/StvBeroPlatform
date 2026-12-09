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
 * Whether the club uses achievements at all, and since when (ERR-01, ERR-06). On unless an admin switches them off
 * (E-248); the day they began to count is the day they were first evaluated or switched on, and it stays when they
 * are switched off and on again. Nothing before that day counts.
 */
@ApplicationScoped
public class AchievementClub {

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    public boolean enabled() {
        Object[] row = row();
        return row == null || (Boolean) row[0];
    }

    /**
     * The day achievements began to count, or {@code null} while they are switched off. The first call while they
     * are on writes that day down.
     */
    @Transactional
    public LocalDate startedOn() {
        Object[] row = row();
        if (row != null && !((Boolean) row[0])) {
            return null;
        }
        if (row == null || row[1] == null) {
            em.createNativeQuery("""
                            insert into achievement_club (only_row, enabled, started_on) values (true, true, ?1)
                            on conflict (only_row) do update set started_on = coalesce(achievement_club.started_on,
                                excluded.started_on)""")
                    .setParameter(1, Periods.day(clock.now())).executeUpdate();
            row = row();
        }
        return FactsLoader.date(row[1]);
    }

    @Transactional
    public void set(CurrentUser user, boolean enabled) {
        user.checkAdmin();
        if (!enabled) {
            em.createNativeQuery("""
                    insert into achievement_club (only_row, enabled) values (true, false)
                    on conflict (only_row) do update set enabled = false""").executeUpdate();
            return;
        }
        em.createNativeQuery("""
                        insert into achievement_club (only_row, enabled, started_on) values (true, true, ?1)
                        on conflict (only_row) do update set enabled = true,
                            started_on = coalesce(achievement_club.started_on, excluded.started_on)""")
                .setParameter(1, Periods.day(clock.now())).executeUpdate();
    }

    private Object[] row() {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("select enabled, started_on from achievement_club").getResultList();
        return rows.isEmpty() ? null : rows.get(0);
    }
}
