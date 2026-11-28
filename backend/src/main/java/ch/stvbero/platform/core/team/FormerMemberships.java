package ch.stvbero.platform.core.team;

import ch.stvbero.platform.core.line.Group;
import jakarta.persistence.EntityManager;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Remembers the day of joining and the line of a team membership when the person is taken out of the team or stops
 * being a player, so that putting her back into the same team in the same season keeps both (E-131, STA-07, LIN-01).
 */
final class FormerMemberships {

    private FormerMemberships() {
    }

    /** Before the membership is deleted or loses its line. */
    static void remember(TeamMembership membership) {
        UUID group = membership.groups.stream().findFirst().map(g -> g.id).orElse(null);
        // Without a line now, a line remembered earlier stays (e.g. coach for a while, then taken out)
        String sql = group == null ? """
                insert into former_membership (person_id, team_id, season_id, joined_on)
                values (?1, ?2, ?3, ?4)
                on conflict (person_id, team_id, season_id) do update set joined_on = excluded.joined_on"""
                : """
                insert into former_membership (person_id, team_id, season_id, joined_on, group_id)
                values (?1, ?2, ?3, ?4, ?5)
                on conflict (person_id, team_id, season_id) do update
                set joined_on = excluded.joined_on, group_id = excluded.group_id""";
        var query = em().createNativeQuery(sql)
                .setParameter(1, membership.person.id).setParameter(2, membership.team.id)
                .setParameter(3, membership.season.id).setParameter(4, membership.joinedOn);
        if (group != null) {
            query.setParameter(5, group);
        }
        query.executeUpdate();
    }

    /**
     * After the person is back in the team (new membership or team role PLAYER again): the day she joined first
     * and, as a player, her line. A line is used once; the row stays while she is not a player, for her line.
     */
    static void restore(TeamMembership membership) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em().createNativeQuery("""
                        select joined_on, group_id from former_membership
                        where person_id = ?1 and team_id = ?2 and season_id = ?3""")
                .setParameter(1, membership.person.id).setParameter(2, membership.team.id)
                .setParameter(3, membership.season.id).getResultList();
        if (rows.isEmpty()) {
            return;
        }
        Object[] row = rows.getFirst();
        LocalDate joinedOn = row[0] instanceof java.sql.Date d ? d.toLocalDate() : (LocalDate) row[0];
        if (joinedOn.isBefore(membership.joinedOn)) {
            membership.joinedOn = joinedOn;
        }
        if (membership.teamRole != TeamRole.PLAYER) {
            return;
        }
        UUID groupId = (UUID) row[1];
        if (groupId != null && membership.groups.isEmpty()) {
            Group.<Group>findByIdOptional(groupId).ifPresent(membership.groups::add);
        }
        em().createNativeQuery("delete from former_membership where person_id = ?1 and team_id = ?2 and season_id = ?3")
                .setParameter(1, membership.person.id).setParameter(2, membership.team.id)
                .setParameter(3, membership.season.id).executeUpdate();
    }

    private static EntityManager em() {
        return TeamMembership.getEntityManager();
    }
}
