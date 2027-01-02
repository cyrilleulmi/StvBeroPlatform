package ch.stvbero.platform.swissunihockey;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.notification.NotificationType;
import ch.stvbero.platform.notification.Notifications;
import ch.stvbero.platform.notification.Message;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.team.SuLink;
import ch.stvbero.platform.core.team.Team;
import ch.stvbero.platform.core.team.TeamSeason;
import ch.stvbero.platform.attendance.event.MatchSource;
import ch.stvbero.platform.attendance.event.Match;
import ch.stvbero.platform.attendance.event.Event;
import ch.stvbero.platform.attendance.event.EventNotifications;
import ch.stvbero.platform.attendance.event.EventRules;
import ch.stvbero.platform.attendance.event.EventStatus;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.store.MatchLists;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import org.jboss.logging.Logger;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Sync of the matches of a team with swiss unihockey (SUH-03 to SUH-10).
 * <ul>
 *   <li>New matches become match days: the same day and the same hall give one match day (SUH-04).</li>
 *   <li>Changed matches are applied. Meeting point, notes, responses and call-up stay (SUH-05, SUH-06);
 *       the team is notified (BEN-06).</li>
 *   <li>Matches that swiss unihockey no longer delivers are marked, not deleted. Changed and missing matches
 *       show a warning to coaches and admins (SUH-12).</li>
 *   <li>A team can have several links in a season; the sync takes the matches of all of them (SUH-11).</li>
 *   <li>Match days and matches entered by hand stay untouched (SUH-10).</li>
 *   <li>If swiss unihockey is not reachable, nothing changes (502, SUH-09).</li>
 * </ul>
 */
@ApplicationScoped
public class SuSync {

    private static final Logger LOG = Logger.getLogger(SuSync.class);

    public static final String UNAVAILABLE = "swiss unihockey ist im Moment nicht erreichbar. Es wurde nichts "
            + "geändert. Der nächste Abgleich versucht es wieder.";

    /** What the app says about a failed sync on the links (SUH-13). */
    public static final String FAILED = "swiss unihockey war nicht erreichbar oder hat unerwartete Daten geliefert.";

    @Inject
    MatchLists lists;

    @Inject
    Notifications notifications;

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    @Inject
    jakarta.enterprise.inject.Instance<ch.stvbero.platform.attendance.event.MatchDayTravel> travel;

    // ------------------------------------------------------------------ Sync

    /** Triggers the sync by hand (coach, admin; E-84). */
    @Transactional
    public SyncResultDto sync(CurrentUser user, UUID teamId) {
        user.checkAllTeams();
        return sync(teamId);
    }

    /**
     * Syncs one team in the current season with all its links (SUH-11). Also used by the background (SUH-19). If swiss
     * unihockey fails for one link, nothing changes for the team (502, SUH-09); the failure is noted on the links
     * (SUH-13).
     */
    @Transactional
    public SyncResultDto sync(UUID teamId) {
        return sync(teamId, Duration.ZERO);
    }

    /** @param age a match list that is not older than this is not asked for again (SUH-19) */
    @Transactional
    public SyncResultDto sync(UUID teamId, Duration age) {
        Team team = find(teamId);
        Season season = Season.currentOrFail();
        List<SuLink> links = SuLink.of(team.id, season.id);
        if (links.isEmpty()) {
            throw DomainError.conflict("Nicht verknüpft",
                    "«" + name(team) + "» ist nicht mit swiss unihockey verknüpft.", "SUH-02");
        }
        if (!team.belongsTo(season)) {
            throw DomainError.conflict("Nicht in der aktuellen Saison",
                    "«" + name(team) + "» gehört nicht zur Saison " + season.name + ".", "SUH-03");
        }
        // Two syncs of the same team run one after the other, never at the same time.
        em.lock(team, LockModeType.PESSIMISTIC_WRITE);
        Instant now = clock.now();
        List<SuMatch> delivered = new ArrayList<>();
        // Which name the own team has in the matches of each link (it can differ per link)
        Map<Integer, String> ownTeams = new HashMap<>();
        // How many matches each link delivered, to recognise an empty answer next time (SUH-09)
        Map<UUID, Integer> perLink = new HashMap<>();
        try {
            for (SuLink link : links) {
                List<SuMatch> matches = lists.get(link.suTeamId, season.startDate.getYear(), age);
                if (matches.isEmpty() && SuMatchDays.deliveredBefore(link, links.size(), team, season)) {
                    // An empty answer where there were matches: not every match cancelled at once
                    throw new SuUnavailable("Unexpected response from swiss unihockey: no matches at all");
                }
                perLink.put(link.id, matches.size());
                String own = SyncRules.ownTeam(matches, team.nameIn(season));
                for (SuMatch match : matches) {
                    if (!ownTeams.containsKey(match.suMatchId())) {
                        ownTeams.put(match.suMatchId(), own);
                        delivered.add(match);
                    }
                }
            }
        } catch (SuUnavailable e) {
            LOG.warnf("swiss unihockey sync for team %s failed: %s", team.id, e.getMessage());
            List<UUID> ids = links.stream().map(link -> link.id).toList();
            QuarkusTransaction.requiringNew().run(() -> SuLink.update(
                    "lastSyncAt = ?1, lastSyncOk = false, lastSyncError = ?2 where id in ?3", now, FAILED, ids));
            throw new DomainError(502, "swiss unihockey nicht erreichbar", UNAVAILABLE, "SUH-09");
        }
        SyncResultDto result = apply(team, season, delivered, ownTeams);
        for (SuLink link : links) {
            link.lastSyncAt = now;
            link.lastSyncOk = true;
            link.lastSyncError = null;
            link.lastSyncMatches = perLink.get(link.id);
        }
        return result;
    }

