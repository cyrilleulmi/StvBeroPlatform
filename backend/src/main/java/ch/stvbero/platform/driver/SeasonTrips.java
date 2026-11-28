package ch.stvbero.platform.driver;

import ch.stvbero.platform.attendance.event.Event;
import jakarta.persistence.EntityManager;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** How often each driver drove in the season, for proposals of the driver list (DRV-17, DRV-19). */
final class SeasonTrips {

    private SeasonTrips() {
    }

    /**
     * Trips per driver in the season on match days of the teams of this one, without this match day, cancelled
     * and left out ones (DRV-17, DRV-35): the same trips as the driver list of the season counts.
     */
    static Map<UUID, Integer> of(EntityManager em, Event event) {
        Map<UUID, Integer> trips = new HashMap<>();
        List<UUID> teams = event.teams.stream().map(team -> team.id).toList();
        if (teams.isEmpty()) {
            return trips;
        }
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("""
                        select c.driver_id, count(*) from car c join event e on e.id = c.event_id
                        where e.season_id = :season and e.status <> 'CANCELLED' and e.id <> :event
                        and not e.ignored_in_driver_plan
                        and exists (select 1 from event_team et where et.event_id = e.id and et.team_id in (:teams))
                        group by c.driver_id""")
                .setParameter("season", event.season.id).setParameter("event", event.id)
                .setParameter("teams", teams).getResultList();
        rows.forEach(row -> trips.put((UUID) row[0], ((Number) row[1]).intValue()));
        return trips;
    }
}
