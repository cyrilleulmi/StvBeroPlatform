package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Brings the awards up to date (ERR-07): for a person, everything she earns herself and everything the members of
 * her teams earn in them. It runs when she opens the app and after what she does; evaluating twice gives nothing
 * twice. Nothing happens while achievements are switched off, for the club or for her (ERR-01, ERR-78, ERR-79).
 */
@ApplicationScoped
public class Evaluation {

    /** A season that ended longer ago than this is no longer looked at. */
    static final int DAYS_AFTER_SEASON = 120;

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    @Inject
    AchievementClub club;

    @Inject
    AchievementSettings settings;

    @Inject
    FactsLoader loader;

    @Inject
    MatchReports reports;

    @Inject
    Awards awards;

    @Inject
    VoteService votes;

    @Inject
    Participation participation;

    /** A team of the person in a season that is looked at. */
    record Scope(UUID teamId, Season season) {
    }

    public void evaluate(UUID person) {
        LocalDate startedOn = QuarkusTransaction.requiringNew().call(club::startedOn);
        // Who does not take part gets nothing, and brings nobody else up to date (ERR-78, ERR-79)
        if (startedOn == null || !QuarkusTransaction.requiringNew().call(() -> participation.of(person))) {
            return;
        }
        Instant now = clock.now();
        List<Scope> scopes = new ArrayList<>();
        List<FactsLoader.Played> played = new ArrayList<>();
        QuarkusTransaction.requiringNew().run(() -> {
            scopes.addAll(scopes(person, startedOn, Periods.day(now)));
            scopes.forEach(scope -> played.addAll(loader.played(scope.teamId(), scope.season(), startedOn)));
        });
        // Asking swiss unihockey happens outside of a transaction
        Map<Integer, SuMatchReport> known = reports.load(played);
        QuarkusTransaction.requiringNew().run(() -> apply(person, scopes, known, startedOn, now));
    }

    /** The teams of the person in the current season and in a season that ended not long ago. */
    private List<Scope> scopes(UUID person, LocalDate startedOn, LocalDate today) {
        List<Scope> scopes = new ArrayList<>();
        for (Object[] row : awards.rows("""
                select m.team_id, m.season_id from team_membership m join season s on s.id = m.season_id
                where m.person_id = ?1 and s.start_date <= ?2 and s.end_date >= ?3 and s.end_date >= ?4
                order by m.team_id, s.start_date""", person, today, startedOn, today.minusDays(DAYS_AFTER_SEASON))) {
            scopes.add(new Scope((UUID) row[0], Season.findById(row[1])));
        }
        return scopes;
    }

    private void apply(UUID person, List<Scope> scopes, Map<Integer, SuMatchReport> reports, LocalDate startedOn,
                       Instant now) {
        AchievementSettings.View view = settings.view();
        List<Facts.Team> teams = new ArrayList<>();
        for (Scope scope : scopes) {
            Facts.Team team = loader.team(scope.teamId(), scope.season(), startedOn, reports);
            teams.add(team);
            List<Earned> earned = new ArrayList<>(AnswerRules.earned(team, now));
            earned.addAll(PresenceRules.earned(team, now));
            earned.addAll(FieldRules.earned(team, now));
            earned.addAll(FieldRules.beaten(team, loader.wins(scope.teamId(), scope.season()), now));
            earned.addAll(votes.earned(team, now));
            earned.addAll(CoachRules.earned(team, now));
            List<Counted> counted = new ArrayList<>(PresenceRules.counted(team, now));
            counted.addAll(FieldRules.counted(team));
            counted.addAll(FieldRules.draws(team, now));
            counted.addAll(CoachRules.counted(team, now));
            drives(team, now, earned, counted);
            awards.giveTeam(team.id(), earned, view, now);
            awards.count(team.id(), team.season().id(), counted, view, now);
            if (scope.season().current) {
                awards.holders(team.id(), FieldRules.leaders(team, view::out), view, now);
                // After the tokens of this run are stored: the trophy of a token follows them (ERR-46)
                Instant season = scope.season().startDate.atStartOfDay(BackendClock.ZONE).toInstant();
                awards.holders(team.id(), VoteRules.leaders(awards.tokens(team.id(), season), view::out), view, now);
            }
        }
        Audience audience = audience(person);
        List<ClubRules.Item> items = ClubRules.items(person, teams);
        List<Facts.Absence> absences = teams.stream().flatMap(t -> t.absences().stream()).distinct().toList();
        List<Earned> earned = new ArrayList<>(ClubRules.earned(person, items, absences, now));
        SeriesRules.State series = series(person, items, startedOn, now);
        if (series.total() >= SeriesRules.PIZZA_WEEKS) {
            scopes.stream().map(Scope::teamId).distinct().forEach(team -> awards.giveTeam(team,
                    List.of(new Earned(person, Achievement.HUNDRED, Periods.ONCE)), view, now));
        }
        if (ready(person)) {
            earned.add(new Earned(person, Achievement.READY, Periods.ONCE));
        }
        awards.givePerson(person, audience, earned, view, now);
        int stars = Achievement.COLLECTOR.starsFor(awards.collected(person));
        List<Earned> collected = new ArrayList<>();
        for (int star = 1; star <= stars; star++) {
            collected.add(new Earned(person, Achievement.COLLECTOR, "star:" + star));
        }
        awards.givePerson(person, audience, collected, view, now);
    }

