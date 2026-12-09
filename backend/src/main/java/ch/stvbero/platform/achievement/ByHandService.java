package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.person.PersonSummary;
import ch.stvbero.platform.core.team.Team;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * What coaches and admins do by hand (ERR-73 to ERR-75, ERR-82 to ERR-84): they see what the members of a team
 * have and work on, give any achievement to a member, remove one, reset one, and excuse a week with a missed
 * deadline. So a token like «Kampfsau» can be handed out at any time, a «Fata Morgana» for somebody who did not
 * show up, and a week nobody could answer in costs no level. How it is stored: {@link ByHandAwards}.
 */
@ApplicationScoped
public class ByHandService {

    /** How many of the newest awards of a member the coach sees. */
    static final int RECENT = 12;
    private static final String EXCUSED = "excused:";
    /** How far «the last four weeks» of the overview reach back (ERR-85). */
    static final Duration LATELY = Duration.ofDays(28);
    /**
     * What counts as an award of a member: not what tells of her series, and not the trophy of a token, which is
     * told with its token and follows it by itself (ERR-46).
     */
    private static final String NO_SERIES = "achievement not in ('SERIES_UP', 'SERIES_DOWN', 'SERIES_BACK')"
            + " and not (achievement like 'TOKEN\\_%' and period like 'trophy:%')";

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    @Inject
    AchievementClub club;

    @Inject
    AchievementSettings settings;

    @Inject
    Evaluation evaluation;

    @Inject
    Awards awards;

    @Inject
    MascotService mascot;

    @Inject
    ByHandAwards byHand;

    /**
     * Brings the team up to date before a coach looks at it: evaluating one member gives everybody what she earned
     * in the team (ERR-07). What belongs to a person alone, her series and what she earned for the club, is as she
     * last saw it.
     */
    public void refresh(CurrentUser user, UUID teamId) {
        user.checkAllTeams();
        List<Object> members = QuarkusTransaction.requiringNew().call(() -> !club.enabled() ? List.<Object>of()
                : awards.column("""
                select m.person_id from team_membership m join season s on s.id = m.season_id
                where m.team_id = ?1 and s.is_current order by m.person_id limit 1""", teamId));
        if (!members.isEmpty()) {
            evaluation.evaluate((UUID) members.get(0));
        }
    }

    /** The members of a team in the current season with what they have. */
    @Transactional
    public List<ByHandDto.Member> members(CurrentUser user, UUID teamId) {
        check(user, teamId);
        List<ByHandDto.Member> members = new ArrayList<>();
        for (Object[] row : awards.rows("""
                select p.id, p.first_name, p.last_name from team_membership m join season s on s.id = m.season_id
                join person p on p.id = m.person_id where m.team_id = ?1 and s.is_current
                order by lower(p.last_name), lower(p.first_name), p.id""", teamId)) {
            members.add(member(teamId, new PersonSummary((UUID) row[0], (String) row[1], (String) row[2])));
        }
        return members;
    }

    /**
     * Gives an achievement to a member (ERR-73, ERR-83): any one that the team (or the club for her kind of team)
     * has switched on. What is earned again and again: one more; what counts: its next star; a challenge trophy:
     * she holds it until a coach removes it; a beaten opponent: with the name of the opponent.
     */
    @Transactional
    public ByHandDto.Member give(CurrentUser user, UUID teamId, ByHandDto.GiveInput input) {
        check(user, teamId);
        PersonSummary person = memberOf(teamId, input.personId());
        Achievement achievement = input.achievement();
        AchievementSettings.View view = settings.view();
        if (view.out(person.id())) {
            throw DomainError.conflict("Macht nicht mit",
                    person.firstName() + " hat die Errungenschaften für sich ausgeschaltet.", "ERR-79");
        }
        boolean club = achievement.scope == AchievementScope.CLUB;
        boolean enabled = club ? view.club(evaluation.audience(person.id()), achievement).enabled()
                : view.team(teamId, achievement).enabled();
        if (!enabled) {
            throw DomainError.conflict("Ausgeschaltet",
                    "Diese Errungenschaft ist ausgeschaltet. Schalte sie zuerst ein.", "ERR-73");
        }
        String subject = achievement == Achievement.BEATEN ? text(input.subject()) : null;
        if (achievement == Achievement.BEATEN && subject == null) {
            throw DomainError.ruleViolation("subject", "Gegner fehlt",
                    "Schreib dazu, welcher Gegner besiegt wurde.", "ERR-83");
        }
        Instant now = clock.now();
        byHand.give(person.id(), club ? null : teamId, achievement, subject, text(input.note()), user.personId(), now);
        follow(teamId, achievement, person.id(), view, now);
        return member(teamId, person);
    }

