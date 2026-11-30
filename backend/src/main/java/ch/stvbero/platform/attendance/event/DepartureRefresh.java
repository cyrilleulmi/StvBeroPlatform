package ch.stvbero.platform.attendance.event;

import ch.stvbero.platform.core.auth.CurrentUser;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Instance;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

/**
 * The times of a match day before it is shown (TER-34, TML-09, E-205): its route is calculated if it never was, so
 * that the time bar begins with the departure also when the match day is opened for the first time, and a match
 * day without a meeting time entered by hand gets the suggested departure. The route is calculated outside of the
 * transaction of the request, so this is not part of the {@link EventService}.
 */
@ApplicationScoped
public class DepartureRefresh {

    @Inject
    Instance<MatchDayTravel> travel;

    @Inject
    EventService events;

    @Inject
    EntityManager em;

    public EventDto apply(CurrentUser user, EventDto event) {
        if (event.type() != EventType.MATCH_DAY || event.status() != EventStatus.PLANNED || !travel.isResolvable()
                || !travel.get().prepare(event.id())) {
            return event;
        }
        // The event of this request is cached; read it again as it is stored now
        em.clear();
        return events.get(user, event.id());
    }
}
