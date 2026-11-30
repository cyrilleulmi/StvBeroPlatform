package ch.stvbero.platform.driver;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.attendance.event.Event;
import ch.stvbero.platform.attendance.event.EventRules;
import ch.stvbero.platform.attendance.event.EventStatus;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.attendance.variant.Variants;
import ch.stvbero.platform.attendance.event.Match;
import ch.stvbero.platform.core.team.TeamMembership;
import ch.stvbero.platform.core.team.TeamRole;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import ch.stvbero.platform.attendance.event.MatchDayTimes;

/**
 * Timeline of a match day (TML): everyone who may see the match day sees it; coaches of the team and admins take
 * over the suggested departure as meeting time. The driving time is the one of the driver list (DRV-05).
 */
@ApplicationScoped
public class TimelineService implements MatchDayTimes.Source {

    private static final org.jboss.logging.Logger LOG = org.jboss.logging.Logger.getLogger(TimelineService.class);

    static final String NO_SUGGESTION = "Für diesen Spieltag gibt es im Moment keinen Vorschlag für die Abfahrt.";

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    @Inject
    Routes routes;

    @Inject
    MatchDayRoutes matchDayRoutes;

    private record Context(Event event, boolean canEdit) {
    }

    /**
     * Departure and approximate return for the event list (TER-34): only from what is stored, the meeting time and a
     * route already calculated; never starts a calculation. Needs a transaction.
     */
    @Override
    public MatchDayTimes of(Event event) {
        if (event.type != EventType.MATCH_DAY || event.status == EventStatus.CANCELLED) {
            return MatchDayTimes.NONE;
        }
        TimelineRules.Plan plan = plan(event);
        if (event.meetingPointTimeAuto && autoApplies(event) && plan.suggestedDeparture() != null
                && !plan.suggestedDeparture().equals(event.meetingPointTime)) {
            // The automatic departure follows changed matches before anybody opens the match day again (TML-09)
            plan = plan(event, plan.suggestedDeparture());
        }
        Instant back = plan.items().stream().filter(item -> item.kind() == TimelineRules.Kind.RETURN)
                .map(TimelineRules.Item::start).findFirst().orElse(null);
        return new MatchDayTimes(plan.departure(), back);
    }

    /** The timeline. Calculates the route first if needed (DRV-05), outside of a transaction. */
    public TimelineDto get(CurrentUser user, UUID eventId) {
        ensureRoute(user, eventId);
        autoDeparture(eventId);
        return QuarkusTransaction.requiringNew().call(() -> dto(context(user, eventId)));
    }

    /**
     * Takes over the suggested departure as meeting time (TML-04): coaches of the team and admins, for a planned
     * match day that is not over.
     */
    public TimelineDto applySuggestion(CurrentUser user, UUID eventId) {
        ensureRoute(user, eventId);
        return QuarkusTransaction.requiringNew().call(() -> {
            Context c = context(user, eventId);
            if (!c.canEdit()) {
                throw DomainError.forbidden();
            }
            EventRules.checkChangeable(c.event().status, c.event().end, clock.now());
            c.event().season.checkWritable();
            TimelineRules.Plan plan = plan(c.event());
            if (plan.suggestedDeparture() == null) {
                throw DomainError.conflict("Kein Vorschlag", NO_SUGGESTION, "TML-04");
            }
            c.event().meetingPointTime = plan.suggestedDeparture();
            // With the automatic on, the time keeps following the suggestion from now on (TML-09)
            c.event().meetingPointTimeAuto = Variants.of(c.event()).autoDeparture;
            return dto(c);
        });
    }

    /**
     * Works out what the times of a match day need (TER-34, E-205): the route between its meeting point and its
     * venue if it was not calculated yet, also for a match day without the automatic departure, and then the
     * automatic departure. Outside of a transaction; never fails.
     *
     * @return whether a route was calculated or the meeting time set
     */
    public boolean prepare(UUID eventId) {
        boolean calculated = false;
        try {
            Optional<Place[]> places = QuarkusTransaction.requiringNew().call(() -> {
                Event event = Event.findById(eventId);
                return event != null && event.type == EventType.MATCH_DAY
                        && matchDayRoutes.toCalculate(event, clock.now())
                        ? Optional.of(matchDayRoutes.places(event)) : Optional.<Place[]>empty();
            });
            if (places.isPresent()) {
                routes.ensure(eventId, places.get()[0], places.get()[1]);
                calculated = true;
            }
        } catch (RuntimeException e) {
            LOG.debugf(e, "Route of event %s not calculated", eventId);
        }
        return autoDeparture(eventId) || calculated;
    }

    /**
     * Automatic departure (TML-09, VAR-08): while nobody has entered a meeting time by hand, the meeting time of a
     * match day is the suggested departure. Calculates the route first if needed. Never fails: without a route or
     * a first match the time simply stays as it is.
     *
     * @return whether the meeting time was set
     */
    public boolean autoDeparture(UUID eventId) {
        try {
            Optional<Place[]> places = QuarkusTransaction.requiringNew().call(() -> {
                Event event = Event.findById(eventId);
                return event != null && autoApplies(event)
                        ? Optional.of(matchDayRoutes.places(event)) : Optional.<Place[]>empty();
            });
            if (places.isEmpty()) {
                return false;
            }
            routes.ensure(eventId, places.get()[0], places.get()[1]);
            return QuarkusTransaction.requiringNew().call(() -> {
                Event event = Event.findById(eventId);
                if (event == null || !autoApplies(event)) {
                    return false;
                }
                Instant suggestion = plan(event).suggestedDeparture();
                if (suggestion == null || suggestion.equals(event.meetingPointTime)) {
                    return false;
                }
                event.meetingPointTime = suggestion;
                event.meetingPointTimeAuto = true;
                return true;
            });
        } catch (RuntimeException e) {
            LOG.debugf(e, "Automatic departure of event %s not set", eventId);
            return false;
        }
    }

