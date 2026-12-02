package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.SettingRules.Choice;
import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.team.Team;
import ch.stvbero.platform.core.team.TeamSeason;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * What teams and the club chose for their achievements (ERR-02 to ERR-04): on or off, the look, an own name; the
 * mark «Juniorenteam»; and the names for beaten opponents (ERR-35). The coaches decide for a team (of any team,
 * RR-03), the admins for the club.
 */
@ApplicationScoped
public class AchievementSettings {

    @Inject
    EntityManager em;

    @Inject
    AchievementClub club;

    /** Every choice that was made, read once for a request. */
    public static final class View {

        private final Map<UUID, Map<Achievement, Choice>> teams = new HashMap<>();
        private final Map<Audience, Map<Achievement, Choice>> club = new EnumMap<>(Audience.class);
        private final Set<UUID> junior = new HashSet<>();
        private final Set<UUID> teamsOff = new HashSet<>();
        private final Set<UUID> peopleOff = new HashSet<>();

        public boolean junior(UUID teamId) {
            return junior.contains(teamId);
        }

        /** The team takes no part (ERR-78). */
        public boolean off(UUID teamId) {
            return teamsOff.contains(teamId);
        }

        /** The person has switched the achievements off for herself (ERR-79): nothing is given to her. */
        public boolean out(UUID person) {
            return peopleOff.contains(person);
        }

        /** What applies in the team: nothing is switched on in a team that takes no part (ERR-78). */
        public Choice team(UUID teamId, Achievement achievement) {
            Choice choice = chosen(teamId, achievement);
            return off(teamId) ? new Choice(false, choice.look(), choice.name()) : choice;
        }

        /** What the team chose, whether it takes part or not. */
        private Choice chosen(UUID teamId, Achievement achievement) {
            return SettingRules.effective(achievement, Audience.of(junior(teamId)),
                    teams.getOrDefault(teamId, Map.of()).get(achievement));
        }

        public Choice club(Audience audience, Achievement achievement) {
            return SettingRules.effective(achievement, audience, club.getOrDefault(audience, Map.of()).get(achievement));
        }

        /** Every achievement of the teams with what applies in this team. */
        public List<AchievementDto.Setting> team(UUID teamId) {
            return Arrays.stream(Achievement.values()).filter(a -> a.scope == AchievementScope.TEAM)
                    .map(a -> dto(a, chosen(teamId, a))).toList();
        }

        /** Every achievement of the club with what applies to this kind of team. */
        public List<AchievementDto.Setting> club(Audience audience) {
            return Arrays.stream(Achievement.values()).filter(a -> a.scope == AchievementScope.CLUB)
                    .map(a -> dto(a, club(audience, a))).toList();
        }
    }

    private static AchievementDto.Setting dto(Achievement achievement, Choice choice) {
        return new AchievementDto.Setting(achievement, choice.enabled(), choice.look(), choice.name());
    }

