package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.Facts.Answer;
import ch.stvbero.platform.attendance.absence.AbsenceReason;
import ch.stvbero.platform.attendance.event.AttendanceStatus;
import ch.stvbero.platform.attendance.event.EventRules;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.attendance.event.ResponseStatus;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.team.TeamRole;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Loads what the rules decide on ({@link Facts}): the events of a team in a season from the day achievements were
 * switched on, without cancelled ones (ERR-06), with the answers, reminders and attendance of its members, their
 * absences and the matches.
 */
@ApplicationScoped
public class FactsLoader {

    /** Joined to «event e»: the events of the team in the season that count. */
    private static final String OF_TEAM = """
             join event_team et on et.event_id = e.id and et.team_id = :team
            where e.season_id = :season and e.status = 'PLANNED' and e.starts_at >= :from
            """;

    @Inject
    EntityManager em;

    /** A match of the team with a result and its number at swiss unihockey, for asking for the report. */
    public record Played(UUID matchId, int suMatchId, Instant start) {
    }

    /** @param reports the match reports that are known, by the number of the match at swiss unihockey */
    public Facts.Team team(UUID teamId, Season season, LocalDate startedOn, Map<Integer, SuMatchReport> reports) {
        Instant from = startedOn.atStartOfDay(BackendClock.ZONE).toInstant();
        List<Facts.Ev> events = new ArrayList<>();
        for (Object[] row : rows("""
                select e.id, e.type, e.starts_at, e.ends_at, e.response_deadline_hours, e.pre_training_title is not null,
                       exists (select 1 from attendance_record ar where ar.event_id = e.id),
                       exists (select 1 from event_optional_team o where o.event_id = e.id and o.team_id = et.team_id),
                       e.created_at
                from event e""" + OF_TEAM + " order by e.starts_at, e.id", teamId, season, from)) {
            Instant start = instant(row[2]);
            events.add(new Facts.Ev((UUID) row[0], EventType.valueOf((String) row[1]), start, instant(row[3]),
                    EventRules.responseDeadline(start, ((Number) row[4]).intValue()), (Boolean) row[7],
                    (Boolean) row[5], (Boolean) row[6], row[8] == null ? null : instant(row[8])));
        }
        Map<UUID, String[]> names = new LinkedHashMap<>();
        List<Facts.Member> members = new ArrayList<>();
        for (Object[] row : this.<Object[]>list(em.createNativeQuery("""
                        select m.person_id, m.team_role, m.joined_on, p.first_name, p.last_name,
                               exists (select 1 from group_assignment ga join line_group g on g.id = ga.group_id
                                       where ga.team_membership_id = m.id and g.type = 'GOALIES')
                        from team_membership m join person p on p.id = m.person_id
                        where m.team_id = :team and m.season_id = :season order by m.person_id""")
                .setParameter("team", teamId).setParameter("season", season.id))) {
            members.add(new Facts.Member((UUID) row[0], TeamRole.valueOf((String) row[1]), date(row[2]),
                    (Boolean) row[5]));
            names.put((UUID) row[0], new String[] {(String) row[3], (String) row[4]});
        }
        return new Facts.Team(teamId, new Facts.Season(season.id, season.startDate, season.endDate), events, members,
                answers(teamId, season, from), absences(members, season),
                matches(teamId, season, from, names, members, reports), grants(teamId, season, from));
    }

    /** Who has a special permission for an event of the team: for the event itself, or for its series (RR-10). */
    private Map<UUID, Set<UUID>> grants(UUID teamId, Season season, Instant from) {
        Map<UUID, Set<UUID>> grants = new HashMap<>();
        for (String sql : List.of("select e.id, g.person_id from event_grant g join event e on e.id = g.event_id ",
                "select e.id, g.person_id from series_grant g join event e on e.series_id = g.series_id ")) {
            for (Object[] row : rows(sql + OF_TEAM, teamId, season, from)) {
                grants.computeIfAbsent((UUID) row[0], k -> new HashSet<>()).add((UUID) row[1]);
            }
        }
        return grants;
    }

