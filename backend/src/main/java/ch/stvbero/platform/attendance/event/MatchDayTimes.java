package ch.stvbero.platform.attendance.event;

import jakarta.enterprise.inject.Instance;

import java.time.Instant;

/**
 * When the team of a match day leaves and comes back (TER-34): the departure and the approximate return of the
 * timeline (TML-01, TML-04, TML-06). The timeline belongs to the driver list, which knows the driving time; the
 * event list asks it through this extension point, so that attendance does not depend on the driver list.
 *
 * @param departure         meeting time, or the suggested departure while there is none; {@code null} if unknown
 * @param approximateReturn end of the cool down plus the driving time; {@code null} without a driving time
 */
public record MatchDayTimes(Instant departure, Instant approximateReturn) {

    public static final MatchDayTimes NONE = new MatchDayTimes(null, null);

    /** The source of the application, or one that knows nothing if no module offers the times. */
    static Source sourceOf(Instance<Source> sources) {
        return sources.isResolvable() ? sources.get() : event -> NONE;
    }

    /** Extension point: where departure and return of a match day come from. */
    public interface Source {

        /**
         * Never {@code null}. Only reads what is stored (meeting time, routes already calculated): an event list
         * must never start a calculation of routes.
         */
        MatchDayTimes of(Event event);
    }
}