    public View view() {
        View view = new View();
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                "select team_id, audience, achievement, enabled, look, name from achievement_setting").getResultList();
        for (Object[] row : rows) {
            Achievement achievement = known((String) row[2]);
            if (achievement == null) {
                continue;
            }
            Choice choice = new Choice((Boolean) row[3], ((Number) row[4]).intValue(), (String) row[5]);
            if (row[0] != null) {
                view.teams.computeIfAbsent((UUID) row[0], k -> new EnumMap<>(Achievement.class)).put(achievement, choice);
            } else {
                view.club.computeIfAbsent(Audience.valueOf((String) row[1]), k -> new EnumMap<>(Achievement.class))
                        .put(achievement, choice);
            }
        }
        @SuppressWarnings("unchecked")
        List<UUID> junior = em.createNativeQuery("select id from team where junior").getResultList();
        view.junior.addAll(junior);
        @SuppressWarnings("unchecked")
        List<UUID> teamsOff = em.createNativeQuery("select id from team where achievements_off").getResultList();
        view.teamsOff.addAll(teamsOff);
        @SuppressWarnings("unchecked")
        List<UUID> peopleOff = em.createNativeQuery("select id from person where achievements_off").getResultList();
        view.peopleOff.addAll(peopleOff);
        return view;
    }

    /** An achievement stored under a name the catalogue no longer has is ignored. */
    static Achievement known(String name) {
        try {
            return Achievement.valueOf(name);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    /** Everything that can be set: every team of the current season and both kinds of team (coaches, admins). */
    public AchievementDto.Settings all(CurrentUser user) {
        user.checkAllTeams();
        View view = view();
        List<AchievementDto.TeamSettings> teams = new ArrayList<>();
        Season.current().ifPresent(season -> TeamSeason.<TeamSeason>list("season.id", season.id).stream()
                .sorted(Comparator.comparing((TeamSeason ts) -> ts.name, String.CASE_INSENSITIVE_ORDER))
                .forEach(ts -> teams.add(new AchievementDto.TeamSettings(
                        new AchievementDto.TeamRef(ts.team.id, ts.name), !view.off(ts.team.id), view.junior(ts.team.id),
                        view.team(ts.team.id),
                        opponents(ts.team.id)))));
        return new AchievementDto.Settings(club.enabled(), teams, Arrays.stream(Audience.values())
                .map(audience -> new AchievementDto.ClubSettings(audience, view.club(audience))).toList());
    }

    @Transactional
    public AchievementDto.Setting setTeam(CurrentUser user, UUID teamId, Achievement achievement,
                                          AchievementDto.SettingInput input) {
        user.checkAllTeams();
        team(teamId);
        Choice choice = SettingRules.checked(achievement, AchievementScope.TEAM, input.enabled(), input.look(),
                input.name());
        em.createNativeQuery("delete from achievement_setting where team_id = ?1 and achievement = ?2")
                .setParameter(1, teamId).setParameter(2, achievement.name()).executeUpdate();
        insert(teamId, null, achievement, choice);
        return dto(achievement, choice);
    }

    @Transactional
    public AchievementDto.Setting setClub(CurrentUser user, Audience audience, Achievement achievement,
                                          AchievementDto.SettingInput input) {
        user.checkAdmin();
        Choice choice = SettingRules.checked(achievement, AchievementScope.CLUB, input.enabled(), input.look(),
                input.name());
        em.createNativeQuery("delete from achievement_setting where audience = ?1 and achievement = ?2")
                .setParameter(1, audience.name()).setParameter(2, achievement.name()).executeUpdate();
        insert(null, audience, achievement, choice);
        return dto(achievement, choice);
    }

    private void insert(UUID teamId, Audience audience, Achievement achievement, Choice choice) {
        em.createNativeQuery("insert into achievement_setting (id, " + (teamId != null ? "team_id" : "audience")
                        + ", achievement, enabled, look, name) values (?1, ?2, ?3, ?4, ?5, ?6)")
                .setParameter(1, UUID.randomUUID()).setParameter(2, teamId != null ? teamId : audience.name())
                .setParameter(3, achievement.name()).setParameter(4, choice.enabled()).setParameter(5, choice.look())
                .setParameter(6, choice.name()).executeUpdate();
    }

    /** Marks a team as a junior team or not: it gets the tamer looks unless it picks others (ERR-03). */
    @Transactional
    public void setJunior(CurrentUser user, UUID teamId, boolean junior) {
        user.checkAllTeams();
        team(teamId).junior = junior;
    }

    /** The name for beating this opponent; without a title it is «<Gegner> besiegt» again (ERR-35). */
    @Transactional
    public void setOpponentTitle(CurrentUser user, UUID teamId, String opponent, String title) {
        user.checkAllTeams();
        team(teamId);
        String name = opponent.strip();
        em.createNativeQuery("delete from opponent_title where team_id = ?1 and opponent = ?2")
                .setParameter(1, teamId).setParameter(2, name).executeUpdate();
        String own = SettingRules.name(title);
        if (own != null) {
            em.createNativeQuery("insert into opponent_title (team_id, opponent, title) values (?1, ?2, ?3)")
                    .setParameter(1, teamId).setParameter(2, name).setParameter(3, own).executeUpdate();
        }
    }

    /**
     * The opponents of the team: everyone it has a match against in the current season and everyone it has a
     * title for, by name.
     */
    public List<AchievementDto.OpponentTitle> opponents(UUID teamId) {
        Map<String, String> titles = new LinkedHashMap<>();
        @SuppressWarnings("unchecked")
        List<String> opponents = em.createNativeQuery("""
                        select distinct m.opponent from match m join event e on e.id = m.event_id
                        join event_team et on et.event_id = e.id join season s on s.id = e.season_id
                        where et.team_id = ?1 and s.is_current and m.opponent is not null""")
                .setParameter(1, teamId).getResultList();
        opponents.forEach(opponent -> titles.put(opponent.strip(), null));
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("select opponent, title from opponent_title where team_id = ?1")
                .setParameter(1, teamId).getResultList();
        rows.forEach(row -> titles.put((String) row[0], (String) row[1]));
        return titles.entrySet().stream().sorted(Map.Entry.comparingByKey(String.CASE_INSENSITIVE_ORDER))
                .map(e -> new AchievementDto.OpponentTitle(e.getKey(), e.getValue())).toList();
    }

    /** The own name of a team for beating this opponent, or {@code null}. */
    public String opponentTitle(UUID teamId, String opponent) {
        @SuppressWarnings("unchecked")
        List<String> titles = em.createNativeQuery("select title from opponent_title where team_id = ?1 and opponent = ?2")
                .setParameter(1, teamId).setParameter(2, opponent == null ? "" : opponent.strip()).getResultList();
        return titles.isEmpty() ? null : titles.get(0);
    }

    private static Team team(UUID teamId) {
        return Team.<Team>findByIdOptional(teamId)
                .orElseThrow(() -> DomainError.notFound("Dieses Team gibt es nicht."));
    }
}
