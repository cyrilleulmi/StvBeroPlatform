package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.clock.BackendClock;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * How many days a person has had each challenge trophy in the current season (ERR-64): what the plate of a trophy
 * on her shelf says. Every day that has begun counts, also the one of today while she holds it; days before the
 * season began do not. A trophy a coach removed (ERR-84) ended that day, even while she still leads.
 */
@ApplicationScoped
class HeldDays {

    private static final int SECONDS_OF_A_DAY = 86_400;

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    /** The days by team and achievement; what she never had in the season is missing. */
    Map<UUID, Map<Achievement, Integer>> of(UUID person, Instant seasonStart) {
        Instant now = clock.now();
        Instant from = seasonStart == null ? Instant.EPOCH : seasonStart;
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("""
                        select team_id, achievement, since_at, until_at, revoked_at from achievement_holder
                        where person_id = ?1 and since_at <= ?2""")
                .setParameter(1, person).setParameter(2, now).getResultList();
        Map<UUID, Map<Achievement, Long>> seconds = new HashMap<>();
        for (Object[] row : rows) {
            Achievement achievement = AchievementSettings.known((String) row[1]);
            Instant start = later(FactsLoader.instant(row[2]), from);
            Instant end = earlier(earlier(now, row[3]), row[4]);
            if (achievement != null && !end.isBefore(start)) {
                // The moment she gets it is the beginning of its first day
                seconds.computeIfAbsent((UUID) row[0], team -> new HashMap<>())
                        .merge(achievement, Math.max(1, end.getEpochSecond() - start.getEpochSecond()), Long::sum);
            }
        }
        Map<UUID, Map<Achievement, Integer>> days = new HashMap<>();
        seconds.forEach((team, held) -> held.forEach((achievement, time) -> days
                .computeIfAbsent(team, key -> new HashMap<>()).put(achievement, days(time))));
        return days;
    }

    /** A day that has begun counts. */
    static int days(long seconds) {
        return (int) ((seconds + SECONDS_OF_A_DAY - 1) / SECONDS_OF_A_DAY);
    }

    private static Instant later(Instant one, Instant other) {
        return one.isAfter(other) ? one : other;
    }

    private static Instant earlier(Instant one, Object other) {
        Instant instant = other == null ? null : FactsLoader.instant(other);
        return instant != null && instant.isBefore(one) ? instant : one;
    }
}
