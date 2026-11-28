package ch.stvbero.platform.attendance.event;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.team.Team;
import ch.stvbero.platform.core.clock.BackendClock;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Series: once created, they create the events in their validity period, one year ahead at most; the next ones are
 * created as time goes on (TER-05, TER-22). A series may run without an end (TER-23). Changes apply to future
 * events (TER-08), series exceptions exclude periods (TER-07). Permissions as for events (TER-11, RR-06).
 */
@ApplicationScoped
public class SeriesService {

    /** Reason used to cancel an event that no longer fits the series after a change. */
    static final String REASON_SERIES_CHANGED = "Serie geändert";

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    @Inject
    ch.stvbero.platform.attendance.absence.AbsenceService absences;

    @Inject
    SeriesEvents seriesEvents;

    /** Create a series and its future events (TER-05). */
    @Transactional
    public SeriesDto create(CurrentUser user, SeriesInput input) {
        Set<Team> teams = EventService.teams(input.teamIds());
        Season season = EventService.seasonOn(input.validFrom(), null);
        EventRules.checkCanCreate(user.allTeams(), EventService.teamRoles(user, teams, season));
        checkInput(input, teams, season);
        Series s = new Series();
        s.id = UUID.randomUUID();
        s.season = season;
        apply(s, input, teams);
        VariantDefaults.fill(s, input.responseDeadlineHours(), input.attendanceCheck());
        s.generatedUntil = cap(s);
        s.persist();
        Instant now = clock.now();
        for (LocalDate day : dates(s)) {
            if (EventRules.instant(day, s.startTime).isAfter(now)) {
                SeriesEvents.create(s, day).persist();
            }
        }
        // Practices in the time of an absence are declined by themselves (ABS-04)
        absences.applyForEvents(SeriesEvents.of(s).stream().map(event -> event.id).toList());
        return SeriesDto.of(s, user);
    }

    public SeriesDto get(CurrentUser user, UUID seriesId) {
        Series s = find(seriesId);
        EventRules.checkCanView(user.allTeams(), EventService.teamRoles(user, s.teams, s.season));
        return SeriesDto.of(s, user);
    }

    /**
     * Change a series (TER-08). Future events take over the new details, responses are kept. Individually
     * changed and cancelled events stay as they are (TER-06). Events that no longer fit the series are removed,
     * or cancelled if someone has already responded.
     */
    @Transactional
    public SeriesDto update(CurrentUser user, UUID seriesId, SeriesInput input) {
        Series s = find(seriesId);
        EventRules.checkCanCreate(user.allTeams(), EventService.teamRoles(user, s.teams, s.season));
        checkNotLeftBehind(s);
        Set<Team> teams = EventService.teams(input.teamIds());
        EventRules.checkCanCreate(user.allTeams(), EventService.teamRoles(user, teams, s.season));
        checkInput(input, teams, s.season);
        Weekday before = s.weekday;
        apply(s, input, teams);
        s.generatedUntil = cap(s);
        // Where the practice went, for those whose event is cancelled because of another weekday (E-166)
        String reason = before == s.weekday ? REASON_SERIES_CHANGED : REASON_SERIES_CHANGED + ", neu jeweils am "
                + s.weekday.german + " um " + EventRules.time(s.startTime);

        Instant now = clock.now();
        Map<LocalDate, Event> all = new HashMap<>();
        Map<LocalDate, EventRules.Existing> future = new HashMap<>();
        for (Event event : SeriesEvents.of(s)) {
            all.put(event.seriesDate, event);
            if (EventRules.followsSeriesChange(event.start, event.seriesDate, s.startTime, now)) {
                future.put(event.seriesDate, new EventRules.Existing(event.status == EventStatus.PLANNED, event.individuallyChanged));
            }
        }
        List<LocalDate> target = dates(s).stream()
                .filter(day -> EventRules.instant(day, s.startTime).isAfter(now))
                .filter(day -> !all.containsKey(day) || future.containsKey(day))
                .toList();
        EventRules.SeriesSync sync = EventRules.syncSeries(future, target);
        for (LocalDate day : sync.apply()) {
            seriesEvents.change(user, all.get(day), s, day, now);
        }
        for (LocalDate day : sync.drop()) {
            seriesEvents.drop(user, all.get(day), reason);
        }
        em.flush();
        for (LocalDate day : sync.create()) {
            SeriesEvents.create(s, day).persist();
        }
        em.flush();
        absences.applyForEvents(SeriesEvents.of(s).stream().map(event -> event.id).toList());
        return SeriesDto.of(s, user);
    }

