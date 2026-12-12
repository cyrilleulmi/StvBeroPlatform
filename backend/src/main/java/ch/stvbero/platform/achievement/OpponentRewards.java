package ch.stvbero.platform.achievement;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import static ch.stvbero.platform.achievement.MascotItem.ANTIDOTE;
import static ch.stvbero.platform.achievement.MascotItem.APPENZELLER;
import static ch.stvbero.platform.achievement.MascotItem.BEDTIME_CANDLE;
import static ch.stvbero.platform.achievement.MascotItem.BLACK_CREEK;
import static ch.stvbero.platform.achievement.MascotItem.BOLT_CUTTER;
import static ch.stvbero.platform.achievement.MascotItem.BROKEN_CHAIN;
import static ch.stvbero.platform.achievement.MascotItem.CABLE_CAR;
import static ch.stvbero.platform.achievement.MascotItem.COW_BELL;
import static ch.stvbero.platform.achievement.MascotItem.COW_FISH;
import static ch.stvbero.platform.achievement.MascotItem.DEFUSED_CHILI;
import static ch.stvbero.platform.achievement.MascotItem.DEVIL_HORNS;
import static ch.stvbero.platform.achievement.MascotItem.DEVIL_RAY;
import static ch.stvbero.platform.achievement.MascotItem.DIVING_MASK;
import static ch.stvbero.platform.achievement.MascotItem.DOWN_SIGN;
import static ch.stvbero.platform.achievement.MascotItem.EAGLE_FEATHER;
import static ch.stvbero.platform.achievement.MascotItem.FEATHER_BOA;
import static ch.stvbero.platform.achievement.MascotItem.FEATHER_HEADDRESS;
import static ch.stvbero.platform.achievement.MascotItem.GARDEN_FENCE;
import static ch.stvbero.platform.achievement.MascotItem.GNOME_CAP;
import static ch.stvbero.platform.achievement.MascotItem.GOODNIGHT_KISS;
import static ch.stvbero.platform.achievement.MascotItem.HERDSMAN_HAT;
import static ch.stvbero.platform.achievement.MascotItem.ICE_SKATE;
import static ch.stvbero.platform.achievement.MascotItem.LAKE_LUCERNE;
import static ch.stvbero.platform.achievement.MascotItem.LAUREL_WREATH;
import static ch.stvbero.platform.achievement.MascotItem.LEGION_EAGLE;
import static ch.stvbero.platform.achievement.MascotItem.MAGNET;
import static ch.stvbero.platform.achievement.MascotItem.PAPER_BOAT;
import static ch.stvbero.platform.achievement.MascotItem.PENGUIN;
import static ch.stvbero.platform.achievement.MascotItem.PLUSH_MARMOT;
import static ch.stvbero.platform.achievement.MascotItem.RED_CLOAK;
import static ch.stvbero.platform.achievement.MascotItem.RUBBER_DUCK;
import static ch.stvbero.platform.achievement.MascotItem.SECRET_RECIPE;
import static ch.stvbero.platform.achievement.MascotItem.SLEDGE;
import static ch.stvbero.platform.achievement.MascotItem.SOMBRERO;
import static ch.stvbero.platform.achievement.MascotItem.SUN_MASK;
import static ch.stvbero.platform.achievement.MascotItem.TAME_VIPER;

/**
 * What beating an opponent gives, season by season (ERR-35). A team plays every opponent of its league twice in a
 * season: the first win of the season gives one gadget, the second another one, a thing of its own and not the first
 * one again. An opponent that is not listed for a season gives the points of the banner «<Gegner> besiegt» and the
 * plain gadget of the achievement, nothing else: a season nobody set up works by itself.
 *
 * <p>Setting up a new season: add a block {@code season(<year it begins in>, …)} below with the opponents as swiss
 * unihockey writes them, add the gadgets it names to {@link MascotItem} (with {@link Achievement#BEATEN}) and draw
 * them in the frontend (docs/requirements/19-achievements.md, «Setting up the opponents of a new season»). The
 * blocks of the seasons before stay: what was won in them is kept.
 */
public final class OpponentRewards {

    /**
     * A gadget for beating an opponent.
     *
     * @param season   the year the season begins in: 2026 for 2026/27
     * @param opponent as swiss unihockey writes it
     * @param win      the win of the season that gives it: 1 for the first, 2 for the second
     */
    public record Reward(int season, String opponent, int win, MascotItem item) {
    }

