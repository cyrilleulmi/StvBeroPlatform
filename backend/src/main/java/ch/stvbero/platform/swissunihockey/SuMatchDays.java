package ch.stvbero.platform.swissunihockey;

import ch.stvbero.platform.attendance.event.Event;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.attendance.event.Location;
import ch.stvbero.platform.attendance.event.Match;
import ch.stvbero.platform.attendance.event.MatchSource;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.team.SuLink;
import ch.stvbero.platform.core.team.Team;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Imported match days of the sync: creating them, their key of day and hall, moving matches (SUH-04 to SUH-09). */
final class SuMatchDays {

    private SuMatchDays() {
    }

    /** A match that moves to another day or another hall. */
    record Move(Match match, SuMatch delivered, SyncRules.Key target) {
    }

    /**
     * Moves the matches of a match day that change to another day or another hall.
     * <p>
     * If no match stays on the previous day in the previous hall, the match day itself moves along and keeps
     * meeting point, notes, responses and call-up (SUH-06). It moves to where most of its matches go (on a tie,
     * to where the earliest match takes place), provided there is no other match day there yet. The remaining
     * matches join the match day at their target or a new one. This way a day and a hall always belong to at
     * most one match day (SUH-04).
     */
    static void move(Team team, Season season, Event matchDay, List<Move> list,
                                 Map<SyncRules.Key, Event> matchDays, Set<Event> createdMatchDays,
                                 Set<Event> toRecalculate, Counts counts) {
        Map<SyncRules.Key, List<Move>> byTarget = new LinkedHashMap<>();
        list.stream()
                .sorted(Comparator.comparing((Move move) -> move.delivered().startTime())
                        .thenComparing(move -> move.delivered().suMatchId()))
                .forEach(move -> byTarget.computeIfAbsent(move.target(), k -> new ArrayList<>()).add(move));

        SyncRules.Key matchDayTarget = null;
        boolean allMove = Match.count("event.id", matchDay.id) == list.size();
        if (allMove) {
            int most = 0;
            for (var entry : byTarget.entrySet()) {
                Event atTarget = matchDays.get(entry.getKey());
                if ((atTarget == null || atTarget == matchDay) && entry.getValue().size() > most) {
                    most = entry.getValue().size();
                    matchDayTarget = entry.getKey();
                }
            }
        }
        // Every target already has a match day: this one is left without matches (E-142)
        SyncRules.Key emptiedTowards = allMove && matchDayTarget == null ? mostMatches(byTarget) : null;
        if (matchDayTarget != null) {
            matchDays.remove(key(matchDay), matchDay);
            setLocation(matchDay, byTarget.get(matchDayTarget).get(0).delivered());
            matchDays.put(matchDayTarget, matchDay);
        }
        toRecalculate.add(matchDay);
        for (var entry : byTarget.entrySet()) {
            if (entry.getKey().equals(matchDayTarget)) {
                continue;
            }
            Event target = matchDays.get(entry.getKey());
            if (target == null) {
                target = newMatchDay(team, season, entry.getValue().get(0).delivered());
                createdMatchDays.add(target);
                matchDays.put(entry.getKey(), target);
            }
            for (Move move : entry.getValue()) {
                move.match().event = target;
            }
            toRecalculate.add(target);
            counts.affected.add(target.id);
            if (entry.getKey().equals(emptiedTowards)) {
                counts.emptied.put(matchDay, target);
            }
        }
    }

    /** Target with the most matches; on a tie the one of the earliest match (the map is sorted that way). */
    private static SyncRules.Key mostMatches(Map<SyncRules.Key, List<Move>> byTarget) {
        SyncRules.Key most = null;
        for (var entry : byTarget.entrySet()) {
            if (most == null || entry.getValue().size() > byTarget.get(most).size()) {
                most = entry.getKey();
            }
        }
        return most;
    }

    static final class Counts {
        int created;
        int changed;
        int missing;
        int unchanged;
        final Set<UUID> affected = new LinkedHashSet<>();
        /** Match days left without matches, with the match day most of them went to (E-142). */
        final Map<Event, Event> emptied = new LinkedHashMap<>();
    }

    static SyncRules.Key key(Event matchDay) {
        return SyncRules.Key.of(matchDay.start, matchDay.location == null ? null : matchDay.location.name);
    }

    static Event newMatchDay(Team team, Season season, SuMatch first) {
        Event matchDay = Event.create();
        matchDay.season = season;
        matchDay.type = EventType.MATCH_DAY;
        matchDay.title = SyncRules.TITLE;
        matchDay.start = first.startTime();
        matchDay.end = first.startTime().plus(Duration.ofMinutes(team.matchDurationMinutes));
        setLocation(matchDay, first);
        // The team usually meets at the same place (AUF-32); the time stays open until a coach sets it.
        matchDay.meetingPointLocation = team.meetingPointLocation;
        // New match days start with the defaults of the variant «swiss unihockey Spieltag» (VAR-09)
        ch.stvbero.platform.attendance.variant.EventVariant.<ch.stvbero.platform.attendance.variant.EventVariant>find(
                        "teamId = ?1 and kind = ?2", team.id, ch.stvbero.platform.attendance.variant.VariantKind.SU_MATCH_DAY)
                .firstResultOptional().ifPresent(variant -> {
                    matchDay.responseDeadlineHours = variant.responseDeadlineHours;
                    matchDay.attendanceCheck = variant.attendanceCheck;
                });
        matchDay.teams.add(team);
        matchDay.persist();
        return matchDay;
    }

    /** Venue from swiss unihockey, with a Google Maps link (SUH-07). */
    static void setLocation(Event matchDay, SuMatch suMatch) {
        Location location = new Location();
        location.name = SyncRules.truncate(suMatch.hall(), 120);
        location.address = suMatch.location() == null ? null : SyncRules.truncate(suMatch.location(), 200);
        location.mapsUrl = SyncRules.mapsUrl(suMatch);
        location.latitude = suMatch.latitude();
        location.longitude = suMatch.longitude();
        matchDay.location = location;
    }

    /**
     * End of an imported match day after the match duration of the team changed (TML-02): the last delivered start
     * plus the duration. Only while its start is still the one of the first match, i.e. nobody moved it by hand.
     */
    static void followDuration(Event matchDay, Duration matchDuration) {
        List<java.time.Instant> times = Match.of(matchDay.id).stream().filter(m -> !m.missingAtSu)
                .map(m -> m.startTime).toList();
        if (times.isEmpty()) {
            return;
        }
        SyncRules.Period period = SyncRules.period(times, matchDuration);
        if (period.start().equals(matchDay.start)) {
            matchDay.end = period.end();
        }
    }

    /**
     * The link delivered matches at its last sync (SUH-09). Not counted yet (before V33): for a single link, the
     * team still has imported matches that swiss unihockey delivered.
     */
    static boolean deliveredBefore(SuLink link, int links, Team team, Season season) {
        if (link.lastSyncMatches != null) {
            return link.lastSyncMatches > 0;
        }
        return links == 1 && Match.getEntityManager().createQuery("""
                        select count(s) from Match s join s.event t join t.teams tm
                        where s.source = :source and t.season.id = :season and tm.id = :team and s.missingAtSu = false""",
                        Long.class)
                .setParameter("source", MatchSource.SWISS_UNIHOCKEY).setParameter("season", season.id)
                .setParameter("team", team.id).getSingleResult() > 0;
    }
}
