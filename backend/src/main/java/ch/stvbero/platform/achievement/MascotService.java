package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.MascotRules.Has;
import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.line.GroupDto;
import ch.stvbero.platform.core.person.PersonSummary;
import ch.stvbero.platform.core.team.GroupType;
import ch.stvbero.platform.core.team.TeamRole;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * The mascot of a person (ERR-60 to ERR-66): her points, the gadgets she has, what the mascot wears, how her shelf
 * of trophies is arranged and what she buys in the shop. Everybody dresses and arranges only her own.
 */
@ApplicationScoped
public class MascotService {

    private static final String OUTFIT = "skin, background, hat, glasses, neck, hand, blade, grip, topper, friend, animation";
    private static final String SHELF = "shelf_board";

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
    VoteService votes;

    @Inject
    Participation participation;

    /** The wardrobe and the shop. 404 while achievements are switched off. */
    @Transactional
    public MascotDto.Wardrobe wardrobe(CurrentUser user) {
        checkOn(user);
        return read(user);
    }

    /** Dresses the mascot. What is left out is taken off. */
    @Transactional
    public MascotDto.Wardrobe wear(CurrentUser user, MascotDto.Outfit outfit) {
        checkOn(user);
        lock(user.personId());
        MascotRules.checkOutfit(outfit, has(user.personId()));
        StickSide side = outfit.stick() == null ? StickSide.RIGHT : outfit.stick();
        store("automatic = false, stick_side = '" + side.name() + "', " + assignments(OUTFIT),
                MascotRules.worn(outfit).values(), user.personId());
        return read(user);
    }

    /** Back to what belongs to her level of the series. */
    @Transactional
    public MascotDto.Wardrobe automatic(CurrentUser user) {
        checkOn(user);
        lock(user.personId());
        em.createNativeQuery("update mascot set automatic = true where person_id = ?1")
                .setParameter(1, user.personId()).executeUpdate();
        return read(user);
    }

    /** Picks the look of the shelf of trophies (ERR-65); without a board it is the plain one. */
    @Transactional
    public MascotDto.Wardrobe arrange(CurrentUser user, MascotDto.Shelf shelf) {
        checkOn(user);
        lock(user.personId());
        MascotRules.checkShelf(shelf, has(user.personId()));
        store(assignments(SHELF), MascotRules.placed(shelf).values(), user.personId());
        return read(user);
    }

    /** Buys a gadget with points (ERR-62). Buying what she already has changes nothing. */
    @Transactional
    public MascotDto.Wardrobe buy(CurrentUser user, MascotItem item) {
        checkOn(user);
        UUID person = user.personId();
        // One purchase of a person at a time: two at once must not spend the same points
        lock(person);
        if (!has(user.personId()).bought().contains(item)) {
            MascotRules.checkPurchase(item, points(person) - spent(person));
            em.createNativeQuery("insert into mascot_purchase (person_id, item, price, bought_at) values (?1, ?2, ?3, ?4)")
                    .setParameter(1, person).setParameter(2, item.name()).setParameter(3, item.price)
                    .setParameter(4, clock.now()).executeUpdate();
        }
        return read(user);
    }

    /**
     * Takes off what the person no longer has (ERR-74): once an award is taken back, its gadget leaves her mascot
     * and her shelf, for her and for everybody who sees them. A level and what she bought are never lost.
     */
    void takeOffWhatIsGone(UUID person) {
        String[] columns = (OUTFIT + ", " + SHELF).split(", ");
        List<Object[]> rows = awards.rows("select " + OUTFIT + ", " + SHELF + " from mascot where person_id = ?1 for update",
                person);
        if (rows.isEmpty()) {
            return;
        }
        Has has = has(person);
        for (int i = 0; i < columns.length; i++) {
            MascotItem item = item(rows.get(0)[i]);
            if (item != null && !MascotRules.owned(item, has)) {
                em.createNativeQuery("update mascot set " + columns[i] + " = null where person_id = ?1")
                        .setParameter(1, person).executeUpdate();
            }
        }
    }

    /** What the mascot of the person wears, or {@code null} while it wears what belongs to her level. */
    MascotDto.Outfit outfit(UUID person) {
        List<Object[]> rows = awards.rows("select automatic, stick_side, " + OUTFIT + " from mascot where person_id = ?1",
                person);
        return rows.isEmpty() || Boolean.TRUE.equals(rows.get(0)[0]) ? null : outfit(rows.get(0), 1);
    }

    /** An outfit from a row: the side of the stick at {@code from}, then the columns of {@link #OUTFIT}. */
    private static MascotDto.Outfit outfit(Object[] row, int from) {
        StickSide side = "LEFT".equals(row[from]) ? StickSide.LEFT : StickSide.RIGHT;
        return new MascotDto.Outfit(item(row[from + 1]), item(row[from + 2]), item(row[from + 3]), item(row[from + 4]),
                item(row[from + 5]), item(row[from + 6]), side, item(row[from + 7]), item(row[from + 8]),
                item(row[from + 9]), item(row[from + 10]), item(row[from + 11]));
    }