    /**
     * Removes the newest award a member has of an achievement (ERR-84): one of several, the highest star, the
     * challenge trophy she holds.
     */
    @Transactional
    public ByHandDto.Member remove(CurrentUser user, UUID teamId, UUID personId, Achievement achievement, String subject) {
        check(user, teamId);
        PersonSummary person = memberOf(teamId, personId);
        Instant now = clock.now();
        byHand.removeNewest(personId, team(teamId, achievement), achievement, text(subject), user.personId(), now);
        follow(teamId, achievement, personId, settings.view(), now);
        return member(teamId, person);
    }

    /**
     * Sets an achievement of a member back to the start (ERR-84): everything she has of it is gone, and what counts
     * starts at zero.
     */
    @Transactional
    public ByHandDto.Member reset(CurrentUser user, UUID teamId, UUID personId, Achievement achievement) {
        check(user, teamId);
        PersonSummary person = memberOf(teamId, personId);
        Instant now = clock.now();
        byHand.reset(personId, team(teamId, achievement), achievement, user.personId(), now);
        follow(teamId, achievement, personId, settings.view(), now);
        return member(teamId, person);
    }

    /**
     * Takes an award back (ERR-74), given by hand or by the rules. It stays stored, so that the rules do not give it
     * again for the same period, but it counts for nothing any more: no banner, no points, no gadget. A gadget of it
     * that her mascot wears or that stands on her shelf is taken off.
     */
    @Transactional
    public void revoke(CurrentUser user, UUID awardId) {
        user.checkAllTeams();
        checkOn();
        Instant now = clock.now();
        List<Object[]> rows = awards.rows("select achievement, team_id from achievement_award where id = ?1", awardId);
        UUID person = byHand.revoke(awardId, user.personId(), now);
        if (person == null) {
            throw DomainError.notFound("Diese Errungenschaft gibt es nicht.");
        }
        follow((UUID) rows.get(0)[1], AchievementSettings.known((String) rows.get(0)[0]), person, settings.view(), now);
    }

    /** The team an award of this achievement belongs to: none for what belongs to the club. */
    private static UUID team(UUID teamId, Achievement achievement) {
        return achievement.scope == AchievementScope.CLUB ? null : teamId;
    }

