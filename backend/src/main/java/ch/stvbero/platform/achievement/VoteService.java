package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.AchievementDto.VoteState;
import ch.stvbero.platform.attendance.event.Event;
import ch.stvbero.platform.attendance.event.EventStatus;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.person.PersonSummary;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.team.TeamRole;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * The vote after a match day (ERR-40 to ERR-45): who may vote, what she voted, and what comes out of it once it
 * is closed: when everybody who was there has voted, or 90 minutes after the match day.
 */
@ApplicationScoped
public class VoteService {

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    @Inject
    AchievementClub club;

    @Inject
    Awards awards;

    private static final String NO_VOTE = "Zu diesem Termin gibt es keine Abstimmung.";

    /** A member of a team of the match day and whether she was there (ERR-05). */
    private record There(PersonSummary person, boolean player, boolean member, boolean present) {
    }

    public AchievementDto.Vote get(CurrentUser user, UUID eventId) {
        Event event = matchDay(eventId);
        Map<UUID, There> people = people(eventId);
        There me = people.get(user.personId());
        if (me == null && !user.allTeams()) {
            // Who has switched the achievements off sees no vote at all (ERR-79)
            throw awards.column("select 1 from person where id = ?1 and achievements_off", user.personId()).isEmpty()
                    ? DomainError.forbidden() : DomainError.notFound(NO_VOTE);
        }
        Instant now = clock.now();
        VoteState state = VoteRules.state(event.end, now, everybodyVoted(eventId, people));
        boolean wasThere = me != null && me.present();
        List<PersonSummary> candidates = people.values().stream()
                .filter(p -> p.player() && p.present() && !p.person().id().equals(user.personId()))
                .map(There::person).sorted(PersonSummary.ORDER).toList();
        List<Object[]> votes = awards.rows("select voter_id, mvp_id from match_day_vote where event_id = ?1", eventId);
        AchievementDto.VoteMine mine = null;
        for (Object[] vote : votes) {
            if (user.personId().equals(vote[0])) {
                mine = new AchievementDto.VoteMine((UUID) vote[1], awards.rows(
                                "select receiver_id, token from match_day_token where event_id = ?1 and voter_id = ?2"
                                        + " order by token", eventId, user.personId()).stream()
                        .map(row -> new AchievementDto.TokenGiven((UUID) row[0], Token.valueOf((String) row[1])))
                        .toList());
            }
        }
        List<PersonSummary> mvps = state != VoteState.CLOSED ? null
                : VoteRules.mvps(votes.stream().map(vote -> (UUID) vote[1]).toList()).stream()
                .filter(people::containsKey).map(id -> people.get(id).person()).sorted(PersonSummary.ORDER).toList();
        return new AchievementDto.Vote(state, OffsetDateTime.ofInstant(VoteRules.closesAt(event.end), BackendClock.ZONE),
                state == VoteState.OPEN && wasThere, candidates, mine, votes.size(), mvps);
    }

    @Transactional
    public AchievementDto.Vote put(CurrentUser user, UUID eventId, AchievementDto.VoteInput input) {
        Event event = matchDay(eventId);
        Map<UUID, There> people = people(eventId);
        There me = people.get(user.personId());
        if (me == null) {
            throw DomainError.forbidden();
        }
        Instant now = clock.now();
        Set<UUID> candidates = people.values().stream().filter(p -> p.player() && p.present())
                .map(p -> p.person().id()).collect(Collectors.toSet());
        VoteRules.check(VoteRules.state(event.end, now, everybodyVoted(eventId, people)), me.present(), user.personId(),
                candidates, input.mvp(), input.tokens());
        em.createNativeQuery("delete from match_day_vote where event_id = ?1 and voter_id = ?2")
                .setParameter(1, eventId).setParameter(2, user.personId()).executeUpdate();
        em.createNativeQuery("insert into match_day_vote (event_id, voter_id, mvp_id, voted_at)"
                        + " values (?1, ?2, cast(?3 as uuid), ?4)")
                .setParameter(1, eventId).setParameter(2, user.personId())
                .setParameter(3, input.mvp() == null ? null : input.mvp().toString()).setParameter(4, now).executeUpdate();
        for (AchievementDto.TokenGiven token : input.tokens()) {
            em.createNativeQuery("insert into match_day_token (event_id, voter_id, receiver_id, token)"
                            + " values (?1, ?2, ?3, ?4)")
                    .setParameter(1, eventId).setParameter(2, user.personId()).setParameter(3, token.personId())
                    .setParameter(4, token.token().name()).executeUpdate();
        }
        em.flush();
        return get(user, eventId);
    }