    /** How the shelf of the person is arranged; nothing chosen without a row. */
    MascotDto.Shelf shelf(UUID person) {
        List<Object> rows = awards.column("select " + SHELF + " from mascot where person_id = ?1", person);
        if (rows.isEmpty()) {
            return MascotDto.Shelf.EMPTY;
        }
        return new MascotDto.Shelf(item(rows.get(0)));
    }

    /** The teams in which the person is the MVP of the last match day right now (ERR-44). */
    Set<UUID> mvpIn(UUID person, AchievementSettings.View view) {
        return votes.mvps(view).stream().filter(mvp -> mvp.person().id().equals(person))
                .map(AchievementDto.Mvp::teamId).collect(Collectors.toSet());
    }

    /** What a mascot wears, as it is stored: the columns every list of mascots begins with. */
    private static final String WORN = """
            select p.id, coalesce(s.level, 0), coalesce(m.automatic, true), m.stick_side, m.skin, m.background,
                   m.hat, m.glasses, m.neck, m.hand, m.blade, m.grip, m.topper, m.friend, m.animation""";

    /**
     * The mascot of everybody who is in a team of the current season and takes part, for the lists of the teams
     * (ERR-67). Empty while achievements are switched off.
     */
    public List<MascotDto.PersonMascot> all() {
        if (!club.enabled()) {
            return List.of();
        }
        Set<UUID> mvps = mvps();
        return awards.rows(WORN + """

                from person p left join answer_series s on s.person_id = p.id left join mascot m on m.person_id = p.id
                where not p.achievements_off
                  and exists (select 1 from team_membership tm join season se on se.id = tm.season_id
                              join team t on t.id = tm.team_id
                              where tm.person_id = p.id and se.is_current and not t.achievements_off)
                order by p.id""").stream().map(row -> mascot(row, mvps)).toList();
    }

    /**
     * The «Teamfoto» (ERR-80): the mascot of every member of the team who takes part. For its members, coaches and
     * admins; 404 while the team takes no part, or the member who asks does not.
     */
    public MascotDto.TeamPhoto photo(CurrentUser user, UUID teamId) {
        List<Object> name = awards.column("""
                select ts.name from team_season ts join season s on s.id = ts.season_id
                where ts.team_id = ?1 and s.is_current""", teamId);
        if (name.isEmpty()) {
            throw DomainError.notFound("Dieses Team gibt es nicht.");
        }
        boolean member = !awards.column("""
                select 1 from team_membership m join season s on s.id = m.season_id
                where m.team_id = ?1 and m.person_id = ?2 and s.is_current""", teamId, user.personId()).isEmpty();
        if (!user.allTeams() && !member) {
            throw DomainError.forbidden();
        }
        if (!club.enabled() || settings.view().off(teamId)) {
            throw DomainError.notFound("Die Errungenschaften sind in diesem Team ausgeschaltet.");
        }
        if (!user.allTeams() && !participation.of(user.personId())) {
            throw DomainError.notFound("Die Errungenschaften sind für dich ausgeschaltet.");
        }
        Set<UUID> mvps = mvps();
        List<MascotDto.PhotoMember> members = awards.rows(WORN + """
                , p.first_name, p.last_name, tm.team_role, g.id as group_id, g.type, g.name, g.sort_order
                from team_membership tm join season se on se.id = tm.season_id join person p on p.id = tm.person_id
                left join answer_series s on s.person_id = p.id left join mascot m on m.person_id = p.id
                left join group_assignment ga on ga.team_membership_id = tm.id left join line_group g on g.id = ga.group_id
                where tm.team_id = ?1 and se.is_current and not p.achievements_off
                order by lower(p.last_name), lower(p.first_name), p.id""", teamId).stream()
                .map(row -> new MascotDto.PhotoMember(new PersonSummary((UUID) row[0], (String) row[15], (String) row[16]),
                        TeamRole.valueOf((String) row[17]), group(row, 18), mascot(row, mvps))).toList();
        return new MascotDto.TeamPhoto(new AchievementDto.TeamRef(teamId, (String) name.get(0)), members);
    }

    /** The line or the goalie group of a member, from the four columns of it; null without one. */
    private static GroupDto group(Object[] row, int at) {
        return row[at] == null ? null : new GroupDto((UUID) row[at], GroupType.valueOf((String) row[at + 1]),
                (String) row[at + 2], row[at + 3] == null ? null : ((Number) row[at + 3]).intValue());
    }

    /** Everybody who is the MVP of a team right now and wears its design (ERR-66). */
    private Set<UUID> mvps() {
        return votes.mvps(settings.view()).stream().map(mvp -> mvp.person().id()).collect(Collectors.toSet());
    }