    /**
     * Exclude a period, e.g. holidays (TER-07). Future planned events of the series in this period are
     * removed; if they already have responses, they are cancelled with the reason of the exception.
     */
    @Transactional
    public SeriesDto createException(CurrentUser user, UUID seriesId, SeriesExceptionDto input) {
        Series s = find(seriesId);
        EventRules.checkCanCreate(user.allTeams(), EventService.teamRoles(user, s.teams, s.season));
        EventRules.checkException(input.startDate(), input.endDate());
        SeriesEvents.checkMayShrink(s, clock.now());
        SeriesException exception = new SeriesException();
        exception.id = UUID.randomUUID();
        exception.series = s;
        exception.startDate = input.startDate();
        exception.endDate = input.endDate();
        exception.reason = input.reason().strip();
        s.exceptions.add(exception);

        Instant now = clock.now();
        EventRules.Period period = new EventRules.Period(exception.startDate, exception.endDate);
        for (Event event : SeriesEvents.of(s)) {
            if (event.status == EventStatus.PLANNED && event.start.isAfter(now)
                    && period.contains(EventRules.date(event.start))) {
                seriesEvents.drop(user, event, exception.reason);
            }
        }
        return SeriesDto.of(s, user);
    }

    // ------------------------------------------------------------------ Reworking (TER-18 to TER-20)

    /** Reason used to cancel an event when its series is ended. */
    static final String REASON_SERIES_ENDED = "Serie beendet";

    /**
     * The series of a team in a season, with their upcoming events (TER-18): series that still run first, then by
     * weekday and start. Everyone who may see the team. A series belongs to the season it is in and to every season
     * it has events in; the current season also lists series that stayed in an earlier one and still run (E-161).
     */
    @Transactional
    public List<SeriesPlanDto.Overview> ofTeam(CurrentUser user, UUID teamId, UUID seasonId) {
        Team team = Team.<Team>findByIdOptional(teamId)
                .orElseThrow(() -> DomainError.notFound("Dieses Team gibt es nicht."));
        Season season = Season.orCurrent(seasonId);
        EventRules.checkCanView(user.allTeams(), EventService.teamRoles(user, Set.of(team), season));
        Instant now = clock.now();
        String query = """
                select distinct s from Series s join s.teams t where t.id = ?1 and (s.season.id = ?2
                or exists (select e.id from Event e where e.series = s and e.season.id = ?2)
                or (s.season.startDate < ?5
                    and exists (select e.id from Event e where e.series = s and e.status = ?3 and e.start > ?4)))""";
        // Running series of an earlier season only count for the current one
        List<Series> list = Series.list(query, team.id, season.id, EventStatus.PLANNED,
                season.current ? now : EventRules.instant(LocalDate.of(9999, 1, 1), java.time.LocalTime.MIDNIGHT),
                season.startDate);
        return list.stream()
                .map(s -> {
                    List<Event> upcoming = SeriesEvents.of(s).stream()
                            .filter(e -> e.start.isAfter(now) && e.status != EventStatus.CANCELLED).toList();
                    boolean canEdit = (!s.season.isArchived() || !upcoming.isEmpty())
                            && EventRules.canEdit(user.allTeams(), EventService.teamRoles(user, s.teams, s.season));
                    return new SeriesPlanDto.Overview(SeriesDto.of(s, user), upcoming.size(),
                            upcoming.isEmpty() ? null : upcoming.get(0).start.atZone(BackendClock.ZONE).toOffsetDateTime(),
                            canEdit);
                })
                .sorted(java.util.Comparator.comparing((SeriesPlanDto.Overview o) -> o.upcoming() == 0)
                        .thenComparing(o -> o.series().weekday())
                        .thenComparing(o -> o.series().startTime()))
                .toList();
    }

