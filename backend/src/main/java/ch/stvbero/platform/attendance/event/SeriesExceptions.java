package ch.stvbero.platform.attendance.event;

import ch.stvbero.platform.attendance.absence.AbsenceService;
import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Series exceptions, e.g. holidays (TER-07): what one would do, entering one and, for admins, removing one entered by
 * mistake (RR-08, E-167).
 */
@ApplicationScoped
public class SeriesExceptions {

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    @Inject
    SeriesEvents seriesEvents;

    @Inject
    AbsenceService absences;

    /** Which upcoming events the exception would remove or cancel; changes nothing (TER-07, E-167). */
    @Transactional
    public SeriesPlanDto.Preview preview(CurrentUser user, UUID seriesId, SeriesExceptionDto input) {
        Series s = checked(user, seriesId, input);
        List<Event> gone = affected(s, new EventRules.Period(input.startDate(), input.endDate()));
        int cancelled = (int) gone.stream().filter(seriesEvents::hasResponses).count();
        return new SeriesPlanDto.Preview(0, 0, gone.size() - cancelled, cancelled, 0,
                gone.isEmpty() ? null : EventRules.date(gone.get(0).start));
    }

    /**
     * Exclude a period, e.g. holidays (TER-07). Future planned events of the series in this period are
     * removed; if they already have responses, they are cancelled with the reason of the exception.
     */
    @Transactional
    public SeriesDto create(CurrentUser user, UUID seriesId, SeriesExceptionDto input) {
        Series s = checked(user, seriesId, input);
        SeriesException exception = new SeriesException();
        exception.id = UUID.randomUUID();
        exception.series = s;
        exception.startDate = input.startDate();
        exception.endDate = input.endDate();
        exception.reason = input.reason().strip();
        s.exceptions.add(exception);
        for (Event event : affected(s, new EventRules.Period(exception.startDate, exception.endDate))) {
            seriesEvents.drop(user, event, exception.reason);
        }
        return SeriesDto.of(s, user);
    }

    /**
     * Remove an exception entered by mistake, admins only (RR-08, E-167). The days of its period that are still ahead,
     * up to which the series has its events, and have no event get one again; a day in another exception stays free.
     * Events cancelled because of the exception stay cancelled. Nobody is notified: the new events appear like any
     * new event of the series.
     */
    @Transactional
    public SeriesDto delete(CurrentUser user, UUID seriesId, UUID exceptionId) {
        user.checkAdmin();
        Series s = Series.<Series>findByIdOptional(seriesId)
                .orElseThrow(() -> DomainError.notFound("Diese Serie gibt es nicht."));
        SeriesException exception = s.exceptions.stream().filter(e -> e.id.equals(exceptionId)).findFirst()
                .orElseThrow(() -> DomainError.notFound("Diese Ausnahme gibt es nicht."));
        Instant now = clock.now();
        SeriesEvents.checkMayShrink(s, now);
        s.exceptions.remove(exception);
        Set<LocalDate> existing = new HashSet<>();
        SeriesEvents.of(s).forEach(event -> existing.add(event.seriesDate));
        LocalDate until = s.generatedUntil == null ? exception.endDate : min(exception.endDate, s.generatedUntil);
        LocalDate from = s.validFrom.isAfter(exception.startDate) ? s.validFrom : exception.startDate;
        List<UUID> created = new ArrayList<>();
        if (!until.isBefore(from)) {
            for (LocalDate day : EventRules.dates(s.weekday.day, from, until, s.exceptionPeriods())) {
                if (!existing.contains(day) && EventRules.instant(day, s.startTime).isAfter(now)) {
                    Event event = SeriesEvents.create(s, day);
                    event.persist();
                    created.add(event.id);
                }
            }
        }
        if (!created.isEmpty()) {
            em.flush();
            // Practices in the time of an absence are declined by themselves (ABS-04)
            absences.applyForEvents(created);
        }
        return SeriesDto.of(s, user);
    }

    private Series checked(CurrentUser user, UUID seriesId, SeriesExceptionDto input) {
        Series s = Series.<Series>findByIdOptional(seriesId)
                .orElseThrow(() -> DomainError.notFound("Diese Serie gibt es nicht."));
        EventRules.checkCanCreate(user.allTeams(), EventService.teamRoles(user, s.teams, s.season));
        EventRules.checkException(input.startDate(), input.endDate());
        SeriesEvents.checkMayShrink(s, clock.now());
        return s;
    }

    /** The planned upcoming events of the series in the period. */
    private List<Event> affected(Series s, EventRules.Period period) {
        Instant now = clock.now();
        return SeriesEvents.of(s).stream()
                .filter(event -> event.status == EventStatus.PLANNED && event.start.isAfter(now)
                        && period.contains(EventRules.date(event.start)))
                .toList();
    }

    private static LocalDate min(LocalDate a, LocalDate b) {
        return a.isBefore(b) ? a : b;
    }
}
