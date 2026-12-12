package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.error.DomainError;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * What a coach changes about the awards of a person, as it is stored (ERR-73, ERR-74, ERR-83, ERR-84): she gives
 * any achievement, removes the newest award of one, takes a single award back and resets an achievement. The team
 * is {@code null} for what belongs to the club.
 */
@ApplicationScoped
class ByHandAwards {

    private static final String HAND = "hand:";
    private static final String STAR = "star:";
    private static final String TROPHY = "trophy:";
    /** The awards of a person of one achievement, in a team or for the club. */
    private static final String OF = " person_id = ?1 and team_id is not distinct from cast(?2 as uuid) and achievement = ?3";

    @Inject
    EntityManager em;

    @Inject
    Awards awards;

    // ------------------------------------------------------------------ Give

    /**
     * Gives an achievement (ERR-73, ERR-83). Once: she must not have it. Again and again, a token, a beaten
     * opponent: one more. One that counts: its next star. A challenge trophy: she holds it until a coach removes it.
     */
    void give(UUID person, UUID team, Achievement achievement, String subject, String note, UUID by, Instant now) {
        String teamId = team == null ? null : team.toString();
        if (achievement.kind == AchievementKind.ONCE) {
            once(person, teamId, achievement, Periods.ONCE, null, note, by, now);
        } else if (achievement.kind == AchievementKind.STARS) {
            int next = stars(person, teamId, achievement) + 1;
            if (next > achievement.stars().size()) {
                throw DomainError.conflict("Schon alle Sterne", "Mehr Sterne gibt es bei dieser Errungenschaft nicht.",
                        "ERR-83");
            }
            once(person, teamId, achievement, STAR + next, next, note, by, now);
        } else if (achievement.kind == AchievementKind.HOLDER && !achievement.token()) {
            trophy(person, team, achievement, note, by, now);
        } else {
            // A beaten opponent is a win of the current season (ERR-35)
            Integer season = achievement != Achievement.BEATEN ? null : ch.stvbero.platform.core.season.Season.current()
                    .map(current -> OpponentRewards.season(current.startDate)).orElse(null);
            insert(person, teamId, achievement.name(), HAND + UUID.randomUUID(), subject, season, null, note, by, now);
        }
    }

    /** What there is once per period: she must not have it; if it was taken back before, it is hers again. */
    private void once(UUID person, String team, Achievement achievement, String period, Integer level, String note,
                      UUID by, Instant now) {
        List<Object[]> rows = awards.rows("select id, revoked_at from achievement_award where" + OF + " and period = ?4",
                person, team, achievement.name(), period);
        if (rows.isEmpty()) {
            insert(person, team, achievement.name(), period, null, null, level, note, by, now);
        } else if (rows.get(0)[1] == null) {
            throw DomainError.conflict("Schon vorhanden", "Diese Errungenschaft gibt es nur einmal, und sie ist schon da.",
                    "ERR-73");
        } else {
            em.createNativeQuery("""
                            update achievement_award set revoked_at = null, revoked_by = null, given_by = ?1,
                            note = cast(?2 as varchar), earned_at = ?3, seen_at = null, viewed_at = null where id = ?4""")
                    .setParameter(1, by).setParameter(2, note).setParameter(3, now).setParameter(4, rows.get(0)[0])
                    .executeUpdate();
        }
    }

    /** Hands a challenge trophy over by hand: she holds it beside who leads, until a coach removes it (ERR-83). */
    private void trophy(UUID person, UUID team, Achievement achievement, String note, UUID by, Instant now) {
        List<Object[]> rows = awards.rows("select id, revoked_at from achievement_holder where team_id = ?1"
                + " and achievement = ?2 and person_id = ?3 and until_at is null", team, achievement.name(), person);
        UUID id = rows.isEmpty() ? UUID.randomUUID() : (UUID) rows.get(0)[0];
        if (rows.isEmpty()) {
            em.createNativeQuery("""
                            insert into achievement_holder (id, team_id, achievement, person_id, value, since_at, given_by)
                            values (?1, ?2, ?3, ?4, 0, ?5, ?6)""")
                    .setParameter(1, id).setParameter(2, team).setParameter(3, achievement.name())
                    .setParameter(4, person).setParameter(5, now).setParameter(6, by).executeUpdate();
        } else if (rows.get(0)[1] == null) {
            throw DomainError.conflict("Schon vorhanden", "Diesen Wanderpokal hat sie im Moment schon.", "ERR-83");
        } else {
            em.createNativeQuery("update achievement_holder set revoked_at = null, given_by = ?1 where id = ?2")
                    .setParameter(1, by).setParameter(2, id).executeUpdate();
        }
        once(person, team.toString(), achievement, TROPHY + id, null, note, by, now);
    }

    private int stars(UUID person, String team, Achievement achievement) {
        Object stars = awards.column("select max(level) from achievement_award where" + OF + " and revoked_at is null",
                person, team, achievement.name()).get(0);
        return stars == null ? 0 : ((Number) stars).intValue();
    }

    private void insert(UUID person, String team, String achievement, String period, String subject, Integer season,
                        Integer level, String note, UUID by, Instant now) {
        em.createNativeQuery("""
                        insert into achievement_award (id, person_id, team_id, achievement, period, subject, level,
                                                       earned_at, given_by, note, points, season)
                        values (?1, ?2, cast(?3 as uuid), ?4, ?5, cast(?6 as varchar), cast(?7 as integer), ?8, ?9,
                                cast(?10 as varchar), ?11, cast(?12 as integer))""")
                .setParameter(1, UUID.randomUUID()).setParameter(2, person).setParameter(3, team)
                .setParameter(4, achievement).setParameter(5, period).setParameter(6, subject)
                .setParameter(7, level == null ? null : level.toString()).setParameter(8, now).setParameter(9, by)
                .setParameter(10, note).setParameter(11, Achievement.pointsOf(achievement, period))
                .setParameter(12, season == null ? null : season.toString()).executeUpdate();
    }