    /**
     * What the closed votes of a team in a season give its members: the MVP, the tokens and the MIP of each match
     * day. A token is told as «the n-th of its kind at this match day», so that nobody learns who gave it.
     */
    List<Earned> earned(Facts.Team team, Instant now) {
        Map<UUID, List<UUID>> mvpVotes = new LinkedHashMap<>();
        Map<UUID, List<Object[]>> tokens = new LinkedHashMap<>();
        List<UUID> events = team.events().stream()
                .filter(e -> e.type() == EventType.MATCH_DAY && closed(e.id(), e.end(), now)).map(Facts.Ev::id).toList();
        if (events.isEmpty()) {
            return List.of();
        }
        awards.rows("select event_id, mvp_id from match_day_vote where event_id in (?1)", events)
                .forEach(row -> mvpVotes.computeIfAbsent((UUID) row[0], k -> new ArrayList<>()).add((UUID) row[1]));
        awards.rows("select event_id, receiver_id, token from match_day_token where event_id in (?1)"
                        + " order by event_id, receiver_id, token, voter_id", events)
                .forEach(row -> tokens.computeIfAbsent((UUID) row[0], k -> new ArrayList<>()).add(row));
        List<Earned> earned = new ArrayList<>();
        // Only for who was in the team on that match day (ERR-06)
        mvpVotes.forEach((event, votes) -> VoteRules.mvps(votes).stream().filter(p -> team.counts(event, p))
                .forEach(p -> earned.add(new Earned(p, Achievement.MVP, Periods.event(event)))));
        tokens.forEach((event, given) -> {
            Map<String, Integer> nth = new HashMap<>();
            List<UUID> levelUps = new ArrayList<>();
            for (Object[] row : given) {
                UUID receiver = (UUID) row[1];
                Token token = Token.valueOf((String) row[2]);
                if (token == Token.LEVEL_UP) {
                    levelUps.add(receiver);
                }
                if (team.counts(event, receiver)) {
                    int n = nth.merge(receiver + "|" + token, 1, Integer::sum);
                    earned.add(new Earned(receiver, token.achievement, Periods.event(event) + ":" + n));
                }
            }
            VoteRules.mips(levelUps).stream().filter(p -> team.counts(event, p))
                    .forEach(p -> earned.add(new Earned(p, Achievement.MIP, Periods.event(event))));
        });
        return earned;
    }

    /**
     * The MVPs to mark in the lists of the teams (ERR-44): of each team the MVP of its last match day that is
     * over, once the vote is closed. Members see their teams, coaches and admins every team.
     */
    public List<AchievementDto.Mvp> mvps(CurrentUser user, AchievementSettings.View settings) {
        return mvps(user.allTeams(), user.personId(), settings);
    }

    /** The MVP of every team, whoever asks: what the titles and the mascots go by (ERR-66, ERR-67). */
    List<AchievementDto.Mvp> mvps(AchievementSettings.View settings) {
        return mvps(true, new UUID(0, 0), settings);
    }