    /**
     * The matches the team won in the season, with who was at their match days (ERR-05). The whole season, also
     * before achievements were first used: a win of this season counts whenever it was (ERR-35).
     */
    public List<Facts.Win> wins(UUID teamId, Season season) {
        List<Object[]> rows = list(em.createNativeQuery("""
                        select m.id, m.opponent, m.home, m.result, e.id as event_id, e.starts_at, e.ends_at,
                               exists (select 1 from attendance_record ar where ar.event_id = e.id)
                        from match m join event e on e.id = m.event_id
                        join event_team et on et.event_id = e.id and et.team_id = :team
                        where e.season_id = :season and e.status = 'PLANNED' and m.result is not null
                        order by m.start_time, m.id""")
                .setParameter("team", teamId).setParameter("season", season.id));
        rows = rows.stream().filter(row -> {
            int[] goals = FieldRules.goals((String) row[3], (Boolean) row[2]);
            return goals != null && goals[0] > goals[1];
        }).toList();
        if (rows.isEmpty()) {
            return List.of();
        }
        List<UUID> events = rows.stream().map(row -> (UUID) row[4]).distinct().toList();
        Map<UUID, Set<UUID>> attending = there("select event_id, person_id from response where event_id in (:events)"
                + " and status = 'ATTENDING'", events);
        Map<UUID, Set<UUID>> checked = there("select event_id, person_id from attendance_entry where event_id in"
                + " (:events) and status = 'PRESENT'", events);
        return rows.stream().map(row -> new Facts.Win((UUID) row[0], (String) row[1], Periods.day(instant(row[5])),
                instant(row[6]), ((Boolean) row[7] ? checked : attending).getOrDefault((UUID) row[4], Set.of()))).toList();
    }

    /** By event: the persons a query finds for it. */
    private Map<UUID, Set<UUID>> there(String sql, List<UUID> events) {
        Map<UUID, Set<UUID>> there = new HashMap<>();
        for (Object[] row : this.<Object[]>list(em.createNativeQuery(sql).setParameter("events", events))) {
            there.computeIfAbsent((UUID) row[0], k -> new HashSet<>()).add((UUID) row[1]);
        }
        return there;
    }

    /** The played matches of the team in the season that swiss unihockey knows. */
    public List<Played> played(UUID teamId, Season season, LocalDate startedOn) {
        Instant from = startedOn.atStartOfDay(BackendClock.ZONE).toInstant();
        return rows("select m.id, m.su_match_id, m.start_time from match m join event e on e.id = m.event_id "
                + OF_TEAM
                + " and m.su_match_id is not null and m.result is not null order by m.start_time", teamId, season, from)
                .stream().map(row -> new Played((UUID) row[0], ((Number) row[1]).intValue(), instant(row[2]))).toList();
    }

    private Map<UUID, Map<UUID, Answer>> answers(UUID teamId, Season season, Instant from) {
        Map<UUID, Map<UUID, Answer>> answers = new HashMap<>();
        for (Object[] row : rows("""
                select r.event_id, r.person_id, r.status, coalesce(r.first_answered_at, r.changed_at),
                       r.late_cancellation, r.pre_training_status, a.reason, r.entered_by is not null
                from response r join event e on e.id = r.event_id left join absence a on a.id = r.absence_id
                """ + OF_TEAM, teamId, season, from)) {
            put(answers, row, new Answer(ResponseStatus.valueOf((String) row[2]), instant(row[3]), (Boolean) row[4],
                    row[5] == null ? null : ResponseStatus.valueOf((String) row[5]),
                    row[6] == null ? null : AbsenceReason.valueOf((String) row[6]), (Boolean) row[7], null, null));
        }
        for (Object[] row : rows("select r.event_id, r.person_id, r.reminded_at from reminder r join event e"
                + " on e.id = r.event_id " + OF_TEAM, teamId, season, from)) {
            Answer known = known(answers, row);
            put(answers, row, new Answer(known.status(), known.firstAnsweredAt(), known.late(), known.preTraining(),
                    known.absence(), known.byOther(), instant(row[2]), known.attendance()));
        }
        for (Object[] row : rows("select ae.event_id, ae.person_id, ae.status from attendance_entry ae join event e"
                + " on e.id = ae.event_id " + OF_TEAM, teamId, season, from)) {
            Answer known = known(answers, row);
            put(answers, row, new Answer(known.status(), known.firstAnsweredAt(), known.late(), known.preTraining(),
                    known.absence(), known.byOther(), known.remindedAt(), AttendanceStatus.valueOf((String) row[2])));
        }
        return answers;
    }

    /** The answer known so far for the event and person of this row; without one she has not answered. */
    private static Answer known(Map<UUID, Map<UUID, Answer>> answers, Object[] row) {
        Answer known = answers.getOrDefault((UUID) row[0], Map.of()).get((UUID) row[1]);
        return known != null ? known : new Answer(ResponseStatus.PENDING, null, false, null, null, false, null, null);
    }