    // ------------------------------------------------------------------ Remove

    /**
     * Removes the newest award of an achievement (ERR-84): of one that counts the highest star, of a token a token
     * (its trophy follows by itself), of a beaten opponent the banner of {@code subject} if one is named.
     */
    void removeNewest(UUID person, UUID team, Achievement achievement, String subject, UUID by, Instant now) {
        List<Object> ids = awards.column("select id from achievement_award where" + OF + " and revoked_at is null"
                        + " and (cast(?4 as varchar) is null or subject = cast(?4 as varchar))"
                        + (achievement.token() ? " and period not like 'trophy:%'" : "")
                        + " order by level desc nulls last, earned_at desc, id limit 1",
                person, team == null ? null : team.toString(), achievement.name(), subject);
        if (ids.isEmpty()) {
            throw DomainError.conflict("Nichts zu entfernen", "Diese Errungenschaft hat sie nicht.", "ERR-84");
        }
        revoke((UUID) ids.get(0), by, now);
    }

    /**
     * Takes one award back (ERR-74). It stays stored, so that the rules do not give it again for the same period,
     * but counts for nothing any more. With a star go the stars above it; with the award of a challenge trophy she
     * gives the trophy back, and does not get it again while she stays in the lead.
     *
     * @return the person it belonged to, or {@code null} if there is no such award
     */
    UUID revoke(UUID awardId, UUID by, Instant now) {
        List<Object[]> rows = awards.rows("select person_id, cast(team_id as varchar), achievement, period, level"
                + " from achievement_award where id = ?1", awardId);
        if (rows.isEmpty() || AchievementSettings.known((String) rows.get(0)[2]) == null) {
            return null;
        }
        Object[] row = rows.get(0);
        String period = (String) row[3];
        em.createNativeQuery("update achievement_award set revoked_at = ?1, revoked_by = ?2 where revoked_at is null"
                        + " and (id = ?3 or (" + OF.replace("?1", "?4").replace("?2", "?5").replace("?3", "?6")
                        + " and level > cast(?7 as integer)))")
                .setParameter(1, now).setParameter(2, by).setParameter(3, awardId).setParameter(4, row[0])
                .setParameter(5, row[1]).setParameter(6, row[2])
                .setParameter(7, row[4] == null ? null : row[4].toString()).executeUpdate();
        if (Awards.trophy(period)) {
            em.createNativeQuery("update achievement_holder set revoked_at = ?1, given_by = null where id = ?2"
                            + " and until_at is null and revoked_at is null")
                    .setParameter(1, now).setParameter(2, UUID.fromString(period.substring(TROPHY.length())))
                    .executeUpdate();
        }
        return (UUID) row[0];
    }

    // ------------------------------------------------------------------ Reset

    /**
     * Sets an achievement of a person back to the start (ERR-84). Everything she has of it is taken back. One that
     * counts loses its stars and counts from zero: the stars can be earned again, so their awards are deleted, and
     * what was counted until now is kept as the base that no longer counts.
     */
    void reset(UUID person, UUID team, Achievement achievement, UUID by, Instant now) {
        String teamId = team == null ? null : team.toString();
        if (achievement.kind == AchievementKind.STARS) {
            em.createNativeQuery("delete from achievement_award where" + OF)
                    .setParameter(1, person).setParameter(2, teamId).setParameter(3, achievement.name()).executeUpdate();
            em.createNativeQuery("""
                            insert into achievement_reset (person_id, team_id, achievement, base, reset_at, reset_by)
                            values (?1, cast(?2 as uuid), ?3, ?4, ?5, ?6)
                            on conflict (person_id, coalesce(team_id, '00000000-0000-0000-0000-000000000000'::uuid),
                                         achievement)
                            do update set base = excluded.base, reset_at = excluded.reset_at, reset_by = excluded.reset_by""")
                    .setParameter(1, person).setParameter(2, teamId).setParameter(3, achievement.name())
                    .setParameter(4, counted(person, team, achievement)).setParameter(5, now).setParameter(6, by)
                    .executeUpdate();
            return;
        }
        em.createNativeQuery("update achievement_award set revoked_at = ?4, revoked_by = ?5 where" + OF
                        + " and revoked_at is null")
                .setParameter(1, person).setParameter(2, teamId).setParameter(3, achievement.name())
                .setParameter(4, now).setParameter(5, by).executeUpdate();
        if (achievement.kind == AchievementKind.HOLDER) {
            em.createNativeQuery("update achievement_holder set revoked_at = ?1, given_by = null where team_id = ?2"
                            + " and achievement = ?3 and person_id = ?4 and until_at is null and revoked_at is null")
                    .setParameter(1, now).setParameter(2, team).setParameter(3, achievement.name())
                    .setParameter(4, person).executeUpdate();
        }
    }

    /** What was counted for the person so far, whatever a reset before took off. */
    private int counted(UUID person, UUID team, Achievement achievement) {
        if (achievement == Achievement.COLLECTOR) {
            return awards.different(person);
        }
        if (team == null) {
            return 0;
        }
        Object[] row = awards.rows("select coalesce(sum(value), 0), coalesce(max(value), 0) from achievement_progress"
                + " where person_id = ?1 and team_id = ?2 and achievement = ?3", person, team, achievement.name()).get(0);
        return Awards.total(achievement, row[0], row[1]);
    }
}
