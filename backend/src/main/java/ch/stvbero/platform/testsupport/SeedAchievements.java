package ch.stvbero.platform.testsupport;

import ch.stvbero.platform.achievement.Achievement;
import ch.stvbero.platform.achievement.ItemSource;
import ch.stvbero.platform.achievement.MascotItem;
import ch.stvbero.platform.achievement.MascotSlot;
import ch.stvbero.platform.achievement.SeriesRules;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.person.PictureRules;
import io.quarkus.arc.properties.IfBuildProperty;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import jakarta.transaction.Transactional;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Achievements in the club data set (ERR): switched on since the start of the season, so that what happened in it
 * counts; the junior teams marked; the women's teams with the cake instead of the beer and with names for the
 * opponents they beat, and answers to their match days that are over, so that somebody beat them; the first men's team with every «Löli» switched on; a made-up series for everybody on the
 * short steps and a few cheap gadgets of the shop for two of three, so that mascots can be seen but nothing that is
 * hard to get (E-246: the previews are for people); and a player with the special permission for every practice of
 * the last weeks that no coach came to, so that somebody led it (ERR-30); «Junioren E» takes no part, Livia Zemp has
 * switched the achievements off for herself, Julia Suter shows her initials and Chiara Steiner a photo (ERR-78, ERR-79,
 * ERR-81). The test data set has achievements switched off, like a club
 * that has not decided yet (ERR-01).
 */
@ApplicationScoped
@IfBuildProperty(name = "stv.test-support", stringValue = "true")
public class SeedAchievements {

    private static final int HERREN_1 = 1;
    private static final int DAMEN_1 = 3;
    private static final int DAMEN_2 = 4;
    private static final int JUNIOREN_E = 9;

    /** The made-up series stays on the short steps: at most nine weeks on time, nothing of the long steps (E-246). */
    static final int EASY_LEVEL = 6;
    /** What a gadget of the shop costs at most to be given and worn in this data set (E-246). */
    static final int CHEAP = 50;
    /** The places a given gadget is worn in. A colour and the parts of the stick always, the others now and then. */
    private static final List<MascotSlot> DRESSED = List.of(MascotSlot.SKIN, MascotSlot.HAT, MascotSlot.GLASSES,
            MascotSlot.NECK, MascotSlot.HAND, MascotSlot.BLADE, MascotSlot.GRIP, MascotSlot.TOPPER);
    private static final List<MascotSlot> ALWAYS = List.of(MascotSlot.SKIN, MascotSlot.BLADE, MascotSlot.GRIP);

    /**
     * The names for the opponents of «Damen KF 1. Liga», as Cyrille set them (E-217). «Schatrine Bellach» has none:
     * a cup opponent, beaten it is «Schatrine Bellach besiegt».
     */
    static final Map<String, String> DAMEN_1_OPPONENTS = Map.ofEntries(
            Map.entry("Chilis Rümlang-Regensdorf", "Entschärft"),
            Map.entry("ESV Eschenbach", "Bachab"),
            Map.entry("I. M. Davos-Klosters", "Murmeli ausgestopft"),
            Map.entry("Legion Wasserschloss", "Veni, vidi, vici"),
            Map.entry("Red Devils March-Höfe", "Exorzist"),
            Map.entry("UH Appenzell II", "Geheimrezept geknackt"),
            Map.entry("UHC Winterthur United", "Disunited"),
            Map.entry("UHCevi Gossau", "Gos-Down"),
            Map.entry("Unihockey Erfunden", "Frei erfunden"),
            Map.entry("Vipers InnerSchwyz", "Entgiftet"),
            Map.entry("Wild Goose", "Gansabhouet"));

    /** Proposals for the opponents of «Damen KF 3. Liga II». */
    static final Map<String, String> DAMEN_2_OPPONENTS = Map.of(
            "Black Creek Schwarzenbach", "Wir sind die Häuptlinge",
            "ESV Eschenbach", "Bachab",
            "HC Weggis-Küssnacht", "Gute Nacht, Küssnacht",
            "UHC JW Sursee 86 II", "Gruess a d Nochbere",
            "UHC Pinguin Schötz", "Aufs Glatteis geführt",
            "UH Eagles Sementina", "Flügel gestutzt",
            "Unihockey Limmattal", "Talfahrt",
            "Unihockey Ruswil", "Mer hend die schönste Chüeh!");

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    /**
     * The test data set is a club that switched achievements off before it used them (docs/test-data.md): the tests
     * of everything else see no achievements, and a test of the achievements switches them on (ERR-01, E-248).
     */
    @Transactional
    public void test() {
        sql("insert into achievement_club (only_row, enabled) values (true, false)");
    }

