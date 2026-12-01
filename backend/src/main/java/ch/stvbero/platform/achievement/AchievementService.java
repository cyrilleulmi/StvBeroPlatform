package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.AchievementDto.NewsKind;
import ch.stvbero.platform.achievement.SettingRules.Choice;
import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * What a person sees of her achievements (ERR-50 to ERR-53): the series, what she has per team and for the club,
 * and what is new. Everybody sees only her own.
 */
@ApplicationScoped
public class AchievementService {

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

    public List<AchievementDto.Entry> catalogue() {
        return Arrays.stream(Achievement.values()).map(AchievementDto.Entry::of).toList();
    }

    /** Her achievements, brought up to date first. 404 while achievements are switched off. */
    public AchievementDto.Mine mine(CurrentUser user) {
        if (!club.enabled()) {
            throw DomainError.notFound("Die Errungenschaften sind ausgeschaltet.");
        }
        UUID person = user.personId();
        evaluation.evaluate(person);
        AchievementSettings.View view = settings.view();
        Audience audience = evaluation.audience(person);
        SeriesRules.State series = evaluation.stored(person);
        Map<UUID, List<AchievementDto.Earned>> earned = awards.earned(person);
        List<AchievementDto.TeamBoard> teams = new ArrayList<>();
        for (Object[] row : awards.rows("""
                select m.team_id, ts.name from team_membership m join season s on s.id = m.season_id
                join team_season ts on ts.team_id = m.team_id and ts.season_id = m.season_id
                where m.person_id = ?1 and s.is_current order by lower(ts.name), m.team_id""", person)) {
            UUID teamId = (UUID) row[0];
            teams.add(new AchievementDto.TeamBoard(new AchievementDto.TeamRef(teamId, (String) row[1]),
                    view.junior(teamId), view.team(teamId), earned.getOrDefault(teamId, List.of()),
                    settings.opponents(teamId)));
        }
        return new AchievementDto.Mine(
                new AchievementDto.Series(series.level(), series.weeks(), SeriesRules.weeksToNext(series.level()),
                        series.best(), series.total()),
                audience, new AchievementDto.Board(view.club(audience), earned.getOrDefault(null, List.of())), teams);
    }

    /** What is new for her; empty and {@code enabled: false} while achievements are switched off. */
    public AchievementDto.NewsList news(CurrentUser user) {
        if (!club.enabled()) {
            return new AchievementDto.NewsList(false, List.of());
        }
        UUID person = user.personId();
        evaluation.evaluate(person);
        AchievementSettings.View view = settings.view();
        Audience audience = evaluation.audience(person);
        List<AchievementDto.News> news = new ArrayList<>();
        for (Object[] row : awards.unseen(person)) {
            UUID teamId = (UUID) row[1];
            String name = (String) row[2];
            Integer level = row[5] == null ? null : ((Number) row[5]).intValue();
            OffsetDateTime at = OffsetDateTime.ofInstant(FactsLoader.instant(row[6]), BackendClock.ZONE);
            if (Awards.SERIES_UP.equals(name) || Awards.SERIES_DOWN.equals(name)) {
                news.add(new AchievementDto.News((UUID) row[0], Awards.SERIES_UP.equals(name) ? NewsKind.LEVEL_UP
                        : NewsKind.LEVEL_DOWN, null, null, null, level, null, null, at));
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
                    : achievement.kind == AchievementKind.HOLDER ? NewsKind.TROPHY : NewsKind.ACHIEVEMENT;
            String subject = (String) row[4];
            // A beaten opponent is told with the name the team gave it (ERR-35)
            String own = achievement == Achievement.BEATEN ? settings.opponentTitle(teamId, subject) : choice.name();
            news.add(new AchievementDto.News((UUID) row[0], kind, achievement, teamId, subject, level, choice.look(),
                    own, at));
        }
        return new AchievementDto.NewsList(true, news);
    }

    @Transactional
    public void seen(CurrentUser user, List<UUID> ids) {
        awards.seen(user.personId(), ids, clock.now());
    }

    /** The easter egg (ERR-32): the page tells that the octopus was tapped eight times. */
    @Transactional
    public void mascot(CurrentUser user) {
        if (!club.enabled()) {
            return;
        }
        Instant now = clock.now();
        awards.givePerson(user.personId(), evaluation.audience(user.personId()),
                List.of(new Earned(user.personId(), Achievement.MASCOT, Periods.ONCE)), settings.view(), now);
    }
}
