package ch.stvbero.platform.attendance.event;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.team.Team;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * The events of a series: creating them from the series, copying its details, removing or cancelling them (TER-05,
 * TER-07, TER-08) and telling people when a change of the series moves them (E-166). Shared by
 * {@link SeriesService} and {@link SeriesHorizon}.
 */
@ApplicationScoped
public class SeriesEvents {

    /**
     * How far ahead a change of the series notifies about moved events (E-166): further away, people see the new
     * time in the list before it matters.
     */
    static final Duration NOTIFY_AHEAD = Duration.ofDays(14);

    @Inject
    EntityManager em;

    @Inject
    EventNotifications notifications;

    /** The events of the series by their series date. */
    static List<Event> of(Series s) {
        return Event.list("series.id = ?1 order by seriesDate", s.id);
    }

    /** New event of the series on this day. */
    static Event create(Series s, LocalDate day) {
        Event event = Event.create();
        event.series = s;
        event.seriesDate = day;
        event.season = seasonFor(s.teams, day, s.season);
        copy(event, s, day);
        return event;
    }

    /**
     * The season an event of this day belongs to: the season the day falls into, if every team is part of it;
     * otherwise the given one. Who is in an event follows from the team memberships of its season (SAI-01), so an
     * event never belongs to a season its teams are not in.
     */
    static Season seasonFor(Collection<Team> teams, LocalDate day, Season otherwise) {
        Season season = EventService.seasonOn(day, otherwise);
        return teams.stream().allMatch(team -> team.belongsTo(season)) ? season : otherwise;
    }

    /** Copy the details of the series to the event. */
    static void copy(Event event, Series s, LocalDate day) {
        event.type = s.type.eventType();
        event.title = s.title;
        event.start = EventRules.instant(day, s.startTime);
        event.end = EventRules.instant(day, s.endTime);
        event.location = s.location == null ? null : Location.of(s.location.dto());
        event.responseDeadlineHours = s.responseDeadlineHours;
        event.attendanceCheck = s.attendanceCheck;
        PreTrainingRules.copy(event, s, day);
        event.teams.clear();
        event.teams.addAll(s.teams);
        event.optionalTeamIds.retainAll(s.optionalTeamIds);
        event.optionalTeamIds.addAll(s.optionalTeamIds);
    }

    /**
     * Copy the changed series to the event and tell its people if it moved (E-166): a new start notifies like a
     * rescheduled event, a new place and a changed pre-training like those of a single event (E-140), for events
     * in the next {@link #NOTIFY_AHEAD}.
     * The event is not marked «verschoben»: that stays for single events (TER-06, O-41).
     */
    void change(CurrentUser user, Event event, Series s, LocalDate day, Instant now) {
        Instant horizon = now.plus(NOTIFY_AHEAD);
        if (event.start.isAfter(horizon) && EventRules.instant(day, s.startTime).isAfter(horizon)) {
            copy(event, s, day);
            return;
        }
        Instant oldStart = event.start;
        String oldPlace = event.location == null ? null : event.location.name;
        String oldLabel = EventNotifications.label(event);
        PreTrainingRules.Moment oldPreTraining = PreTrainingRules.of(event);
        List<UUID> previousMembers = EventNotifications.members(event);
        copy(event, s, day);
        // The same message as for a single changed event: new start, new place or new pre-training (E-140)
        notifications.updated(user, event,
                new EventNotifications.Before(oldStart, oldPlace, oldLabel, oldPreTraining, previousMembers));
    }

    /** Someone has responded by hand; declines set by an absence do not count (ABS-04). */
    boolean hasResponses(Event event) {
        return ((Number) em.createNativeQuery("select count(*) from response where event_id = ?1 and absence_id is null")
                .setParameter(1, event.id).getSingleResult()).longValue() > 0;
    }

    /**
     * Remove the event or, if someone has already responded, cancel it (TER-07, docs/states.md). A cancellation
     * notifies all members of the participating teams (BEN-07).
     */
    void drop(CurrentUser user, Event event, String reason) {
        switch (EventRules.onException(hasResponses(event))) {
            case REMOVE -> event.delete();
            case CANCEL -> {
                event.status = EventStatus.CANCELLED;
                event.cancellationReason = reason;
                notifications.cancelled(user, event);
            }
        }
    }

    /**
     * Holidays and ending only take events away, so they stay possible for a series that still runs although its
     * season is archived, because not all its teams were taken over into the new one (E-161); otherwise 409 as
     * for every change in the archive (SAI-02).
     */
    static void checkMayShrink(Series s, Instant now) {
        if (s.season.isArchived() && !runs(s, now)) {
            s.season.checkWritable();
        }
    }

    /** The series has a planned event ahead. */
    static boolean runs(Series s, Instant now) {
        return Event.count("series.id = ?1 and status = ?2 and start > ?3", s.id, EventStatus.PLANNED, now) > 0;
    }
}
