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

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * What coaches and admins do by hand (ERR-73 to ERR-75): they give an achievement to a member of a team, take an
 * award back, and excuse a week with a missed deadline. So a token like «Kampfsau» can be handed out at any time, a
 * «Fata Morgana» for somebody who did not show up, and a week nobody could answer in costs no level.
 */
@ApplicationScoped
public class ByHandService {

    /** How many of the newest awards of a member the coach sees. */
    static final int RECENT = 12;
    private static final String HAND = "hand:";
    private static final String EXCUSED = "excused:";
    private static final String NO_SERIES = "achievement not in ('SERIES_UP', 'SERIES_DOWN', 'SERIES_BACK')";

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
     * Gives an achievement to a member (ERR-73): one that is earned once or again and again, and that the team (or
     * the club for her kind of team) has switched on. Stars and challenge trophies are counted, never given.
     */
    @Transactional
    public ByHandDto.Member give(CurrentUser user, UUID teamId, ByHandDto.GiveInput input) {
        check(user, teamId);
        PersonSummary person = memberOf(teamId, input.personId());
        Achievement achievement = input.achievement();
        if (!givable(achievement)) {
            throw DomainError.ruleViolation("achievement", "Nicht von Hand",
                    "Sterne, Wanderpokale und Siege gegen Gegner werden gezählt und nicht von Hand vergeben.", "ERR-73");
        }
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
        String team = club ? null : teamId.toString();
        String note = input.note() == null || input.note().isBlank() ? null : input.note().trim();
        Instant now = clock.now();
        if (achievement.kind == AchievementKind.ONCE) {
            giveOnce(person.id(), team, achievement, note, user.personId(), now);
        } else {
            insert(person.id(), team, achievement.name(), HAND + UUID.randomUUID(), null, note, user.personId(), now);
        }
        return member(teamId, person);
    }

    /** What is earned once and for all: she must not have it; if it was taken back before, it is hers again. */
    private void giveOnce(UUID person, String team, Achievement achievement, String note, UUID by, Instant now) {
        List<Object[]> rows = awards.rows("""
                select id, revoked_at from achievement_award where person_id = ?1 and achievement = ?2 and period = ?3
                and team_id is not distinct from cast(?4 as uuid)""", person, achievement.name(), Periods.ONCE, team);
        if (rows.isEmpty()) {
            insert(person, team, achievement.name(), Periods.ONCE, null, note, by, now);
        } else if (rows.get(0)[1] == null) {
            throw DomainError.conflict("Schon vorhanden", "Diese Errungenschaft gibt es nur einmal, und sie ist schon da.",
                    "ERR-73");
        } else {
            em.createNativeQuery("""
                            update achievement_award set revoked_at = null, revoked_by = null, given_by = ?1,
                            note = cast(?2 as varchar), earned_at = ?3, seen_at = null, viewed_at = null where id = ?4""")
                    .setParameter(1, by).setParameter(2, note).setParameter(3, now).setParameter(4, rows.get(0)[0])
                    .executeUpdate();
        }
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
        List<Object[]> rows = awards.rows("select achievement, person_id from achievement_award where id = ?1", awardId);
        Achievement achievement = rows.isEmpty() ? null : AchievementSettings.known((String) rows.get(0)[0]);
        if (achievement == null) {
            throw DomainError.notFound("Diese Errungenschaft gibt es nicht.");
        }
        if (!revocable(achievement)) {
            throw DomainError.conflict("Nicht zurückzunehmen",
                    "Sterne und Wanderpokale werden gezählt. Sie lassen sich nicht zurücknehmen.", "ERR-74");
        }
        em.createNativeQuery("update achievement_award set revoked_at = ?1, revoked_by = ?2 where id = ?3"
                        + " and revoked_at is null")
                .setParameter(1, clock.now()).setParameter(2, user.personId()).setParameter(3, awardId).executeUpdate();
        // Its gadget goes with it: what she wears of it is taken off
        mascot.takeOffWhatIsGone((UUID) rows.get(0)[1]);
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
                select id, team_id, achievement, subject, earned_at, given_by is not null, note from achievement_award
                where person_id = ?1 and (team_id = ?2 or team_id is null) and revoked_at is null and\s"""
                + NO_SERIES + " order by earned_at desc, given_by is null, id limit " + RECENT, person.id(), teamId)) {
            Achievement achievement = AchievementSettings.known((String) row[2]);
            if (achievement != null) {
                recent.add(new ByHandDto.Given((UUID) row[0], achievement, (UUID) row[1], (String) row[3],
                        at(row[4]), Boolean.TRUE.equals(row[5]), (String) row[6], revocable(achievement)));
            }
        }
        List<Object[]> misses = awards.rows("select week, level, excused_at from answer_series_miss"
                + " where person_id = ?1 order by week desc limit 1", person.id());
        ByHandDto.Miss miss = misses.isEmpty() || misses.get(0)[2] != null ? null
                : new ByHandDto.Miss(FactsLoader.date(misses.get(0)[0]), number(misses.get(0)[1]));
        AchievementSettings.View view = settings.view();
        if (view.out(person.id()) || view.off(teamId)) {
            // Of somebody who does not take part nothing shows (ERR-79)
            return new ByHandDto.Member(person, false, 0, 0, 0, null, List.of(), null);
        }
        return new ByHandDto.Member(person, true, evaluation.stored(person.id()).level(), mascot.points(person.id()),
                number(sum[0]), sum[1] == null ? null : at(sum[1]), recent, miss);
    }

    private static OffsetDateTime at(Object value) {
        return OffsetDateTime.ofInstant(FactsLoader.instant(value), BackendClock.ZONE);
    }

    private static int number(Object value) {
        return ((Number) value).intValue();
    }

    /** What can be given by hand: earned once or again and again; a beaten opponent needs a match. */
    static boolean givable(Achievement achievement) {
        return revocable(achievement) && achievement != Achievement.BEATEN;
    }

    /** What can be taken back: everything that is not counted (stars) and does not wander (challenge trophies). */
    static boolean revocable(Achievement achievement) {
        return achievement.kind == AchievementKind.ONCE || achievement.kind == AchievementKind.REPEAT;
    }

    // ------------------------------------------------------------------ Checks and writes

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

    private void insert(UUID person, String team, String achievement, String period, String subject, String note,
                        UUID by, Instant now) {
        em.createNativeQuery("""
                        insert into achievement_award (id, person_id, team_id, achievement, period, subject, earned_at,
                                                       given_by, note)
                        values (?1, ?2, cast(?3 as uuid), ?4, ?5, cast(?6 as varchar), ?7, ?8, cast(?9 as varchar))""")
                .setParameter(1, UUID.randomUUID()).setParameter(2, person).setParameter(3, team)
                .setParameter(4, achievement).setParameter(5, period).setParameter(6, subject).setParameter(7, now)
                .setParameter(8, by).setParameter(9, note).executeUpdate();
    }
}