    /** What {@link #update} would do to the upcoming events; changes nothing (TER-19). */
    @Transactional
    public SeriesPlanDto.Preview preview(CurrentUser user, UUID seriesId, SeriesInput input) {
        Series s = find(seriesId);
        EventRules.checkCanCreate(user.allTeams(), EventService.teamRoles(user, s.teams, s.season));
        checkNotLeftBehind(s);
        Set<Team> teams = EventService.teams(input.teamIds());
        checkInput(input, teams, s.season);
        Instant now = clock.now();
        Map<LocalDate, Event> all = new HashMap<>();
        Map<LocalDate, EventRules.Existing> future = new HashMap<>();
        int kept = 0;
        java.time.LocalTime start = EventRules.time(input.startTime());
        for (Event event : SeriesEvents.of(s)) {
            all.put(event.seriesDate, event);
            if (event.start.isAfter(now) && !EventRules.followsSeriesChange(event.start, event.seriesDate, start, now)) {
                kept++;
            } else if (event.start.isAfter(now)) {
                boolean planned = event.status == EventStatus.PLANNED;
                future.put(event.seriesDate, new EventRules.Existing(planned, event.individuallyChanged));
                if (!planned || event.individuallyChanged) {
                    kept++;
                }
            }
        }
        List<LocalDate> target = EventRules.dates(input.weekday().day, input.validFrom(),
                        EventRules.seriesCap(input.validUntil(), today()), s.exceptionPeriods()).stream()
                .filter(day -> EventRules.instant(day, start).isAfter(now))
                .filter(day -> !all.containsKey(day) || future.containsKey(day))
                .toList();
        EventRules.SeriesSync sync = EventRules.syncSeries(future, target);
        int adjusted = (int) sync.apply().stream().filter(day -> changes(all.get(day), s, input, teams, day)).count();
        int cancelled = (int) sync.drop().stream().filter(day -> seriesEvents.hasResponses(all.get(day))).count();
        java.util.TreeSet<LocalDate> touched = new java.util.TreeSet<>(sync.create());
        touched.addAll(sync.drop());
        sync.apply().stream().filter(day -> changes(all.get(day), s, input, teams, day)).forEach(touched::add);
        return new SeriesPlanDto.Preview(adjusted, sync.create().size(), sync.drop().size() - cancelled, cancelled,
                kept, touched.isEmpty() ? null : touched.first());
    }

    /** What {@link #end} would do; changes nothing (TER-20). */
    @Transactional
    public SeriesPlanDto.Preview previewEnd(CurrentUser user, UUID seriesId, LocalDate from) {
        Series s = find(seriesId);
        EventRules.checkCanCreate(user.allTeams(), EventService.teamRoles(user, s.teams, s.season));
        List<Event> gone = ending(s, from);
        int cancelled = (int) gone.stream().filter(seriesEvents::hasResponses).count();
        return new SeriesPlanDto.Preview(0, 0, gone.size() - cancelled, cancelled, 0,
                gone.isEmpty() ? null : gone.get(0).seriesDate);
    }

    /**
     * Ends a series from a day on (TER-20): its upcoming events from that day on are removed, or cancelled («Serie
     * beendet») if someone has responded; also events changed by hand. Past events stay. The series keeps its
     * history and ends the day before.
     */
    @Transactional
    public SeriesDto end(CurrentUser user, UUID seriesId, LocalDate from) {
        Series s = find(seriesId);
        EventRules.checkCanCreate(user.allTeams(), EventService.teamRoles(user, s.teams, s.season));
        SeriesEvents.checkMayShrink(s, clock.now());
        for (Event event : ending(s, from)) {
            seriesEvents.drop(user, event, REASON_SERIES_ENDED);
        }
        LocalDate until = from.minusDays(1);
        if (!until.isBefore(s.validFrom)) {
            // Never longer than before; a series without an end gets one (TER-20, TER-23)
            if (s.validUntil == null || until.isBefore(s.validUntil)) {
                s.validUntil = until;
            }
            if (s.generatedUntil == null || s.generatedUntil.isAfter(s.validUntil)) {
                s.generatedUntil = s.validUntil;
            }
            return SeriesDto.of(s, user);
        }
        // Ended before it began: no day of the series is left. The shortest period plus an exception on its
        // only day keep the series valid without any date
        s.validUntil = s.validFrom;
        s.generatedUntil = s.validFrom;
        SeriesException none = new SeriesException();
        none.id = UUID.randomUUID();
        none.series = s;
        none.startDate = s.validFrom;
        none.endDate = s.validFrom;
        none.reason = REASON_SERIES_ENDED;
        s.exceptions.add(none);
        return SeriesDto.of(s, user);
    }

