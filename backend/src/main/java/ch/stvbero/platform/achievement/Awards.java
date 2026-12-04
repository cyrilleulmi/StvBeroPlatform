package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.clock.BackendClock;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * The awards as they are stored: gives what the rules found (never twice for the same period, never what is
 * switched off, never again what a coach took back, ERR-74), keeps the counts behind the stars and the holders of the challenge trophies, and reads what a
 * person has (ERR-20 to ERR-22).
 */
@ApplicationScoped
public class Awards {

    /** The series tells its level changes as awards under these names; they are no achievements. */
    static final String SERIES_UP = "SERIES_UP";
    static final String SERIES_DOWN = "SERIES_DOWN";
    /** A missed week that cost weeks of the way, not the level (ERR-12). */
    static final String SERIES_BACK = "SERIES_BACK";
    private static final String STAR = "star:";
    private static final String TROPHY = "trophy:";

    @Inject
    EntityManager em;

    // ------------------------------------------------------------------ Give

    /**
     * What the members of a team earned in it. Achievements the team has switched off are left out, and so is
     * who has switched all of them off for herself (ERR-79).
     */
    void giveTeam(UUID teamId, Collection<Earned> earned, AchievementSettings.View settings, Instant now) {
        Set<String> known = new HashSet<>();
        rows("select person_id, achievement, period from achievement_award where team_id = ?1", teamId)
                .forEach(row -> known.add(key((UUID) row[0], (String) row[1], (String) row[2])));
        for (Earned e : earned) {
            if (e.achievement().scope == AchievementScope.TEAM && settings.team(teamId, e.achievement()).enabled()
                    && !settings.out(e.person()) && known.add(key(e.person(), e.achievement().name(), e.period()))) {
                insert(e.person(), teamId, e.achievement().name(), e.period(), e.subject(), level(e.period()), now);
            }
        }
    }

    /** What a person earned for the whole club, with the switches of her kind of team. */
    void givePerson(UUID person, Audience audience, Collection<Earned> earned, AchievementSettings.View settings,
                    Instant now) {
        Set<String> known = new HashSet<>();
        rows("select person_id, achievement, period from achievement_award where person_id = ?1 and team_id is null",
                person).forEach(row -> known.add(key((UUID) row[0], (String) row[1], (String) row[2])));
        for (Earned e : earned) {
            if (e.achievement().scope == AchievementScope.CLUB && e.person().equals(person) && !settings.out(person)
                    && settings.club(audience, e.achievement()).enabled()
                    && known.add(key(person, e.achievement().name(), e.period()))) {
                insert(person, null, e.achievement().name(), e.period(), e.subject(), level(e.period()), now);
            }
        }
    }

    /** A level of the series reached or lost, or weeks of the way lost (ERR-12), told once. */
    void seriesChanged(UUID person, String what, int level, String week, Instant now) {
        insert(person, null, what, week, null, level, now);
    }

    private static String key(UUID person, String achievement, String period) {
        return person + "|" + achievement + "|" + period;
    }

    private static Integer level(String period) {
        return period.startsWith(STAR) ? Integer.valueOf(period.substring(STAR.length())) : null;
    }

    private void insert(UUID person, UUID teamId, String achievement, String period, String subject, Integer level,
                        Instant now) {
        em.createNativeQuery("""
                        insert into achievement_award (id, person_id, team_id, achievement, period, subject, level, earned_at)
                        values (?1, ?2, cast(?3 as uuid), ?4, ?5, ?6, cast(?7 as integer), ?8) on conflict do nothing""")
                .setParameter(1, UUID.randomUUID()).setParameter(2, person)
                .setParameter(3, teamId == null ? null : teamId.toString()).setParameter(4, achievement)
                .setParameter(5, period).setParameter(6, subject)
                .setParameter(7, level == null ? null : level.toString()).setParameter(8, now).executeUpdate();
    }

    // ------------------------------------------------------------------ Stars