    /** An opponent in a season, as it is compared: see {@link #name(String)}. */
    record Key(Integer season, String opponent) {

        static Key of(Integer season, String opponent) {
            return new Key(season, name(opponent));
        }
    }

    private static final List<Reward> ALL = List.copyOf(concat(
            // 2026/27: the opponents of «Damen KF 1. Liga» ...
            season(2026,
                    opponent("Chilis Rümlang-Regensdorf", List.of(DEFUSED_CHILI), List.of(SOMBRERO)),
                    opponent("ESV Eschenbach", List.of(PAPER_BOAT), List.of(RUBBER_DUCK)),
                    opponent("I. M. Davos-Klosters", List.of(PLUSH_MARMOT), List.of(MAGNET)),
                    opponent("Legion Wasserschloss", List.of(LAUREL_WREATH), List.of(LEGION_EAGLE)),
                    opponent("Red Devils March-Höfe", List.of(DEVIL_HORNS), List.of(DEVIL_RAY)),
                    opponent("UH Appenzell II", List.of(SECRET_RECIPE, APPENZELLER), List.of(HERDSMAN_HAT)),
                    opponent("UHCevi Gossau", List.of(DOWN_SIGN), List.of(DIVING_MASK)),
                    opponent("UHC Winterthur United", List.of(BROKEN_CHAIN), List.of(BOLT_CUTTER)),
                    opponent("Vipers InnerSchwyz", List.of(TAME_VIPER), List.of(ANTIDOTE)),
                    opponent("Wild Goose", List.of(SUN_MASK), List.of(RED_CLOAK)),
                    // ... and of «Damen KF 3. Liga II», which plays ESV Eschenbach as well
                    opponent("Black Creek Schwarzenbach", List.of(FEATHER_HEADDRESS), List.of(BLACK_CREEK)),
                    opponent("HC Weggis-Küssnacht", List.of(GOODNIGHT_KISS, LAKE_LUCERNE), List.of(BEDTIME_CANDLE)),
                    opponent("UHC JW Sursee 86 II", List.of(GARDEN_FENCE), List.of(GNOME_CAP)),
                    opponent("UHC Pinguin Schötz", List.of(PENGUIN), List.of(ICE_SKATE)),
                    opponent("UH Eagles Sementina", List.of(EAGLE_FEATHER), List.of(FEATHER_BOA)),
                    opponent("Unihockey Limmattal", List.of(SLEDGE), List.of(CABLE_CAR)),
                    opponent("Unihockey Ruswil", List.of(COW_FISH), List.of(COW_BELL)))));

    private static final Map<MascotItem, Reward> BY_ITEM = ALL.stream()
            .collect(Collectors.toUnmodifiableMap(Reward::item, reward -> reward));

    private static final Set<Key> SET_UP = ALL.stream().map(reward -> Key.of(reward.season(), reward.opponent()))
            .collect(Collectors.toUnmodifiableSet());

    private OpponentRewards() {
    }

    /** Every gadget for a beaten opponent, of every season. */
    public static List<Reward> all() {
        return ALL;
    }

    /** What gives this gadget, or {@code null} if it is not the gadget of an opponent. */
    public static Reward of(MascotItem item) {
        return BY_ITEM.get(item);
    }

    /** The opponent has gadgets of its own in this season; {@code false} for a season nobody set up. */
    static boolean setUp(Key key) {
        return SET_UP.contains(key);
    }

    /** The season as the rewards name it: the year it begins in. */
    public static int season(LocalDate start) {
        return start.getYear();
    }

    /** The name of an opponent as it is compared: upper and lower case and blanks at the ends do not matter. */
    static String name(String opponent) {
        return opponent.strip().toLowerCase(Locale.ROOT);
    }

    /** One opponent: the gadgets of its first win, of its second win, and so on. */
    @SafeVarargs
    private static List<Reward> opponent(String name, List<MascotItem>... wins) {
        List<Reward> rewards = new ArrayList<>();
        for (int win = 1; win <= wins.length; win++) {
            for (MascotItem item : wins[win - 1]) {
                rewards.add(new Reward(0, name, win, item));
            }
        }
        return rewards;
    }

    @SafeVarargs
    private static List<Reward> season(int year, List<Reward>... opponents) {
        return concat(opponents).stream().map(r -> new Reward(year, r.opponent(), r.win(), r.item())).toList();
    }

    @SafeVarargs
    private static List<Reward> concat(List<Reward>... lists) {
        return java.util.Arrays.stream(lists).flatMap(List::stream).toList();
    }
}