    private boolean autoApplies(Event event) {
        return event.type == EventType.MATCH_DAY && event.status == EventStatus.PLANNED
                && event.end.isAfter(clock.now()) && !event.season.isArchived()
                && (event.meetingPointTime == null || event.meetingPointTimeAuto)
                && MatchDayRoutes.missing(event).isEmpty() && Variants.of(event).autoDeparture;
    }

    private void ensureRoute(CurrentUser user, UUID eventId) {
        Optional<Place[]> places = QuarkusTransaction.requiringNew().call(() -> {
            Context c = context(user, eventId);
            return MatchDayRoutes.missing(c.event()).isEmpty() && c.event().status != EventStatus.CANCELLED
                    ? Optional.of(matchDayRoutes.places(c.event())) : Optional.<Place[]>empty();
        });
        places.ifPresent(p -> routes.ensure(eventId, p[0], p[1]));
    }

    private Context context(CurrentUser user, UUID eventId) {
        Event event = Event.<Event>findByIdOptional(eventId)
                .orElseThrow(() -> DomainError.notFound("Diesen Termin gibt es nicht."));
        Set<TeamRole> mine = new HashSet<>();
        List<UUID> teams = event.teams.stream().map(team -> team.id).toList();
        if (!teams.isEmpty()) {
            TeamMembership.<TeamMembership>list("person.id = ?1 and season.id = ?2 and team.id in ?3",
                    user.personId(), event.season.id, teams).forEach(m -> mine.add(m.teamRole));
        }
        EventRules.checkCanView(user.allTeams(), mine);
        DriverRules.checkMatchDay(event.type);
        return new Context(event, EventRules.canEdit(user.allTeams(), mine));
    }

    private Duration drive(Event event) {
        return matchDayRoutes.current(event).map(Routes.Stored::effectiveDurationSeconds)
                .map(seconds -> Duration.ofMinutes(DriverRules.minutes(seconds))).orElse(null);
    }

    private TimelineRules.Plan plan(Event event) {
        return plan(event, event.meetingPointTime);
    }

    private TimelineRules.Plan plan(Event event, Instant meetingTime) {
        List<TimelineRules.MatchSlot> matches = Match.of(event.id).stream().filter(match -> !match.missingAtSu)
                .map(match -> new TimelineRules.MatchSlot(match.id, match.startTime, match.opponent, match.home))
                .toList();
        return TimelineRules.plan(matches, Duration.ofMinutes(matchDuration(event)),
                Duration.ofMinutes(arrivalLead(event)), meetingTime, drive(event));
    }

    private static int matchDuration(Event event) {
        return TimelineRules.longest(event.teams.stream().map(team -> team.matchDurationMinutes).toList(), 50);
    }

    private static int arrivalLead(Event event) {
        return TimelineRules.longest(event.teams.stream().map(team -> team.arrivalLeadMinutes).toList(), 70);
    }

    private TimelineDto dto(Context c) {
        Event event = c.event();
        TimelineRules.Plan plan = plan(event);
        Optional<Routes.Stored> route = matchDayRoutes.current(event);
        Duration drive = drive(event);
        List<TimelineDto.Hint> hints = new ArrayList<>();
        if (plan.items().isEmpty()) {
            hints.add(TimelineDto.Hint.NO_MATCHES);
        }
        if (event.meetingPointLocation == null || event.meetingPointLocation.isBlank()) {
            hints.add(TimelineDto.Hint.MEETING_POINT_MISSING);
        } else if (event.location == null || event.location.name == null) {
            hints.add(TimelineDto.Hint.VENUE_MISSING);
        } else if (drive == null && event.status != EventStatus.CANCELLED) {
            hints.add(TimelineRules.driveHint(route.map(Routes.Stored::status).orElse(null)));
        }
        if (plan.arrivesLate()) {
            hints.add(TimelineDto.Hint.ARRIVES_LATE);
        }
        Instant now = clock.now();
        boolean canApply = c.canEdit() && event.status == EventStatus.PLANNED && event.end.isAfter(now)
                && !event.season.isArchived() && plan.suggestedDeparture() != null
                && !plan.suggestedDeparture().equals(event.meetingPointTime);
        return new TimelineDto(event.id, event.status == EventStatus.CANCELLED, hints, time(plan.departure()),
                plan.departureSuggested(), event.meetingPointTime != null && event.meetingPointTimeAuto,
                time(plan.suggestedDeparture()), time(plan.arriveBy()),
                drive == null ? null : (int) drive.toMinutes(),
                route.map(Routes.Stored::distanceMeters).map(DriverRules::kilometres).orElse(null),
                matchDuration(event), arrivalLead(event), (int) TimelineRules.COOL_DOWN.toMinutes(), canApply,
                plan.items().stream().map(item -> new TimelineDto.Item(item.kind(), time(item.start()),
                        time(item.end()), item.minutes(), item.matchId(), item.opponent(), item.home())).toList());
    }

    private static OffsetDateTime time(Instant instant) {
        return instant == null ? null : instant.atZone(BackendClock.ZONE).toOffsetDateTime();
    }
}
