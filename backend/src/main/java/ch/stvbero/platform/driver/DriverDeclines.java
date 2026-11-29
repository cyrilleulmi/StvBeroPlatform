package ch.stvbero.platform.driver;

import ch.stvbero.platform.attendance.event.Event;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.attendance.event.NotificationRules;
import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.person.Person;
import ch.stvbero.platform.notification.Message;
import ch.stvbero.platform.notification.NotificationType;
import ch.stvbero.platform.notification.Notifications;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Someone in the driver list who is no longer coming to the match day (E-143, DRV-11): a passenger loses her seat
 * and her driver is told, as when she travels on her own. A driver keeps her car, because removing it on a
 * mis-tap would destroy the arrangement, but the car is flagged as declined: its seats no longer count as free,
 * and its passengers and the coaches of the team are told once.
 */
@ApplicationScoped
public class DriverDeclines {

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    @Inject
    Notifications notifications;

    /**
     * After a response was saved (ANM-13): «nicht dabei» means the person is no longer coming; any other response
     * takes the flag off her car.
     */
    @Transactional
    public void afterResponse(CurrentUser user, Event event, UUID personId) {
        if (event.type != EventType.MATCH_DAY) {
            return;
        }
        @SuppressWarnings("unchecked")
        List<String> status = em.createNativeQuery("select status from response where event_id = ? and person_id = ?")
                .setParameter(1, event.id).setParameter(2, personId).getResultList();
        if (status.contains("DECLINED")) {
            noLongerComing(event, personId, user.personId());
        } else {
            em.createNativeQuery("update car set driver_declined_at = null where event_id = ? and driver_id = ?")
                    .setParameter(1, event.id).setParameter(2, personId).executeUpdate();
        }
    }

    /**
     * The person no longer comes to the match day (she answered «nicht dabei», or she left the team): she leaves
     * the seat she had and her driver is told; a car she drives is flagged and its passengers and the coaches are
     * told, once. {@code actor} is never notified; {@code null} when nobody in particular made the change.
     */
    @Transactional
    public void noLongerComing(Event event, UUID personId, UUID actor) {
        Person person = Person.findById(personId);
        String label = NotificationRules.label(event.title, event.start);
        List<Message> messages = new ArrayList<>();
        @SuppressWarnings("unchecked")
        List<Object[]> seat = em.createNativeQuery("""
                        select c.id, c.driver_id from car_passenger p join car c on c.id = p.car_id
                        where p.event_id = ? and p.person_id = ?""")
                .setParameter(1, event.id).setParameter(2, personId).getResultList();
        for (Object[] row : seat) {
            em.createNativeQuery("delete from car_passenger where car_id = ? and person_id = ?")
                    .setParameter(1, row[0]).setParameter(2, personId).executeUpdate();
            UUID driver = (UUID) row[1];
            notify(messages, actor, driver, DriverRules.passengerLeftText(name(person), label), event.id);
            notify(messages, actor, personId, DriverRules.seatRemovedText(name(Person.findById(driver)), label),
                    event.id);
        }
        @SuppressWarnings("unchecked")
        List<UUID> flagged = em.createNativeQuery(
                        "select id from car where event_id = ? and driver_id = ? and driver_declined_at is null")
                .setParameter(1, event.id).setParameter(2, personId).getResultList();
        for (UUID carId : flagged) {
            em.createNativeQuery("update car set driver_declined_at = ? where id = ?")
                    .setParameter(1, clock.now()).setParameter(2, carId).executeUpdate();
            @SuppressWarnings("unchecked")
            List<UUID> passengers = em.createNativeQuery("select person_id from car_passenger where car_id = ?")
                    .setParameter(1, carId).getResultList();
            passengers.forEach(p -> notify(messages, actor, p, passengerText(name(person), label), event.id));
            coaches(event).forEach(coach -> notify(messages, actor, coach,
                    coachText(name(person), label, passengers.size()), event.id));
        }
        notifications.send(messages);
    }

    /** Cars of these match days whose driver is not coming: flagged, or her response is «nicht dabei» (E-143). */
    public Set<UUID> declinedCars(Collection<UUID> eventIds) {
        if (eventIds.isEmpty()) {
            return Set.of();
        }
        @SuppressWarnings("unchecked")
        List<UUID> rows = em.createNativeQuery("""
                        select c.id from car c
                        left join response r on r.event_id = c.event_id and r.person_id = c.driver_id
                        where c.event_id in (:ids) and (c.driver_declined_at is not null or r.status = 'DECLINED')""")
                .setParameter("ids", eventIds).getResultList();
        return new HashSet<>(rows);
    }

    static String passengerText(String driver, String event) {
        return driver + " ist am " + event + " nicht dabei, hat aber noch das Auto eingetragen, in dem du mitfährst. "
                + "Schau in der Fahrerliste, wie du hinkommst.";
    }

    static String coachText(String driver, String event, int passengers) {
        return driver + " ist am " + event + " nicht dabei, hat aber ein Auto in der Fahrerliste eingetragen"
                + (passengers == 0 ? "." : passengers == 1 ? " (1 Person fährt mit)."
                : " (" + passengers + " Personen fahren mit).") + " Bitte die Fahrerliste anpassen.";
    }

    private Set<UUID> coaches(Event event) {
        List<UUID> teams = event.teams.stream().map(team -> team.id).toList();
        if (teams.isEmpty()) {
            return Set.of();
        }
        return new LinkedHashSet<>(em.createQuery("""
                        select distinct m.person.id from TeamMembership m
                        where m.season.id = :season and m.team.id in :teams
                        and m.teamRole = ch.stvbero.platform.core.team.TeamRole.COACH""", UUID.class)
                .setParameter("season", event.season.id).setParameter("teams", teams).getResultList());
    }

    private static String name(Person person) {
        return person.firstName + " " + person.lastName;
    }

    private static void notify(List<Message> messages, UUID actor, UUID recipient, String text, UUID eventId) {
        if (!recipient.equals(actor)) {
            messages.add(new Message(NotificationType.DRIVER_LIST_CHANGED, recipient, eventId, text));
        }
    }
}