    /**
     * Stores what the members collected in a season and gives the stars the total over all seasons reaches. The
     * longest run («Krasses Pferd») is the longest of any season, everything else adds up (ERR-21).
     */
    void count(UUID teamId, UUID seasonId, Collection<Counted> counted, AchievementSettings.View settings, Instant now) {
        Map<String, Integer> stored = new HashMap<>();
        rows("select person_id, achievement, value from achievement_progress where team_id = ?1 and season_id = ?2",
                teamId, seasonId).forEach(row -> stored.put(row[0] + "|" + row[1], ((Number) row[2]).intValue()));
        for (Counted c : counted) {
            Integer before = stored.get(c.person() + "|" + c.achievement().name());
            if ((before == null && c.value() == 0) || (before != null && before == c.value())) {
                continue;
            }
            em.createNativeQuery("""
                            insert into achievement_progress (person_id, team_id, achievement, season_id, value)
                            values (?1, ?2, ?3, ?4, ?5)
                            on conflict (person_id, team_id, achievement, season_id) do update set value = excluded.value""")
                    .setParameter(1, c.person()).setParameter(2, teamId).setParameter(3, c.achievement().name())
                    .setParameter(4, seasonId).setParameter(5, c.value()).executeUpdate();
        }
        List<Earned> stars = new ArrayList<>();
        for (Object[] row : rows("""
                select person_id, achievement, sum(value), max(value) from achievement_progress
                where team_id = ?1 group by person_id, achievement""", teamId)) {
            Achievement achievement = AchievementSettings.known((String) row[1]);
            if (achievement == null) {
                continue;
            }
            int reached = achievement.starsFor(total(achievement, row[2], row[3]));
            for (int star = 1; star <= reached; star++) {
                stars.add(new Earned((UUID) row[0], achievement, STAR + star));
            }
        }
        giveTeam(teamId, stars, settings, now);
    }

    private static int total(Achievement achievement, Object sum, Object max) {
        return ((Number) (achievement == Achievement.HOT_STICK ? max : sum)).intValue();
    }

    // ------------------------------------------------------------------ Challenge trophies

    /**
     * Hands the challenge trophies of a team to whoever leads now (ERR-22). Who is no longer among the leaders
     * gives the trophy back; a new leader is told once.
     */
    void holders(UUID teamId, Map<Achievement, Map<UUID, Integer>> leaders, AchievementSettings.View settings,
                 Instant now) {
        leaders.forEach((achievement, people) -> {
            if (!settings.team(teamId, achievement).enabled()) {
                return;
            }
            Map<UUID, Integer> holding = new HashMap<>();
            rows("select person_id, value from achievement_holder where team_id = ?1 and achievement = ?2"
                    + " and until_at is null", teamId, achievement.name())
                    .forEach(row -> holding.put((UUID) row[0], ((Number) row[1]).intValue()));
            for (UUID person : holding.keySet()) {
                if (!people.containsKey(person)) {
                    em.createNativeQuery("update achievement_holder set until_at = ?1 where team_id = ?2"
                                    + " and achievement = ?3 and person_id = ?4 and until_at is null")
                            .setParameter(1, now).setParameter(2, teamId).setParameter(3, achievement.name())
                            .setParameter(4, person).executeUpdate();
                }
            }
            people.forEach((person, value) -> {
                if (holding.containsKey(person)) {
                    if (!holding.get(person).equals(value)) {
                        em.createNativeQuery("update achievement_holder set value = ?1 where team_id = ?2"
                                        + " and achievement = ?3 and person_id = ?4 and until_at is null")
                                .setParameter(1, value).setParameter(2, teamId).setParameter(3, achievement.name())
                                .setParameter(4, person).executeUpdate();
                    }
                    return;
                }
                UUID id = UUID.randomUUID();
                int inserted = em.createNativeQuery("""
                                insert into achievement_holder (id, team_id, achievement, person_id, value, since_at)
                                values (?1, ?2, ?3, ?4, ?5, ?6) on conflict do nothing""")
                        .setParameter(1, id).setParameter(2, teamId).setParameter(3, achievement.name())
                        .setParameter(4, person).setParameter(5, value).setParameter(6, now).executeUpdate();
                if (inserted == 1) {
                    insert(person, teamId, achievement.name(), TROPHY + id, null, null, now);
                }
            });
        });
    }

    // ------------------------------------------------------------------ Read

    /** How many different achievements the person has, for «Sammelfieber». */
    int different(UUID person) {
        return ((Number) em.createNativeQuery("""
                        select count(distinct achievement) from achievement_award
                        where person_id = ?1 and revoked_at is null
                        and achievement not in ('SERIES_UP', 'SERIES_DOWN', 'SERIES_BACK', 'COLLECTOR')""")
                .setParameter(1, person).getSingleResult()).intValue();
    }

