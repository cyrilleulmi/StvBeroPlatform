package ch.stvbero.platform.attendance.event;

import ch.stvbero.platform.attendance.absence.AbsenceService;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.season.SeasonListener;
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
 * Keeps every series one year ahead (TER-22) and carries series that still run into the new current season
 * (E-161): a series does not end with its season.
 */
@ApplicationScoped
public class SeriesHorizon implements SeasonListener {

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    @Inject
    AbsenceService absences;

    /** A new season is the current one: series that still run move into it, and their events are created. */
    @Override
    public void activated(Season current) {
        extend();
    }

    /**
     * Creates the events that are missing so every series has them one year ahead (TER-22): the days after
     * {@link Series#generatedUntil} up to its end, at most one year from today. Days that were already created and
     * then removed (holidays, a change) do not come back. Upcoming events that were created before their season
     * existed move into it. Returns the number of new events.
     */
    @Transactional
    public int extend() {
        LocalDate today = clock.now().atZone(BackendClock.ZONE).toLocalDate();
        Instant now = clock.now();
        moveIntoCurrentSeason();
        // Events created before their season existed belong to the season of the series. Once the season is there
        // with the teams, the upcoming ones move into it: its team memberships count from then on (SAI-01)
        for (Event event : Event.<Event>list("series is not null and status = ?1 and start > ?2", EventStatus.PLANNED, now)) {
            LocalDate day = EventRules.date(event.start);
            boolean inItsSeason = !event.season.startDate.isAfter(day) && !event.season.endDate.isBefore(day);
            if (!inItsSeason) {
                event.season = SeriesEvents.seasonFor(event.teams, day, event.season);
            }
        }
        // Also series of an earlier season: a series does not end with its season (TER-22); its new events belong
        // to the season of their day
        int created = 0;
        List<UUID> newEvents = new ArrayList<>();
        List<Series> open = Series.list(
                "validUntil is null or generatedUntil is null or generatedUntil < validUntil");
        for (Series s : open) {
            LocalDate cap = EventRules.seriesCap(s.validUntil, today);
            LocalDate after = s.generatedUntil;
            if (after != null && !after.isBefore(cap)) {
                continue;
            }
            Set<LocalDate> existing = new HashSet<>();
            for (Event event : SeriesEvents.of(s)) {
                existing.add(event.seriesDate);
            }
            for (LocalDate day : EventRules.dates(s.weekday.day, s.validFrom, cap, s.exceptionPeriods())) {
                if ((after == null || day.isAfter(after)) && !existing.contains(day)
                        && EventRules.instant(day, s.startTime).isAfter(now)) {
                    Event event = SeriesEvents.create(s, day);
                    event.persist();
                    newEvents.add(event.id);
                    created++;
                }
            }
            s.generatedUntil = cap;
        }
        if (!newEvents.isEmpty()) {
            em.flush();
            // Practices in the time of an absence are declined by themselves (ABS-04)
            absences.applyForEvents(newEvents);
        }
        return created;
    }

    /**
     * A series of an archived season that still runs into the current one moves into it (E-161), if all its teams
     * are part of it: from then on it is listed, changed, ended and given holidays there, with the team memberships
     * of the current season. Its past events stay where they are. A series with a team that was not taken over
     * stays in its season.
     */
    private void moveIntoCurrentSeason() {
        Season current = Season.current().orElse(null);
        if (current == null) {
            return;
        }
        List<Series> earlier = Series.list("season.startDate < ?1 and (validUntil is null or validUntil >= ?1)",
                current.startDate);
        for (Series s : earlier) {
            if (s.teams.stream().allMatch(team -> team.belongsTo(current))) {
                s.season = current;
            }
        }
    }
}
