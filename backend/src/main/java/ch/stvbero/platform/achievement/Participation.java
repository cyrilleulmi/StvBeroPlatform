package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.person.Person;
import ch.stvbero.platform.core.team.Team;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Who takes part in the achievements (ERR-78, ERR-79): a team can switch all of it off, and so can every person
 * for herself. Who does not take part sees nothing of the achievements and gets nothing; nothing is deleted, so
 * that everything is back when it is switched on again.
 */
@ApplicationScoped
public class Participation {

    @Inject
    EntityManager em;

    @Inject
    AchievementClub club;

    @Inject
    BackendClock clock;

    @Inject
    Awards awards;

    /**
     * A person takes part while the club has achievements switched on, she has not switched them off herself, and
     * one of her teams of the current season takes part; in no team at all she takes part too.
     */
    static boolean takesPart(boolean club, boolean mine, int teams, int teamsOn) {
        return club && mine && (teams == 0 || teamsOn > 0);
    }

    public boolean of(UUID person) {
        if (!club.enabled()) {
            return false;
        }
        List<Object[]> rows = awards.rows("""
                select p.achievements_off, count(m.team_id), count(m.team_id) filter (where not t.achievements_off)
                from person p
                left join (team_membership m join season s on s.id = m.season_id and s.is_current
                           join team t on t.id = m.team_id) on m.person_id = p.id
                where p.id = ?1 group by p.id""", person);
        return !rows.isEmpty() && takesPart(true, !Boolean.TRUE.equals(rows.get(0)[0]),
                ((Number) rows.get(0)[1]).intValue(), ((Number) rows.get(0)[2]).intValue());
    }

    /** The switch of the logged-in person and her teams of the current season. */
    public AchievementDto.Participation mine(CurrentUser user) {
        Person person = Person.findById(user.personId());
        List<AchievementDto.TeamParticipation> teams = new ArrayList<>();
        for (Object[] row : awards.rows("""
                select m.team_id, ts.name, t.achievements_off from team_membership m
                join season s on s.id = m.season_id join team t on t.id = m.team_id
                join team_season ts on ts.team_id = m.team_id and ts.season_id = m.season_id
                where m.person_id = ?1 and s.is_current order by lower(ts.name), m.team_id""", user.personId())) {
            teams.add(new AchievementDto.TeamParticipation(new AchievementDto.TeamRef((UUID) row[0], (String) row[1]),
                    !Boolean.TRUE.equals(row[2])));
        }
        boolean on = club.enabled();
        return new AchievementDto.Participation(on, !person.achievementsOff, takesPart(on, !person.achievementsOff,
                teams.size(), (int) teams.stream().filter(AchievementDto.TeamParticipation::enabled).count()), teams);
    }

    /** She switches the achievements on or off for herself (ERR-79). */
    @Transactional
    public AchievementDto.Participation setMine(CurrentUser user, boolean enabled) {
        resumed(List.of(user.personId()), () -> Person.<Person>findById(user.personId()).achievementsOff = !enabled);
        return mine(user);
    }

    /** A team takes part or not (ERR-78): coaches of any team and admins. */
    @Transactional
    public void setTeam(CurrentUser user, UUID teamId, boolean enabled) {
        user.checkAllTeams();
        Team team = Team.<Team>findByIdOptional(teamId)
                .orElseThrow(() -> DomainError.notFound("Dieses Team gibt es nicht."));
        List<UUID> members = awards.column("""
                select m.person_id from team_membership m join season s on s.id = m.season_id
                where m.team_id = ?1 and s.is_current""", teamId).stream().map(UUID.class::cast).toList();
        resumed(members, () -> team.achievementsOff = !enabled);
    }

    /**
     * Makes a change and lets the series of everybody who takes part again because of it go on where it stood: the
     * weeks in between are neither a step nor a fall (ERR-79).
     */
    private void resumed(Collection<UUID> people, Runnable change) {
        List<UUID> out = people.stream().filter(person -> !of(person)).toList();
        change.run();
        em.flush();
        LocalDate thisWeek = Periods.monday(Periods.day(clock.now()));
        out.stream().filter(this::of).forEach(person -> em.createNativeQuery("""
                        insert into answer_series (person_id, counted_to) values (?1, ?2)
                        on conflict (person_id) do update set counted_to = excluded.counted_to
                        where answer_series.counted_to < excluded.counted_to""")
                .setParameter(1, person).setParameter(2, thisWeek).executeUpdate());
    }
}
