package ch.stvbero.platform.driver;

import ch.stvbero.platform.attendance.event.Event;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.team.TeamListener;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

import java.util.List;
import java.util.UUID;

/**
 * A person taken out of a team no longer comes to its match days (PTF-11, E-143): on every upcoming match day where
 * she is in the driver list and in none of its teams any more, she leaves her seat and a car she drives is flagged,
 * as if she had answered «nicht dabei». Nobody in particular is left out of the messages: the hook does not know
 * who took her out.
 */
@ApplicationScoped
public class DriverTeamChanges implements TeamListener {

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    @Inject
    DriverDeclines declines;

    @Override
    public void memberLeft(UUID personId) {
        @SuppressWarnings("unchecked")
        List<UUID> eventIds = em.createNativeQuery("""
                        select e.id from event e
                        where e.status = 'PLANNED' and e.ends_at > :now
                        and (exists (select 1 from car c where c.event_id = e.id and c.driver_id = :person)
                             or exists (select 1 from car_passenger p where p.event_id = e.id and p.person_id = :person))
                        and not exists (select 1 from event_team et
                                        join team_membership m on m.team_id = et.team_id and m.season_id = e.season_id
                                        where et.event_id = e.id and m.person_id = :person)
                        order by e.starts_at""")
                .setParameter("now", clock.now()).setParameter("person", personId).getResultList();
        for (UUID eventId : eventIds) {
            declines.noLongerComing(Event.findById(eventId), personId, null);
        }
    }
}