    @Transactional
    public void club() {
        LocalDate today = clock.now().atZone(BackendClock.ZONE).toLocalDate();
        sql("insert into achievement_club (only_row, enabled, started_on) values (true, true, ?)", ClubSeason.of(today).start());
        for (ClubSeed.ClubTeam team : ClubSeed.TEAMS) {
            if (!team.adults()) {
                sql("update team set junior = true where id = ?", Seed.teamId(team.nr()));
            }
        }
        // The women take the cake, the men keep the beer: a choice of the teams, nothing the app derives
        for (int team : List.of(DAMEN_1, DAMEN_2)) {
            setting(team, Achievement.TENTH_GOAL, true, 1);
        }
        DAMEN_1_OPPONENTS.forEach((opponent, title) -> opponent(DAMEN_1, opponent, title));
        DAMEN_2_OPPONENTS.forEach((opponent, title) -> opponent(DAMEN_2, opponent, title));
        for (Achievement achievement : Achievement.values()) {
            if (achievement.loeli() && achievement.computed()) {
                setting(HERREN_1, achievement, true, 0);
            }
        }
        series(today);
        leads(clock.now());
        // Who takes no part, and who picked another picture than her mascot (ERR-78, ERR-79, ERR-81)
        sql("update team set achievements_off = true where id = ?", Seed.teamId(JUNIOREN_E));
        sql("update person set achievements_off = true where id = (select person_id from account where login_key = ?)",
                "livia");
        sql("update person set picture = 'INITIALS' where id = (select person_id from account where login_key = ?)",
                "julia");
        photo("chiara");
    }

