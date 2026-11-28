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

    /** Trips per driver in the season, without this match day, cancelled and left out ones (DRV-17, DRV-35). */
    static Map<UUID, Integer> of(EntityManager em, Event event) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("""
                        select c.driver_id, count(*) from car c join event e on e.id = c.event_id
                        where e.season_id = ? and e.status <> 'CANCELLED' and e.id <> ? and not e.ignored_in_driver_plan
                        group by c.driver_id""")
                .setParameter(1, event.season.id).setParameter(2, event.id).getResultList();
        Map<UUID, Integer> trips = new HashMap<>();
        rows.forEach(row -> trips.put((UUID) row[0], ((Number) row[1]).intValue()));
        return trips;
    }
}
