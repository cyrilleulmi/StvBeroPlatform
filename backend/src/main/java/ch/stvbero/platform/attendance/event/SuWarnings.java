package ch.stvbero.platform.attendance.event;

import jakarta.persistence.EntityManager;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** What the sync with swiss unihockey left on match days for coaches and admins to look at (SUH-12, E-142). */
final class SuWarnings {

    private SuWarnings() {
    }

    /**
     * Per event the number of matches with an unconfirmed change by swiss unihockey and of matches it no longer
     * delivers (SUH-12), and 1 for a match day whose matches all moved to another one (E-142):
     * {@code [changed, missing, moved]}.
     */
    static Map<UUID, int[]> counts(EntityManager em, Collection<UUID> eventIds) {
        Map<UUID, int[]> counts = new HashMap<>();
        if (eventIds.isEmpty()) {
            return counts;
        }
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("""
                        select event_id, count(*) filter (where su_changed_at is not null),
                               count(*) filter (where missing_at_su)
                        from match where event_id in (:ids) and (su_changed_at is not null or missing_at_su)
                        group by event_id""")
                .setParameter("ids", eventIds).getResultList();
        for (Object[] row : rows) {
            counts.put((UUID) row[0], new int[] {((Number) row[1]).intValue(), ((Number) row[2]).intValue(), 0});
        }
        for (Object id : em.createNativeQuery("""
                        select t.id from event t where t.id in (:ids) and t.su_matches_moved_to is not null
                        and not exists (select 1 from match s where s.event_id = t.id)""")
                .setParameter("ids", eventIds).getResultList()) {
            counts.computeIfAbsent((UUID) id, key -> new int[3])[2] = 1;
        }
        return counts;
    }

    /** Where the matches of an imported match day left empty by the sync went (E-142); {@code null}: nowhere. */
    static MatchesMovedDto movedTo(Event matchDay) {
        Event target = matchDay.suMatchesMovedTo == null ? null : Event.findById(matchDay.suMatchesMovedTo);
        return target == null ? null
                : new MatchesMovedDto(target.id, target.title, EventReader.time(target.start));
    }
}