    private static String text(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /**
     * What follows a change by hand: the trophy of a token goes to who has the most of it now (ERR-46), and a
     * gadget of what is gone is taken off (ERR-74).
     */
    private void follow(UUID teamId, Achievement achievement, UUID person, AchievementSettings.View view, Instant now) {
        Instant season = awards.seasonStart();
        if (teamId != null && achievement.token() && season != null) {
            awards.holders(teamId, VoteRules.leaders(awards.tokens(teamId, season), view::out), view, now);
        }
        mascot.takeOffWhatIsGone(person);
    }

    /**
     * Excuses the last week with a missed deadline (ERR-75): the series is what it was before that week, plus the
     * weeks on time since. What the banner told about the fall is taken back, and a level won back is told.
     */
    @Transactional
    public void excuse(CurrentUser user, UUID personId) {
        user.checkAllTeams();
        checkOn();
        List<Object[]> series = awards.rows("select level, weeks, best, total from answer_series where person_id = ?1"
                + " for update", personId);
        List<Object[]> misses = awards.rows("select week, level, weeks, total, excused_at from answer_series_miss"
                + " where person_id = ?1 order by week desc limit 1", personId);
        if (series.isEmpty() || misses.isEmpty() || misses.get(0)[4] != null) {
            throw DomainError.conflict("Nichts zu entschuldigen",
                    "Es gibt keine verpasste Woche, die sich entschuldigen lässt.", "ERR-75");
        }
        Object[] now = series.get(0);
        Object[] miss = misses.get(0);
        LocalDate week = FactsLoader.date(miss[0]);
        int levelNow = number(now[0]);
        SeriesRules.State state = new SeriesRules.State(number(miss[1]), number(miss[2]),
                Math.max(number(now[2]), number(miss[1])), number(miss[3]));
        // The weeks on time since then count on top of what she had
        for (int i = number(now[3]) - number(miss[3]); i > 0; i--) {
            state = SeriesRules.next(state, SeriesRules.Week.ON_TIME);
        }
        Instant at = clock.now();
        em.createNativeQuery("update answer_series set level = ?1, weeks = ?2, best = ?3, total = ?4 where person_id = ?5")
                .setParameter(1, state.level()).setParameter(2, state.weeks()).setParameter(3, state.best())
                .setParameter(4, state.total()).setParameter(5, personId).executeUpdate();
        em.createNativeQuery("update answer_series_miss set excused_at = ?1, excused_by = ?2 where person_id = ?3"
                        + " and week = ?4")
                .setParameter(1, at).setParameter(2, user.personId()).setParameter(3, personId).setParameter(4, week)
                .executeUpdate();
        em.createNativeQuery("""
                        update achievement_award set revoked_at = ?1, revoked_by = ?2 where person_id = ?3
                        and achievement in ('SERIES_DOWN', 'SERIES_BACK') and period = ?4 and revoked_at is null""")
                .setParameter(1, at).setParameter(2, user.personId()).setParameter(3, personId)
                .setParameter(4, Periods.week(week)).executeUpdate();
        if (state.level() > levelNow) {
            awards.seriesChanged(personId, Awards.SERIES_UP, state.level(), EXCUSED + week, at);
        }
    }

    // ------------------------------------------------------------------ Read

    private ByHandDto.Member member(UUID teamId, PersonSummary person) {
        Object[] sum = awards.rows("select count(*), max(earned_at) from achievement_award where person_id = ?1"
                + " and (team_id = ?2 or team_id is null) and revoked_at is null and " + NO_SERIES, person.id(), teamId)
                .get(0);
        List<ByHandDto.Given> recent = new ArrayList<>();
        for (Object[] row : awards.rows("""
                select id, team_id, achievement, subject, earned_at, given_by is not null, note, level, period
                from achievement_award
                where person_id = ?1 and (team_id = ?2 or team_id is null) and revoked_at is null and\s"""
                + NO_SERIES + " order by earned_at desc, given_by is null, id limit " + RECENT, person.id(), teamId)) {
            Achievement achievement = AchievementSettings.known((String) row[2]);
            if (achievement != null) {
                recent.add(new ByHandDto.Given((UUID) row[0], achievement, (UUID) row[1], (String) row[3],
                        row[7] == null ? null : number(row[7]), Awards.trophy((String) row[8]), at(row[4]),
                        Boolean.TRUE.equals(row[5]), (String) row[6]));
            }
        }
        List<Object[]> misses = awards.rows("select week, level, excused_at from answer_series_miss"
                + " where person_id = ?1 order by week desc limit 1", person.id());
        ByHandDto.Miss miss = misses.isEmpty() || misses.get(0)[2] != null ? null
                : new ByHandDto.Miss(FactsLoader.date(misses.get(0)[0]), number(misses.get(0)[1]));
        AchievementSettings.View view = settings.view();
        if (view.out(person.id()) || view.off(teamId)) {
            // Of somebody who does not take part nothing shows (ERR-79)
            return new ByHandDto.Member(person, false, 0, null, 0, 0, null, List.of(), List.of(), List.of(), null, null);
        }
        SeriesRules.State series = evaluation.stored(person.id());
        // What she has in this team and for the club, with what counts towards the next star (ERR-82)
        Map<UUID, List<AchievementDto.Earned>> all = awards.earned(person.id());
        List<AchievementDto.Earned> earned = new ArrayList<>(all.getOrDefault(teamId, List.of()));
        earned.addAll(all.getOrDefault(null, List.of()));
        return new ByHandDto.Member(person, true, series.level(), new AchievementDto.Series(series.level(),
                series.weeks(), SeriesRules.weeksToNext(series.level()), series.best(), series.total()),
                mascot.points(person.id()), number(sum[0]), sum[1] == null ? null : at(sum[1]), earned, recent,
                gifts(teamId, person.id()), lately(teamId, person.id()), miss);
    }

    /** The newest points a coach gave or took by hand in this team (ERR-86). */
    private List<ByHandDto.Gift> gifts(UUID teamId, UUID person) {
        List<ByHandDto.Gift> gifts = new ArrayList<>();
        for (Object[] row : awards.rows("""
                select id, points, note, given_at, whole_team from point_gift where person_id = ?1 and team_id = ?2
                order by given_at desc, seq desc limit 5""", person, teamId)) {
            gifts.add(new ByHandDto.Gift((UUID) row[0], number(row[1]), (String) row[2], at(row[3]),
                    Boolean.TRUE.equals(row[4])));
        }
        return gifts;
    }

    /**
     * Gives or takes points by hand (ERR-86): to one member of the team, or without {@code personId} to every
     * member who takes part. They are part of her account like the points of an award (ERR-36, E-252), and the
     * banner tells her.
     */
    @Transactional
    public List<ByHandDto.Member> givePoints(CurrentUser user, UUID teamId, ByHandDto.PointsInput input) {
        check(user, teamId);
        if (input.points() == 0) {
            throw DomainError.ruleViolation("points", "Keine Punkte", "Gib an, wie viele Punkte es sind.", "ERR-86");
        }
        AchievementSettings.View view = settings.view();
        if (view.off(teamId)) {
            throw DomainError.conflict("Macht nicht mit", "Dieses Team macht bei den Errungenschaften nicht mit.",
                    "ERR-78");
        }
        List<UUID> to = new ArrayList<>();
        if (input.personId() != null) {
            PersonSummary person = memberOf(teamId, input.personId());
            if (view.out(person.id())) {
                throw DomainError.conflict("Macht nicht mit",
                        person.firstName() + " hat die Errungenschaften für sich ausgeschaltet.", "ERR-79");
            }
            to.add(person.id());
        } else {
            for (Object person : awards.column("""
                    select m.person_id from team_membership m join season s on s.id = m.season_id
                    where m.team_id = ?1 and s.is_current order by m.person_id""", teamId)) {
                if (!view.out((UUID) person)) {
                    to.add((UUID) person);
                }
            }
        }
        Instant now = clock.now();
        String note = text(input.note());
        for (UUID person : to) {
            em.createNativeQuery("""
                            insert into point_gift (id, person_id, team_id, points, note, whole_team, given_by, given_at)
                            values (?1, ?2, ?3, ?4, cast(?5 as varchar), ?6, ?7, ?8)""")
                    .setParameter(1, UUID.randomUUID()).setParameter(2, person).setParameter(3, teamId)
                    .setParameter(4, input.points()).setParameter(5, note).setParameter(6, input.personId() == null)
                    .setParameter(7, user.personId()).setParameter(8, now).executeUpdate();
        }
        return members(user, teamId);
    }

    /** What she got in the last four weeks in this team and for the club, the most frequent first (ERR-85). */
    private ByHandDto.Lately lately(UUID teamId, UUID person) {
        List<ByHandDto.LatelyOf> by = new ArrayList<>();
        int byHand = 0;
        for (Object[] row : awards.rows("select achievement, count(*), count(given_by) from achievement_award"
                + " where person_id = ?1 and (team_id = ?2 or team_id is null) and revoked_at is null and " + NO_SERIES
                + " and earned_at > ?3 group by achievement order by count(*) desc, achievement",
                person, teamId, clock.now().minus(LATELY))) {
            Achievement achievement = AchievementSettings.known((String) row[0]);
            if (achievement != null) {
                by.add(new ByHandDto.LatelyOf(achievement, number(row[1])));
                byHand += number(row[2]);
            }
        }
        return new ByHandDto.Lately(by.stream().mapToInt(ByHandDto.LatelyOf::count).sum(), byHand, by);
    }

    private static OffsetDateTime at(Object value) {
        return OffsetDateTime.ofInstant(FactsLoader.instant(value), BackendClock.ZONE);
    }

    private static int number(Object value) {
        return ((Number) value).intValue();
    }

    // ------------------------------------------------------------------ Checks

    private void check(CurrentUser user, UUID teamId) {
        user.checkAllTeams();
        checkOn();
        if (Team.findById(teamId) == null) {
            throw DomainError.notFound("Dieses Team gibt es nicht.");
        }
    }

    private void checkOn() {
        if (!club.enabled()) {
            throw DomainError.notFound("Die Errungenschaften sind ausgeschaltet.");
        }
    }

    private PersonSummary memberOf(UUID teamId, UUID personId) {
        List<Object[]> rows = awards.rows("""
                select p.id, p.first_name, p.last_name from team_membership m join season s on s.id = m.season_id
                join person p on p.id = m.person_id where m.team_id = ?1 and m.person_id = ?2 and s.is_current""",
                teamId, personId);
        if (rows.isEmpty()) {
            throw DomainError.ruleViolation("personId", "Nicht im Team",
                    "Diese Person ist in der laufenden Saison nicht in diesem Team.", "ERR-73");
        }
        return new PersonSummary((UUID) rows.get(0)[0], (String) rows.get(0)[1], (String) rows.get(0)[2]);
    }
}
