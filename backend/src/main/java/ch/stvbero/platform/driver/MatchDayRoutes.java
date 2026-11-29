package ch.stvbero.platform.driver;

import ch.stvbero.platform.attendance.event.Event;
import ch.stvbero.platform.attendance.event.EventStatus;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Meeting point and venue of a match day as the places of its route (DRV-12), and the stored route that belongs
 * to them. Shared by the driver list, the season plan and the timeline.
 */
@ApplicationScoped
public class MatchDayRoutes {

    @Inject
    EntityManager em;

    @Inject
    Routes routes;

    /** What is missing before a route can be calculated (DRV-01). */
    public static List<DriverRules.Missing> missing(Event event) {
        return DriverRules.missing(event.meetingPointLocation != null && !event.meetingPointLocation.isBlank(),
                event.location != null && event.location.name != null);
    }

    /**
     * Meeting point and venue as places of the route (DRV-12). The meeting point is free text; if it names a venue
     * the app already knows with coordinates (e.g. the home hall from swiss unihockey, «Oberstufenschulhaus
     * Beromünster»), those coordinates are used instead of asking a geocoder (DRV-16). Needs a transaction.
     */
    public Place[] places(Event event) {
        Place meetingPoint = Places.meetingPoint(event.meetingPointLocation);
        Optional<double[]> known = knownVenue(meetingPoint.label());
        if (known.isPresent()) {
            meetingPoint = new Place(meetingPoint.label(), meetingPoint.search(), known.get()[0], known.get()[1]);
        }
        return new Place[] {meetingPoint, Places.venue(event.location.name, event.location.address,
                event.location.mapsUrl, event.location.latitude, event.location.longitude)};
    }

    /** The stored route, if it was calculated for the current meeting point and venue (DRV-08). */
    public Optional<Routes.Stored> current(Event event) {
        if (!missing(event).isEmpty()) {
            return Optional.empty();
        }
        Place[] places = places(event);
        return routes.stored(event.id).filter(s -> s.places().equals(Routes.places(places[0], places[1])));
    }


    /**
     * The route of the match day still has to be calculated (DRV-05, DRV-07): not cancelled, meeting point and venue
     * set, and no route for them yet, or the service was unavailable longer than {@link DriverRules#RETRY_AFTER}
     * ago.
     */
    public boolean toCalculate(Event event, Instant now) {
        if (event.status == EventStatus.CANCELLED || !missing(event).isEmpty()) {
            return false;
        }
        Place[] places = places(event);
        return routes.stored(event.id).map(s -> DriverRules.needsCalculation(s.places(), s.status(), s.attemptedAt(),
                Routes.places(places[0], places[1]), now)).orElse(true);
    }

    /** The match day still waits for its distance: its route is to be calculated or was unavailable (DRV-05). */
    public boolean pending(Event event, Instant now) {
        return toCalculate(event, now) || current(event).filter(s -> s.status() == RouteStatus.UNAVAILABLE).isPresent();
    }

    /** At most {@code max} match days whose route still has to be calculated, with their places, by start. */
    public Map<UUID, Place[]> toCalculate(List<Event> events, int max, Instant now) {
        Map<UUID, Place[]> result = new LinkedHashMap<>();
        events.stream().filter(event -> toCalculate(event, now)).limit(max)
                .forEach(event -> result.put(event.id, places(event)));
        return result;
    }
    /**
     * Coordinates of a venue with this name: «name», «name town» or «name, town», ignoring case. The most recent
     * event wins.
     */
    private Optional<double[]> knownVenue(String text) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("""
                        select location_latitude, location_longitude from event
                        where location_latitude is not null and location_longitude is not null
                          and lower(?1) in (lower(location_name),
                                            lower(location_name || ' ' || coalesce(location_address, '')),
                                            lower(location_name || ', ' || coalesce(location_address, '')))
                        order by starts_at desc limit 1""")
                .setParameter(1, text.strip()).getResultList();
        if (rows.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(new double[] {((Number) rows.get(0)[0]).doubleValue(),
                ((Number) rows.get(0)[1]).doubleValue()});
    }
}