    /** Upcoming events of the series on or after {@code from} that are still planned. */
    private List<Event> ending(Series s, LocalDate from) {
        Instant now = clock.now();
        return SeriesEvents.of(s).stream()
                .filter(e -> e.status == EventStatus.PLANNED && e.start.isAfter(now)
                        && !EventRules.date(e.start).isBefore(from))
                .toList();
    }

    /** The event would look different after the change. */
    private static boolean changes(Event event, Series s, SeriesInput input, Set<Team> teams, LocalDate day) {
        if (event == null) {
            return true;
        }
        Location location = Location.of(input.location());
        return !event.start.equals(EventRules.instant(day, EventRules.time(input.startTime())))
                || !event.end.equals(EventRules.instant(day, EventRules.time(input.endTime())))
                || !java.util.Objects.equals(event.title, input.title().strip())
                || !java.util.Objects.equals(event.location == null ? null : event.location.dto(),
                        location == null ? null : location.dto())
                || !event.teams.equals(teams)
                || event.responseDeadlineHours != EventRules.responseDeadline(input.responseDeadlineHours())
                || (input.attendanceCheck() != null && event.attendanceCheck != input.attendanceCheck())
                || PreTrainingRules.differs(event, input, day);
    }

    /**
     * A series that stayed in an archived season, because not all its teams were taken over into the current one,
     * is not changed any more: it can be ended and given holidays (E-161).
     */
    private static void checkNotLeftBehind(Series s) {
        if (s.season.isArchived()) {
            throw DomainError.conflict("Serie einer früheren Saison", "Diese Serie gehört zur Saison " + s.season.name
                    + ", weil nicht alle ihre Teams in die aktuelle Saison übernommen wurden. Beende sie und lege sie"
                    + " in der aktuellen Saison neu an.", "TER-22");
        }
    }

    private static Series find(UUID id) {
        return Series.<Series>findByIdOptional(id)
                .orElseThrow(() -> DomainError.notFound("Diese Serie gibt es nicht."));
    }

    /** The days of the series up to its end, at most one year from today (TER-22). */
    private List<LocalDate> dates(Series s) {
        return EventRules.dates(s.weekday.day, s.validFrom, cap(s), s.exceptionPeriods());
    }

    private LocalDate cap(Series s) {
        return EventRules.seriesCap(s.validUntil, today());
    }

    private LocalDate today() {
        return clock.now().atZone(BackendClock.ZONE).toLocalDate();
    }

    private static void checkInput(SeriesInput input, Set<Team> teams, Season season) {
        EventRules.checkSeries(EventRules.time(input.startTime()), EventRules.time(input.endTime()),
                input.validFrom(), input.validUntil());
        PreTrainingRules.checkSeries(input.type(), input.preTraining(), EventRules.time(input.startTime()));
        EventService.checkTeamsInSeason(teams, season);
    }

    private static void apply(Series s, SeriesInput input, Set<Team> teams) {
        s.type = input.type();
        s.title = input.title().strip();
        s.weekday = input.weekday();
        s.startTime = EventRules.time(input.startTime());
        s.endTime = EventRules.time(input.endTime());
        s.validFrom = input.validFrom();
        s.validUntil = input.validUntil();
        s.location = Location.of(input.location());
        s.responseDeadlineHours = EventRules.responseDeadline(input.responseDeadlineHours());
        PreTrainingRules.set(s, PreTrainingRules.checkSeries(input.type(), input.preTraining(), s.startTime));
        if (input.attendanceCheck() != null) {
            s.attendanceCheck = input.attendanceCheck();
        }
        s.teams.clear();
        s.teams.addAll(teams);
        List<UUID> optional = Participation.check(teams.stream().map(team -> team.id).toList(), input.optionalTeamIds());
        s.optionalTeamIds.retainAll(optional);
        s.optionalTeamIds.addAll(optional);
    }
}
