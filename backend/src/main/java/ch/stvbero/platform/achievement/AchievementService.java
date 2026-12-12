package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.AchievementDto.NewsKind;
import ch.stvbero.platform.achievement.SettingRules.Choice;
import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.person.Person;
import ch.stvbero.platform.core.person.PersonSummary;
import ch.stvbero.platform.core.team.TeamRole;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * What a person sees of her achievements (ERR-50 to ERR-53): the series, what she has per team and for the club,
 * and what is new. Everybody sees only her own.
 */
@ApplicationScoped
public class AchievementService {

    /** What the series tells, by the name it is stored under. */
    private static final Map<String, NewsKind> SERIES = Map.of(Awards.SERIES_UP, NewsKind.LEVEL_UP,
            Awards.SERIES_DOWN, NewsKind.LEVEL_DOWN, Awards.SERIES_BACK, NewsKind.WEEKS_LOST);

    @Inject
    BackendClock clock;

    @Inject
    AchievementSettings settings;

    @Inject
    Evaluation evaluation;

    @Inject
    Awards awards;

    @Inject
    MascotService mascot;

    @Inject
    Participation participation;

    public List<AchievementDto.Entry> catalogue() {
        Map<Achievement, List<MascotItem>> items = new EnumMap<>(Achievement.class);
        for (MascotItem item : MascotItem.values()) {
            if (item.source == ItemSource.ACHIEVEMENT) {
                items.computeIfAbsent(item.achievement, a -> new java.util.ArrayList<>()).add(item);
            }
        }
        return Arrays.stream(Achievement.values())
                .map(a -> AchievementDto.Entry.of(a, items.getOrDefault(a, List.of()))).toList();
    }

    /** Her achievements, brought up to date first. 404 while achievements are switched off. */
    public AchievementDto.Mine mine(CurrentUser user) {
        return of(user, user.personId());
    }

    /**
     * The achievements of a person, brought up to date first: everybody sees her own, coaches and admins those of
     * everybody (ERR-55). 404 while achievements are switched off, for the club or for her (ERR-78, ERR-79).
     */
    public AchievementDto.Mine of(CurrentUser user, UUID person) {
        if (!person.equals(user.personId())) {
            user.checkAllTeams();
        }
        if (!participation.of(person)) {
            throw DomainError.notFound("Die Errungenschaften sind ausgeschaltet.");
        }
        PersonSummary who = Person.<Person>findByIdOptional(person).map(PersonSummary::of)
                .orElseThrow(() -> DomainError.notFound("Diese Person gibt es nicht."));
        evaluation.evaluate(person);
        AchievementSettings.View view = settings.view();
        Audience audience = evaluation.audience(person);
        SeriesRules.State series = evaluation.stored(person);
        Map<UUID, List<AchievementDto.Earned>> earned = awards.earned(person);
        Set<UUID> mvpIn = mascot.mvpIn(person, view);
        // The MVP holds her title until the next match day has its own (ERR-44): her banner shows it
        earned.replaceAll((team, list) -> list.stream().map(e -> e.achievement() != Achievement.MVP ? e
                : new AchievementDto.Earned(e.achievement(), e.subject(), null, e.count(), e.value(), mvpIn.contains(team),
                        e.count(), null, e.lastEarnedAt(), e.fresh())).toList());
        List<AchievementDto.TeamBoard> teams = new ArrayList<>();
        for (Object[] row : awards.rows("""
                select m.team_id, ts.name, m.team_role from team_membership m join season s on s.id = m.season_id
                join team_season ts on ts.team_id = m.team_id and ts.season_id = m.season_id
                where m.person_id = ?1 and s.is_current order by lower(ts.name), m.team_id""", person)) {
            UUID teamId = (UUID) row[0];
            if (view.off(teamId)) {
                continue;
            }
            teams.add(new AchievementDto.TeamBoard(new AchievementDto.TeamRef(teamId, (String) row[1]),
                    view.junior(teamId), TeamRole.valueOf((String) row[2]), view.team(teamId),
                    earned.getOrDefault(teamId, List.of()),
                    settings.opponents(teamId)));
        }
        return new AchievementDto.Mine(who,
                new AchievementDto.Series(series.level(), series.weeks(), SeriesRules.weeksToNext(series.level()),
                        series.best(), series.total()),
                audience, mascot.points(person), mascot.outfit(person),
                MascotRules.forced(MascotService.titles(mvpIn)), mascot.shelf(person),
                new AchievementDto.Board(view.club(audience), earned.getOrDefault(null, List.of())), teams);
    }