    /** «Taxi Bero» for every match day a member drove to, and the kilometres credited for it (DRV-05). */
    private void drives(Facts.Team team, Instant now, List<Earned> earned, List<Counted> counted) {
        Map<UUID, Integer> meters = new HashMap<>();
        for (Object[] row : awards.rows("""
                select c.event_id, c.driver_id, coalesce(r.distance_meters, 0) from car c
                left join route r on r.event_id = c.event_id where c.driver_declined_at is null and c.event_id in (?1)""",
                team.events().stream().filter(e -> !e.end().isAfter(now)).map(Facts.Ev::id)
                        .collect(java.util.stream.Collectors.toCollection(() -> new ArrayList<>(List.of(new UUID(0, 0))))))) {
            UUID driver = (UUID) row[1];
            // A drive before she joined the team does not count (ERR-06)
            if (team.counts((UUID) row[0], driver)) {
                earned.add(new Earned(driver, Achievement.DRIVER, Periods.event((UUID) row[0])));
                meters.merge(driver, ((Number) row[2]).intValue() * 2, Integer::sum);
            }
        }
        meters.forEach((driver, sum) -> counted.add(new Counted(driver, Achievement.KILOMETRES, sum / 1000)));
    }

    /** JUNIOR if every team of the person in the current season is a junior team (ERR-03). */
    Audience audience(UUID person) {
        Object junior = em.createNativeQuery("""
                        select bool_and(t.junior) from team_membership m join team t on t.id = m.team_id
                        join season s on s.id = m.season_id where m.person_id = ?1 and s.is_current""")
                .setParameter(1, person).getSingleResult();
        return Audience.of(Boolean.TRUE.equals(junior));
    }

    /** «Letsgoo»: push switched on, the calendar subscribed and one answer given. */
    private boolean ready(UUID person) {
        return Boolean.TRUE.equals(em.createNativeQuery("""
                        select exists (select 1 from push_subscription where person_id = ?1)
                           and exists (select 1 from calendar_subscription where person_id = ?1)
                           and exists (select 1 from response where person_id = ?1 and entered_by is null
                                       and absence_id is null)""")
                .setParameter(1, person).getSingleResult());
    }

    // ------------------------------------------------------------------ Series

    /** The series as it is stored; {@code null} before the first evaluation. */
    SeriesRules.State stored(UUID person) {
        List<Object[]> rows = awards.rows("select level, weeks, best, total from answer_series where person_id = ?1",
                person);
        return rows.isEmpty() ? SeriesRules.State.START : state(rows.get(0));
    }

    private static SeriesRules.State state(Object[] row) {
        return new SeriesRules.State(((Number) row[0]).intValue(), ((Number) row[1]).intValue(),
                ((Number) row[2]).intValue(), ((Number) row[3]).intValue());
    }

    /**
     * Counts the weeks that are complete and not counted yet (ERR-11). The series of a person begins with the week
     * achievements were switched on, or the week of her first evaluation if that is later.
     */
    private SeriesRules.State series(UUID person, List<ClubRules.Item> items, LocalDate startedOn, Instant now) {
        LocalDate thisWeek = Periods.monday(Periods.day(now));
        em.createNativeQuery("insert into answer_series (person_id, counted_to) values (?1, ?2)"
                        + " on conflict (person_id) do nothing")
                .setParameter(1, person).setParameter(2, Periods.monday(startedOn)).executeUpdate();
        Object[] row = awards.rows("select level, weeks, best, total, counted_to from answer_series"
                + " where person_id = ?1 for update", person).get(0);
        SeriesRules.State state = state(row);
        LocalDate countedTo = FactsLoader.date(row[4]);
        if (!countedTo.isBefore(thisWeek)) {
            return state;
        }
        for (Map.Entry<LocalDate, SeriesRules.Week> week : ClubRules.weeks(items, countedTo, thisWeek).entrySet().stream()
                .sorted(Map.Entry.comparingByKey(Comparator.naturalOrder())).toList()) {
            SeriesRules.State next = SeriesRules.next(state, week.getValue());
            String change = next.level() > state.level() ? Awards.SERIES_UP
                    : next.level() < state.level() ? Awards.SERIES_DOWN
                    : next.weeks() < state.weeks() ? Awards.SERIES_BACK : null;
            if (change != null) {
                awards.seriesChanged(person, change, next.level(), Periods.week(week.getKey()), now);
            }
            if (week.getValue() == SeriesRules.Week.MISSED && !next.equals(state)) {
                // What it was before, for a coach who excuses the week (ERR-75)
                em.createNativeQuery("insert into answer_series_miss (person_id, week, level, weeks, total)"
                                + " values (?1, ?2, ?3, ?4, ?5) on conflict do nothing")
                        .setParameter(1, person).setParameter(2, week.getKey()).setParameter(3, state.level())
                        .setParameter(4, state.weeks()).setParameter(5, state.total()).executeUpdate();
            }
            state = next;
        }
        em.createNativeQuery("update answer_series set level = ?1, weeks = ?2, best = ?3, total = ?4, counted_to = ?5"
                        + " where person_id = ?6")
                .setParameter(1, state.level()).setParameter(2, state.weeks()).setParameter(3, state.best())
                .setParameter(4, state.total()).setParameter(5, thisWeek).setParameter(6, person).executeUpdate();
        return state;
    }
}