    /** A drawn face as the photo of a person, so that the lists show one (ERR-81). */
    private void photo(String loginKey) {
        int size = PictureRules.SIZE;
        BufferedImage image = new BufferedImage(size, size, BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < size; y++) {
            for (int x = 0; x < size; x++) {
                double dx = x - size / 2.0;
                double dy = y - size / 2.0 - 10;
                double fromMiddle = Math.hypot(dx, dy);
                boolean eye = Math.hypot(Math.abs(dx) - 30, dy + 12) < 9;
                boolean smile = Math.abs(Math.hypot(dx, dy - 6) - 44) < 4 && dy > 26;
                boolean hair = Math.hypot(dx, dy + 14) < 100 && dy < -44;
                image.setRGB(x, y, eye ? 0x343a40 : smile ? 0xc92a2a : hair ? 0x6b4226
                        : fromMiddle < 88 ? 0xffd8a8 : 0x74c0fc + (y / 6 << 16));
            }
        }
        try {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            ImageIO.write(image, "jpg", bytes);
            sql("""
                    insert into person_photo (person_id, image, changed_at)
                    select person_id, ?, ? from account where login_key = ?""", bytes.toByteArray(), clock.now(), loginKey);
            sql("update person set picture = 'PHOTO' where id = (select person_id from account where login_key = ?)",
                    loginKey);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    /**
     * Where no coach of a team came to a practice of the last four weeks, a coach gave a player who was there the
     * special permission for it two days before (RR-09): she led it. Practices with an attendance check are left out.
     */
    private void leads(Instant now) {
        sql("""
                insert into event_grant (event_id, person_id, granted_by, granted_at)
                select e.id,
                       (select r.person_id from response r join team_membership m on m.person_id = r.person_id
                         where r.event_id = e.id and r.status = 'ATTENDING' and m.team_id = et.team_id
                           and m.season_id = e.season_id and m.team_role = 'PLAYER'
                         order by md5(r.person_id::text || e.id::text) limit 1),
                       (select m.person_id from team_membership m where m.team_id = et.team_id
                           and m.season_id = e.season_id and m.team_role = 'COACH' order by m.person_id limit 1),
                       e.starts_at - interval '2 days'
                from event e join event_team et on et.event_id = e.id
                where e.type = 'PRACTICE' and e.status = 'PLANNED' and e.ends_at <= ? and e.starts_at >= ?
                  and not e.attendance_check
                  and exists (select 1 from response r join team_membership m on m.person_id = r.person_id
                               where r.event_id = e.id and r.status = 'ATTENDING' and m.team_id = et.team_id
                                 and m.season_id = e.season_id and m.team_role = 'PLAYER')
                  and not exists (select 1 from response r join team_membership m on m.person_id = r.person_id
                               where r.event_id = e.id and r.status = 'ATTENDING' and m.team_id = et.team_id
                                 and m.season_id = e.season_id and m.team_role = 'COACH')
                on conflict do nothing""", now, now.minus(Duration.ofDays(28)));
    }

    /**
     * The match days of the two women's teams come from swiss unihockey after the start, without an answer. Eight
     * of ten members answered «dabei» to each one that is over, a week before: so the wins give their banners and
     * with them the gadgets of the beaten opponents (ERR-35).
     */
    @Transactional
    public void wereAtTheirMatchDays() {
        sql("""
                insert into response (event_id, person_id, status, changed_at, late_cancellation)
                select e.id, m.person_id, 'ATTENDING', e.starts_at - interval '7 days', false
                from event e join event_team et on et.event_id = e.id
                join team_membership m on m.team_id = et.team_id and m.season_id = e.season_id
                where et.team_id in (?, ?) and e.type = 'MATCH_DAY' and e.status = 'PLANNED' and e.ends_at <= ?
                  and mod(abs(hashtext(m.person_id::text || e.id::text)), 10) < 8
                on conflict do nothing""", Seed.teamId(DAMEN_1), Seed.teamId(DAMEN_2), clock.now());
    }

    /** A series for everybody, always the same for the same person: levels 0 to 10, some of them lost again. */
    private void series(LocalDate today) {
        LocalDate thisWeek = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        @SuppressWarnings("unchecked")
        List<UUID> persons = em.createNativeQuery("select id from person order by id").getResultList();
        for (UUID person : persons) {
            int roll = Math.floorMod(person.hashCode() * 31 + 7, 1000);
            int level = roll % (EASY_LEVEL + 1);
            int best = Math.min(EASY_LEVEL, level + roll % 3);
            int weeks = roll % SeriesRules.weeksToNext(level);
            int total = weeks + roll % 5;
            for (int reached = 0; reached < best; reached++) {
                total += SeriesRules.weeksToNext(reached);
            }
            sql("insert into answer_series (person_id, level, weeks, best, total, counted_to) values (?, ?, ?, ?, ?, ?)",
                    person, level, weeks, best, total, thisWeek);
            if (roll % 3 != 0) {
                dress(person, roll);
            }
        }
    }

    /**
     * A few cheap gadgets of the shop, given (bought for nothing) and worn instead of what the level gives (E-246):
     * always the same for the same person.
     */
    private void dress(UUID person, int roll) {
        List<MascotItem> worn = new ArrayList<>();
        for (MascotSlot slot : DRESSED) {
            List<MascotItem> cheap = cheap(slot);
            int dice = Math.floorMod((person.hashCode() >>> 3) * (slot.ordinal() + 3) + roll, 1009);
            if (!cheap.isEmpty() && (ALWAYS.contains(slot) || dice % 2 == 0)) {
                worn.add(cheap.get(dice / 2 % cheap.size()));
            }
        }
        String columns = String.join(", ", worn.stream().map(item -> item.slot.name().toLowerCase(java.util.Locale.ROOT)).toList());
        String marks = String.join(", ", worn.stream().map(item -> "?").toList());
        List<Object> values = new ArrayList<>(List.of(person));
        worn.forEach(item -> values.add(item.name()));
        sql("insert into mascot (person_id, automatic, " + columns + ") values (?, false, " + marks + ")", values.toArray());
        Instant now = clock.now();
        worn.forEach(item -> sql("insert into mascot_purchase (person_id, item, price, bought_at) values (?, ?, 0, ?)",
                person, item.name(), now));
    }

    /** What the shop sells for little in a place. */
    static List<MascotItem> cheap(MascotSlot slot) {
        return Arrays.stream(MascotItem.values())
                .filter(item -> item.slot == slot && item.source == ItemSource.SHOP && item.price <= CHEAP).toList();
    }

    private void setting(int team, Achievement achievement, boolean enabled, int look) {
        sql("insert into achievement_setting (id, team_id, achievement, enabled, look) values (?, ?, ?, ?, ?)",
                UUID.randomUUID(), Seed.teamId(team), achievement.name(), enabled, look);
    }

    private void opponent(int team, String opponent, String title) {
        sql("insert into opponent_title (team_id, opponent, title) values (?, ?, ?)", Seed.teamId(team), opponent, title);
    }

    private void sql(String statement, Object... parameters) {
        Query query = em.createNativeQuery(statement);
        for (int i = 0; i < parameters.length; i++) {
            query.setParameter(i + 1, parameters[i]);
        }
        query.executeUpdate();
    }
}