    /** What is new for her; empty and {@code enabled: false} while achievements are switched off. */
    public AchievementDto.NewsList news(CurrentUser user) {
        UUID person = user.personId();
        if (!participation.of(person)) {
            return new AchievementDto.NewsList(false, 0, List.of());
        }
        evaluation.evaluate(person);
        AchievementSettings.View view = settings.view();
        Audience audience = evaluation.audience(person);
        List<AchievementDto.News> news = new ArrayList<>();
        for (Object[] row : awards.unseen(person)) {
            UUID teamId = (UUID) row[1];
            String name = (String) row[2];
            Integer level = row[5] == null ? null : ((Number) row[5]).intValue();
            OffsetDateTime at = OffsetDateTime.ofInstant(FactsLoader.instant(row[6]), BackendClock.ZONE);
            NewsKind series = SERIES.get(name);
            if (series != null) {
                news.add(new AchievementDto.News((UUID) row[0], series, null, null, null, null, level, null, null, at, null));
                continue;
            }
            Achievement achievement = AchievementSettings.known(name);
            if (achievement == null) {
                continue;
            }
            Choice choice = teamId != null ? view.team(teamId, achievement) : view.club(audience, achievement);
            if (!choice.enabled()) {
                continue;
            }
            NewsKind kind = Awards.star((String) row[3]) ? NewsKind.STAR
                    : Awards.trophy((String) row[3]) ? NewsKind.TROPHY : NewsKind.ACHIEVEMENT;
            String subject = (String) row[4];
            // A beaten opponent is told with the name the team gave it (ERR-35)
            String own = achievement == Achievement.BEATEN ? settings.opponentTitle(teamId, subject) : choice.name();
            news.add(new AchievementDto.News((UUID) row[0], kind, achievement, teamId, subject,
                    row[7] == null ? null : ((Number) row[7]).intValue(), level, choice.look(), own, at, null));
        }
        // Points a coach gave or took by hand (ERR-86)
        for (Object[] row : awards.rows("""
                select id, team_id, points, note, given_at from point_gift where person_id = ?1 and seen_at is null
                order by given_at, seq limit 30""", person)) {
            news.add(new AchievementDto.News((UUID) row[0], NewsKind.POINTS, null, (UUID) row[1], null, null, null, null,
                    (String) row[3], OffsetDateTime.ofInstant(FactsLoader.instant(row[4]), BackendClock.ZONE),
                    ((Number) row[2]).intValue()));
        }
        return new AchievementDto.NewsList(true, fresh(person, view, audience), news);
    }

    /** How many achievements she earned and has not looked at yet; what is switched off does not count (ERR-54). */
    private int fresh(UUID person, AchievementSettings.View view, Audience audience) {
        int fresh = 0;
        for (Object[] row : awards.fresh(person)) {
            Achievement achievement = AchievementSettings.known((String) row[1]);
            UUID teamId = (UUID) row[0];
            if (achievement != null
                    && (teamId != null ? view.team(teamId, achievement) : view.club(audience, achievement)).enabled()) {
                fresh += ((Number) row[2]).intValue();
            }
        }
        return fresh;
    }

    /** She has opened «Meine Errungenschaften»: nothing is new any more (ERR-54). */
    @Transactional
    public void viewed(CurrentUser user) {
        awards.viewed(user.personId(), clock.now());
    }

    @Transactional
    public void seen(CurrentUser user, List<UUID> ids) {
        awards.seen(user.personId(), ids, clock.now());
    }

    /** The easter egg (ERR-32): the page tells that the octopus was tapped eight times. */
    @Transactional
    public void mascot(CurrentUser user) {
        if (!participation.of(user.personId())) {
            return;
        }
        Instant now = clock.now();
        awards.givePerson(user.personId(), evaluation.audience(user.personId()),
                List.of(new Earned(user.personId(), Achievement.MASCOT, Periods.ONCE)), settings.view(), now);
    }
}