    /**
     * After a sync in the background was committed: the match days it created or changed get their route (E-205), so
     * that lists show their departure before anybody opens them, and the stored automatic departure follows their
     * matches (TML-09), e.g. for the calendar. Never fails.
     */
    public void refreshDepartures(SyncResultDto result) {
        if (travel.isResolvable()) {
            result.affectedEvents().forEach(id -> travel.get().prepare(id));
        }
    }

    /** IDs of the linked teams of the current season, for the background. */
    @Transactional
    public List<UUID> linkedTeams() {
        return em.createQuery("""
                        select ts.team.id from TeamSeason ts
                        where ts.season.current = true and exists (
                            select l.id from SuLink l where l.team.id = ts.team.id and l.season.id = ts.season.id)
                        order by ts.name, ts.team.id""", UUID.class)
                .getResultList();
    }

    private SyncResultDto apply(Team team, Season season, List<SuMatch> delivered, Map<Integer, String> ownTeams) {
        Instant now = clock.now();
        Duration matchDuration = Duration.ofMinutes(team.matchDurationMinutes);
        Map<Integer, SuMatch> byId = new LinkedHashMap<>();
        delivered.stream().filter(m -> SyncRules.inSeason(m.startTime(), season.startDate, season.endDate))
                .forEach(m -> byId.put(m.suMatchId(), m));

        List<Match> previous = em.createQuery("""
                        select s from Match s join s.event t join t.teams tm
                        where s.source = :source and t.season.id = :season and tm.id = :team
                        order by s.startTime, s.id""", Match.class)
                .setParameter("source", MatchSource.SWISS_UNIHOCKEY).setParameter("season", season.id)
                .setParameter("team", team.id).getResultList();
        Map<Integer, Match> existing = new LinkedHashMap<>();
        previous.forEach(m -> existing.put(m.suMatchId, m));
        Set<Integer> ofOtherTeams = ofOtherTeams(byId.keySet(), existing.keySet());

        // Existing imported match days by day and hall, so that new matches can join them (SUH-04)
        Map<SyncRules.Key, Event> matchDays = new LinkedHashMap<>();
        previous.forEach(m -> matchDays.putIfAbsent(SuMatchDays.key(m.event), m.event));
        // Match days left empty by an earlier sync take their matches back when they return (E-142)
        em.createQuery("""
                        select t from Event t join t.teams tm
                        where t.suMatchesMovedTo is not null and t.season.id = :season and tm.id = :team""", Event.class)
                .setParameter("season", season.id).setParameter("team", team.id).getResultList()
                .forEach(matchDay -> matchDays.putIfAbsent(SuMatchDays.key(matchDay), matchDay));

        SuMatchDays.Counts counts = new SuMatchDays.Counts();
        Set<Event> createdMatchDays = new HashSet<>();
        Set<Event> toRecalculate = new LinkedHashSet<>();
        Map<Event, List<String>> changeTexts = new LinkedHashMap<>();
        Map<Event, Instant> oldStart = new LinkedHashMap<>();
        List<SuMatch> newMatches = new ArrayList<>();
        Map<Event, List<SuMatchDays.Move>> moves = new LinkedHashMap<>();
        List<Match> changedMatches = new ArrayList<>();

        for (SuMatch suMatch : byId.values()) {
            if (ofOtherTeams.contains(suMatch.suMatchId())) {
                // The match already belongs to a match day of another team (e.g. a derby): it stays there.
                continue;
            }
            Match match = existing.remove(suMatch.suMatchId());
            if (match == null) {
                newMatches.add(suMatch);
                continue;
            }
            Event matchDay = match.event;
            SyncRules.Side side = SyncRules.side(suMatch, ownTeams.get(suMatch.suMatchId()));
            SyncRules.MatchState old = new SyncRules.MatchState(match.opponent, match.startTime, match.home,
                    matchDay.location == null ? null : matchDay.location.name);
            SyncRules.MatchState incoming = new SyncRules.MatchState(side.opponent(), suMatch.startTime(), side.home(),
                    suMatch.hall());
            boolean significant = SyncRules.significantlyChanged(old, incoming);
            // The sync only takes over the result if swiss unihockey delivers one (SUH-08, O-47)
            boolean result = suMatch.result() != null && !suMatch.result().equals(match.result);
            if (!significant && !result && !match.missingAtSu) {
                counts.unchanged++;
                continue;
            }
            counts.changed++;
            if (significant) {
                if (matchDay.status == EventStatus.PLANNED && !matchDay.isOver(now)) {
                    oldStart.putIfAbsent(matchDay, matchDay.start);
                    changeTexts.computeIfAbsent(matchDay, k -> new ArrayList<>()).add(SyncRules.change(old, incoming));
                    // Warning for coaches and admins until one of them confirms the change (SUH-12)
                    match.noteSuChange(now, old.hall());
                    changedMatches.add(match);
                }
                SyncRules.Key target = SyncRules.Key.of(suMatch.startTime(), suMatch.hall());
                if (!target.equals(SuMatchDays.key(matchDay))) {
                    // Collect first, then move: this way a whole match day moves together (SUH-04, SUH-06).
                    moves.computeIfAbsent(matchDay, k -> new ArrayList<>())
                            .add(new SuMatchDays.Move(match, suMatch, target));
                }
                toRecalculate.add(matchDay);
            }
            match.opponent = incoming.opponent();
            match.startTime = incoming.startTime();
            match.home = incoming.home();
            if (result) {
                match.result = suMatch.result();
            }
            match.missingAtSu = false;
            counts.affected.add(matchDay.id);
        }

        // Move matches to another day or another hall (SUH-04, SUH-05, SUH-06)
        moves.forEach((matchDay, list) -> SuMatchDays.move(team, season, matchDay, list, matchDays, createdMatchDays,
                toRecalculate, counts));

        // No longer delivered: mark, do not delete. The coach decides (docs/states.md).
        for (Match match : existing.values()) {
            counts.missing++;
            if (!match.missingAtSu) {
                match.missingAtSu = true;
                // Start and end follow the matches that are still delivered (SUH-12)
                toRecalculate.add(match.event);
                counts.affected.add(match.event.id);
            }
        }

        // New matches: join an existing match day on the same day in the same hall, otherwise a new one (SUH-04)
        SyncRules.groupByDayAndHall(newMatches).forEach((key, group) -> {
            Event matchDay = matchDays.get(key);
            if (matchDay == null) {
                matchDay = SuMatchDays.newMatchDay(team, season, group.get(0));
                createdMatchDays.add(matchDay);
                matchDays.put(key, matchDay);
            }
            for (SuMatch suMatch : group) {
                SyncRules.Side side = SyncRules.side(suMatch, ownTeams.get(suMatch.suMatchId()));
                Match match = Match.create(matchDay);
                match.source = MatchSource.SWISS_UNIHOCKEY;
                match.suMatchId = suMatch.suMatchId();
                match.opponent = side.opponent();
                match.home = side.home();
                match.startTime = suMatch.startTime();
                match.result = suMatch.result();
                match.persist();
                counts.created++;
            }
            toRecalculate.add(matchDay);
            counts.affected.add(matchDay.id);
        });

        // Start and end of the affected match days from their matches
        for (Event matchDay : toRecalculate) {
            // Matches «nicht mehr vorhanden» no longer set the time of the match day (SUH-12)
            List<Instant> times = Match.of(matchDay.id).stream().filter(m -> !m.missingAtSu).map(m -> m.startTime)
                    .toList();
            if (times.isEmpty()) {
                continue;
            }
            SyncRules.Period period = SyncRules.period(times, matchDuration);
            if (!createdMatchDays.contains(matchDay)) {
                matchDay.rescheduled = EventRules.rescheduled(matchDay.rescheduled, matchDay.start, period.start());
            }
            matchDay.start = period.start();
            matchDay.end = period.end();
            // Matches came back to a match day that had been left empty (E-142)
            matchDay.suMatchesMovedTo = null;
        }
        // A changed match duration of the team moves the end of the other upcoming match days too (TML-02)
        new LinkedHashSet<>(matchDays.values()).stream()
                .filter(matchDay -> !toRecalculate.contains(matchDay) && matchDay.status == EventStatus.PLANNED
                        && !matchDay.isOver(now))
                .forEach(matchDay -> SuMatchDays.followDuration(matchDay, matchDuration));
        // A planned match day left without matches says where they went (E-142)
        counts.emptied.forEach((matchDay, target) -> {
            if (matchDay.status == EventStatus.PLANNED && !matchDay.isOver(now)) {
                matchDay.suMatchesMovedTo = target.id;
            }
        });

        // swiss unihockey changed a match back to what it was before: nothing left to warn about (SUH-12)
        em.flush();
        for (Match match : previous) {
            if (match.suChangedAt != null && match.suChange() == null) {
                match.clearSuChange();
            }
        }
        // Notify the team about changed matches (BEN-06)
        List<Message> messages = new ArrayList<>();
        changeTexts.forEach((matchDay, texts) -> {
            Event target = counts.emptied.get(matchDay);
            if (target != null && matchDay.suMatchesMovedTo != null) {
                // Everyone who answered or is called up learns where the matches went, linked to there (E-142)
                String text = SyncRules.matchesMovedText(matchDay.title, oldStart.get(matchDay), target.title,
                        target.start, texts);
                concerned(matchDay).forEach(p -> messages.add(
                        new Message(NotificationType.MATCH_CHANGED, p, target.id, text)));
                return;
            }
            String text = SyncRules.matchChangedText(matchDay.title, oldStart.get(matchDay), texts);
            EventNotifications.members(matchDay)
                    .forEach(p -> messages.add(new Message(NotificationType.MATCH_CHANGED, p, matchDay.id, text)));
        });
        notifications.send(messages);

        LOG.infof("swiss unihockey sync team %s: %d new, %d changed, %d no longer delivered, %d unchanged",
                team.id, counts.created, counts.changed, counts.missing, counts.unchanged);
        return new SyncResultDto(counts.created, counts.changed, counts.missing, counts.unchanged,
                List.copyOf(counts.affected));
    }