    private static MascotDto.PersonMascot mascot(Object[] row, Set<UUID> mvps) {
        UUID person = (UUID) row[0];
        return new MascotDto.PersonMascot(person, ((Number) row[1]).intValue(),
                Boolean.TRUE.equals(row[2]) ? null : outfit(row, 3),
                mvps.contains(person) ? MascotRules.forced(EnumSet.of(Achievement.MVP)) : null);
    }

    /** The titles the person holds right now and wears a design for (ERR-66). */
    static Set<Achievement> titles(Set<UUID> mvpIn) {
        return mvpIn.isEmpty() ? EnumSet.noneOf(Achievement.class) : EnumSet.of(Achievement.MVP);
    }

    /**
     * The points of a person (ERR-36): what every award gave when it was given (E-252). Changing the points of an
     * achievement or switching it off later changes nothing; what a coach takes back no longer counts. Points a
     * coach gave or took by hand count too (ERR-86).
     */
    int points(UUID person) {
        return ((Number) awards.column("""
                select coalesce((select sum(points) from achievement_award where person_id = ?1 and revoked_at is null), 0)
                     + coalesce((select sum(points) from point_gift where person_id = ?1), 0)""", person).get(0))
                .intValue();
    }

    private int spent(UUID person) {
        return ((Number) awards.column("select coalesce(sum(price), 0) from mascot_purchase where person_id = ?1", person)
                .get(0)).intValue();
    }

    private MascotDto.Wardrobe read(CurrentUser user) {
        UUID person = user.personId();
        Has has = has(user.personId());
        int points = points(person);
        int spent = spent(person);
        return new MascotDto.Wardrobe(points, spent, points - spent, outfit(person), MascotRules.forced(has.titles()),
                shelf(person), Arrays.stream(MascotItem.values())
                .map(item -> MascotDto.Item.of(item, MascotRules.owned(item, has))).toList());
    }

    private Has has(UUID person) {
        Set<Achievement> earned = EnumSet.noneOf(Achievement.class);
        Map<Achievement, Integer> stars = new java.util.EnumMap<>(Achievement.class);
        Map<OpponentRewards.Key, Integer> beaten = new java.util.HashMap<>();
        // What a coach took back gives no gadget (ERR-74)
        for (Object[] row : awards.rows("select achievement, subject, max(level), season, count(*) from achievement_award"
                + " where person_id = ?1 and revoked_at is null group by achievement, subject, season, team_id", person)) {
            Achievement achievement = AchievementSettings.known((String) row[0]);
            if (achievement == null) {
                continue;
            }
            earned.add(achievement);
            if (row[2] != null) {
                stars.merge(achievement, ((Number) row[2]).intValue(), Math::max);
            }
            if (achievement == Achievement.BEATEN && row[1] != null) {
                // The wins of a season against an opponent: the most of any team (ERR-35)
                beaten.merge(OpponentRewards.Key.of(row[3] == null ? null : ((Number) row[3]).intValue(),
                        (String) row[1]), ((Number) row[4]).intValue(), Math::max);
            }
        }
        Set<MascotItem> bought = EnumSet.noneOf(MascotItem.class);
        for (Object name : awards.column("select item from mascot_purchase where person_id = ?1", person)) {
            MascotItem item = item(name);
            if (item != null) {
                bought.add(item);
            }
        }
        return new Has(evaluation.stored(person).best(), earned, stars, beaten, bought,
                titles(mvpIn(person, settings.view())));
    }

    /** A gadget stored under a name the catalogue no longer has is ignored. */
    private static MascotItem item(Object name) {
        try {
            return name == null ? null : MascotItem.valueOf((String) name);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    /** «a = cast(?1 as varchar), b = cast(?2 as varchar)»: the casts tell the database the type of a null. */
    private static String assignments(String columns) {
        String[] names = columns.split(", ");
        List<String> parts = new ArrayList<>();
        for (int i = 0; i < names.length; i++) {
            parts.add(names[i] + " = cast(?" + (i + 1) + " as varchar)");
        }
        return String.join(", ", parts);
    }

    private void store(String assignments, Collection<MascotItem> items, UUID person) {
        var query = em.createNativeQuery("update mascot set " + assignments + " where person_id = ?" + (items.size() + 1));
        int position = 1;
        for (MascotItem item : items) {
            query.setParameter(position++, item == null ? null : item.name());
        }
        query.setParameter(position, person).executeUpdate();
    }

    /** The row of the person, created if need be and locked until the transaction ends. */
    private void lock(UUID person) {
        em.createNativeQuery("insert into mascot (person_id) values (?1) on conflict (person_id) do nothing")
                .setParameter(1, person).executeUpdate();
        awards.column("select person_id from mascot where person_id = ?1 for update", person);
    }

    private void checkOn(CurrentUser user) {
        if (!participation.of(user.personId())) {
            throw DomainError.notFound("Die Errungenschaften sind ausgeschaltet.");
        }
    }
}