    private static void put(Map<UUID, Map<UUID, Answer>> answers, Object[] row, Answer answer) {
        answers.computeIfAbsent((UUID) row[0], k -> new HashMap<>()).put((UUID) row[1], answer);
    }

    private List<Facts.Absence> absences(List<Facts.Member> members, Season season) {
        if (members.isEmpty()) {
            return List.of();
        }
        return this.<Object[]>list(em.createNativeQuery("""
                        select a.id, a.person_id, a.reason, a.first_day, a.last_day, a.created_at from absence a
                        where a.person_id in (:persons) and a.last_day >= :start and a.first_day <= :end""")
                .setParameter("persons", members.stream().map(Facts.Member::person).toList())
                .setParameter("start", season.startDate).setParameter("end", season.endDate)).stream()
                .map(row -> new Facts.Absence((UUID) row[0], (UUID) row[1], AbsenceReason.valueOf((String) row[2]),
                        date(row[3]), date(row[4]), Periods.day(instant(row[5])))).toList();
    }

    private List<Facts.Match> matches(UUID teamId, Season season, Instant from, Map<UUID, String[]> names,
                                      List<Facts.Member> members, Map<Integer, SuMatchReport> reports) {
        List<Facts.Match> matches = new ArrayList<>();
        for (Object[] row : rows("""
                select m.id, m.event_id, m.opponent, m.start_time, m.home, m.result, m.su_match_id
                from match m join event e on e.id = m.event_id
                """ + OF_TEAM + " order by m.start_time, m.id",
                teamId, season, from)) {
            boolean home = (Boolean) row[4];
            int[] goals = FieldRules.goals((String) row[5], home);
            SuMatchReport report = row[6] == null ? null : reports.get(((Number) row[6]).intValue());
            String opponent = (String) row[2];
            Instant start = instant(row[3]);
            matches.add(new Facts.Match((UUID) row[0], (UUID) row[1], opponent, start,
                    goals == null ? null : goals[0], goals == null ? null : goals[1],
                    report == null ? List.of() : goals(report, home, joined(names, members, Periods.day(start))),
                    report == null ? 0 : penaltyMinutes(report, opponent)));
        }
        return matches;
    }

    /**
     * The names of the members who were in the team on a day (ERR-06): a goal of a match before somebody joined is
     * not hers, whatever name the report gives.
     */
    static Map<UUID, String[]> joined(Map<UUID, String[]> names, List<Facts.Member> members, LocalDate day) {
        Map<UUID, String[]> joined = new LinkedHashMap<>(names);
        members.stream().filter(m -> day.isBefore(m.joinedOn())).forEach(m -> joined.remove(m.person()));
        return joined;
    }

    /** The goals of the report, seen from the own team, with the members the names stand for. */
    static List<Facts.Goal> goals(SuMatchReport report, boolean home, Map<UUID, String[]> names) {
        return report.goals().stream().map(goal -> {
            boolean own = goal.homeScored() == home;
            return new Facts.Goal(goal.minute(), own ? FieldRules.member(goal.scorer(), names) : null,
                    own ? FieldRules.member(goal.assist(), names) : null, own,
                    home ? goal.home() : goal.away(), home ? goal.away() : goal.home());
        }).toList();
    }

    /** The penalty minutes that are not the opponent's: the report names the team of a penalty, nothing else. */
    static int penaltyMinutes(SuMatchReport report, String opponent) {
        String other = opponent == null ? "" : opponent.strip().toLowerCase(java.util.Locale.ROOT);
        return report.penalties().stream().filter(p -> {
            String team = p.team() == null ? "" : p.team().strip().toLowerCase(java.util.Locale.ROOT);
            return !other.isEmpty() && !team.contains(other) && !other.contains(team);
        }).mapToInt(p -> p.count() * p.minutes()).sum();
    }

    private List<Object[]> rows(String sql, UUID teamId, Season season, Instant from) {
        return list(em.createNativeQuery(sql).setParameter("team", teamId).setParameter("season", season.id)
                .setParameter("from", from));
    }

    @SuppressWarnings("unchecked")
    private <T> List<T> list(jakarta.persistence.Query query) {
        return query.getResultList();
    }

    static Instant instant(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Instant i) {
            return i;
        }
        if (value instanceof OffsetDateTime o) {
            return o.toInstant();
        }
        return ((java.sql.Timestamp) value).toInstant();
    }

    static LocalDate date(Object value) {
        return value instanceof LocalDate d ? d : ((java.sql.Date) value).toLocalDate();
    }
}