    private List<AchievementDto.Mvp> mvps(boolean allTeams, UUID person, AchievementSettings.View settings) {
        if (!club.enabled() || Season.current().isEmpty()) {
            return List.of();
        }
        Instant now = clock.now();
        List<AchievementDto.Mvp> mvps = new ArrayList<>();
        // The last match day that is over, per team of the current season the person may see
        for (Object[] row : awards.rows("""
                select distinct on (et.team_id) et.team_id, e.id, e.ends_at
                from event e join event_team et on et.event_id = e.id join season s on s.id = e.season_id
                where s.is_current and e.type = 'MATCH_DAY' and e.status = 'PLANNED' and e.ends_at <= ?1
                  and (?2 or exists (select 1 from team_membership m where m.team_id = et.team_id
                                     and m.season_id = e.season_id and m.person_id = ?3))
                order by et.team_id, e.ends_at desc, e.id""", now, allTeams, person)) {
            UUID teamId = (UUID) row[0];
            UUID eventId = (UUID) row[1];
            if (!closed(eventId, FactsLoader.instant(row[2]), now)
                    || !settings.team(teamId, Achievement.MVP).enabled()) {
                continue;
            }
            List<UUID> winners = VoteRules.mvps(awards.column(
                    "select mvp_id from match_day_vote where event_id = ?1", eventId).stream()
                    .map(vote -> (UUID) vote).toList());
            if (winners.isEmpty()) {
                continue;
            }
            awards.rows("""
                            select p.id, p.first_name, p.last_name from person p join team_membership m on m.person_id = p.id
                            join event e on e.season_id = m.season_id
                            where e.id = ?1 and m.team_id = ?2 and p.id in (?3) and not p.achievements_off""",
                            eventId, teamId, winners)
                    .forEach(p -> mvps.add(new AchievementDto.Mvp(teamId, eventId,
                            new PersonSummary((UUID) p[0], (String) p[1], (String) p[2]))));
        }
        return mvps;
    }

    private Event matchDay(UUID eventId) {
        Event event = Event.<Event>findByIdOptional(eventId).orElse(null);
        // A match day of teams that take no part has no vote (ERR-78)
        if (event == null || event.type != EventType.MATCH_DAY || event.status != EventStatus.PLANNED
                || !club.enabled() || awards.column("""
                select 1 from event_team et join team t on t.id = et.team_id
                where et.event_id = ?1 and not t.achievements_off""", eventId).isEmpty()) {
            throw DomainError.notFound(NO_VOTE);
        }
        return event;
    }

    /** The vote of a match day is closed: the time is up, or everybody who was there has voted (ERR-40). */
    private boolean closed(UUID eventId, Instant end, Instant now) {
        if (now.isBefore(end)) {
            return false;
        }
        return !now.isBefore(VoteRules.closesAt(end)) || everybodyVoted(eventId, people(eventId));
    }

    private boolean everybodyVoted(UUID eventId, Map<UUID, There> people) {
        Set<UUID> there = people.values().stream().filter(There::present).map(p -> p.person().id())
                .collect(Collectors.toSet());
        Set<UUID> voted = awards.column("select voter_id from match_day_vote where event_id = ?1", eventId).stream()
                .map(UUID.class::cast).collect(Collectors.toSet());
        return VoteRules.everybodyVoted(there, voted);
    }

    /**
     * The members of the teams of the match day who take part (ERR-78, ERR-79), each once: a player if she is one
     * in any of them.
     */
    private Map<UUID, There> people(UUID eventId) {
        boolean checked = !awards.column("select 1 from attendance_record where event_id = ?1", eventId).isEmpty();
        Map<UUID, There> people = new HashMap<>();
        for (Object[] row : awards.rows("""
                select m.person_id, p.first_name, p.last_name, m.team_role,
                       (select r.status from response r where r.event_id = e.id and r.person_id = m.person_id),
                       (select ae.status from attendance_entry ae where ae.event_id = e.id and ae.person_id = m.person_id)
                from event e join event_team et on et.event_id = e.id join team t on t.id = et.team_id
                join team_membership m on m.team_id = et.team_id and m.season_id = e.season_id
                join person p on p.id = m.person_id
                where e.id = ?1 and not t.achievements_off and not p.achievements_off""", eventId)) {
            UUID id = (UUID) row[0];
            boolean present = checked ? "PRESENT".equals(row[5]) : "ATTENDING".equals(row[4]);
            boolean player = TeamRole.valueOf((String) row[3]) == TeamRole.PLAYER;
            There known = people.get(id);
            people.put(id, new There(new PersonSummary(id, (String) row[1], (String) row[2]),
                    player || (known != null && known.player()), true, present));
        }
        return people;
    }
}