    /** Delivered match IDs that are not ours but already belong to a match day of another team. */
    private Set<Integer> ofOtherTeams(Set<Integer> deliveredIds, Set<Integer> ownIds) {
        List<Integer> unknown = deliveredIds.stream().filter(id -> !ownIds.contains(id)).toList();
        if (unknown.isEmpty()) {
            return Set.of();
        }
        return new HashSet<>(em.createQuery("select s.suMatchId from Match s where s.suMatchId in :ids", Integer.class)
                .setParameter("ids", unknown).getResultList());
    }

    /** Members of the teams of the match day, everyone who answered it and everyone called up (E-142). */
    private Set<UUID> concerned(Event matchDay) {
        Set<UUID> people = new LinkedHashSet<>(EventNotifications.members(matchDay));
        for (Object id : em.createNativeQuery("""
                        select person_id from response where event_id = :id and status <> 'PENDING'
                        union select person_id from call_up_entry where event_id = :id""")
                .setParameter("id", matchDay.id).getResultList()) {
            people.add((UUID) id);
        }
        return people;
    }

    private static Team find(UUID id) {
        return Team.<Team>findByIdOptional(id)
                .orElseThrow(() -> DomainError.notFound("Dieses Team gibt es nicht."));
    }

    /** Name in the current season, otherwise the most recently used one. */
    private static String name(Team team) {
        return Season.current().flatMap(team::in).map(ts -> ts.name)
                .orElseGet(() -> team.seasons.stream().max(Comparator.comparing((TeamSeason ts) -> ts.season.startDate))
                        .map(ts -> ts.name).orElse(""));
    }
}