    /** What the person has, by team; the key {@code null} is what belongs to the club. */
    Map<UUID, List<AchievementDto.Earned>> earned(UUID person) {
        record Key(UUID team, Achievement achievement, String subject) {
        }
        record Sum(int count, Integer stars, Instant last, int fresh) {
        }
        Map<Key, Sum> sums = new LinkedHashMap<>();
        for (Object[] row : rows("""
                select team_id, achievement, subject, count(*), max(level), max(earned_at),
                       count(*) filter (where viewed_at is null) from achievement_award
                where person_id = ?1 and revoked_at is null
                group by team_id, achievement, subject order by achievement, subject""", person)) {
            Achievement achievement = AchievementSettings.known((String) row[1]);
            if (achievement != null) {
                sums.put(new Key((UUID) row[0], achievement, (String) row[2]), new Sum(((Number) row[3]).intValue(),
                        row[4] == null ? null : ((Number) row[4]).intValue(), FactsLoader.instant(row[5]),
                        ((Number) row[6]).intValue()));
            }
        }
        Map<Key, Integer> values = new HashMap<>();
        for (Object[] row : rows("""
                select team_id, achievement, sum(value), max(value) from achievement_progress
                where person_id = ?1 group by team_id, achievement""", person)) {
            Achievement achievement = AchievementSettings.known((String) row[1]);
            if (achievement != null) {
                values.put(new Key((UUID) row[0], achievement, null), total(achievement, row[2], row[3]));
            }
        }
        Set<Key> holding = new HashSet<>();
        for (Object[] row : rows("select team_id, achievement from achievement_holder where person_id = ?1"
                + " and until_at is null", person)) {
            Achievement achievement = AchievementSettings.known((String) row[1]);
            if (achievement != null) {
                holding.add(new Key((UUID) row[0], achievement, null));
            }
        }
        Set<Key> keys = new java.util.LinkedHashSet<>(sums.keySet());
        keys.addAll(values.keySet());
        Map<UUID, List<AchievementDto.Earned>> earned = new HashMap<>();
        for (Key key : keys) {
            Sum sum = sums.get(key);
            AchievementKind kind = key.achievement().kind;
            Integer value = kind != AchievementKind.STARS ? null
                    : key.achievement() == Achievement.COLLECTOR ? Integer.valueOf(different(person))
                    : values.getOrDefault(key, 0);
            int count = sum == null ? 0 : kind == AchievementKind.STARS ? (sum.stars() == null ? 0 : sum.stars())
                    : sum.count();
            earned.computeIfAbsent(key.team(), k -> new ArrayList<>()).add(new AchievementDto.Earned(
                    key.achievement(), key.subject(), count, value,
                    kind == AchievementKind.HOLDER ? holding.contains(key) : null,
                    kind == AchievementKind.HOLDER ? count : null,
                    sum == null ? null : OffsetDateTime.ofInstant(sum.last(), BackendClock.ZONE),
                    sum == null ? 0 : sum.fresh()));
        }
        return earned;
    }

    /** How many awards the person has not looked at yet, per team and achievement (ERR-54). */
    List<Object[]> fresh(UUID person) {
        return rows("""
                select team_id, achievement, count(*) from achievement_award
                where person_id = ?1 and viewed_at is null and revoked_at is null group by team_id, achievement""", person);
    }

    /** The person has looked at everything she has (ERR-54). */
    void viewed(UUID person, Instant now) {
        em.createNativeQuery("update achievement_award set viewed_at = ?1 where person_id = ?2 and viewed_at is null")
                .setParameter(1, now).setParameter(2, person).executeUpdate();
    }

    /** What the person has not seen yet, oldest first. */
    List<Object[]> unseen(UUID person) {
        return rows("""
                select id, team_id, achievement, period, subject, level, earned_at from achievement_award
                where person_id = ?1 and seen_at is null and revoked_at is null order by earned_at, id limit 30""", person);
    }

    void seen(UUID person, List<UUID> ids, Instant now) {
        if (!ids.isEmpty()) {
            em.createNativeQuery("update achievement_award set seen_at = ?1 where person_id = ?2 and id in (?3)"
                            + " and seen_at is null")
                    .setParameter(1, now).setParameter(2, person).setParameter(3, ids).executeUpdate();
        }
    }

    static boolean star(String period) {
        return period.startsWith(STAR);
    }

    /** The values of a query with one column. */
    @SuppressWarnings("unchecked")
    List<Object> column(String sql, Object... parameters) {
        jakarta.persistence.Query query = em.createNativeQuery(sql);
        for (int i = 0; i < parameters.length; i++) {
            query.setParameter(i + 1, parameters[i]);
        }
        return query.getResultList();
    }

    /** The rows of a query with several columns. */
    @SuppressWarnings("unchecked")
    List<Object[]> rows(String sql, Object... parameters) {
        jakarta.persistence.Query query = em.createNativeQuery(sql);
        for (int i = 0; i < parameters.length; i++) {
            query.setParameter(i + 1, parameters[i]);
        }
        return query.getResultList();
    }
}
