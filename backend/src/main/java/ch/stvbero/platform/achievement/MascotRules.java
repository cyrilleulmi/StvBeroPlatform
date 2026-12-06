package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.error.DomainError;

import java.util.Arrays;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * The points of a person, which gadgets of the mascot she has, what the mascot may wear, how the shelf of trophies
 * may be arranged and what she can buy (ERR-36, ERR-60 to ERR-66).
 */
public final class MascotRules {

    private MascotRules() {
    }

    /**
     * What a person has of an achievement.
     *
     * @param count   how often it was earned; the stars of a count; how often a trophy was won
     * @param enabled the team or the club has it switched on right now
     */
    record Had(Achievement achievement, int count, boolean enabled) {
    }

    /**
     * What decides which gadgets a person has.
     *
     * @param best   the highest level of the series she ever reached
     * @param earned every achievement she earned at least once, in any team
     * @param stars  the stars she has of an achievement that counts, the most of any team
     * @param beaten the opponents she has a banner for, as {@link #opponent(String)} writes them
     * @param titles what she holds right now and wears a design for: the MVP of the last match day (ERR-66)
     */
    record Has(int best, Set<Achievement> earned, Map<Achievement, Integer> stars, Set<String> beaten,
               Set<MascotItem> bought, Set<Achievement> titles) {

        /** Without stars and without a beaten opponent. */
        Has(int best, Set<Achievement> earned, Set<MascotItem> bought, Set<Achievement> titles) {
            this(best, earned, Map.of(), Set.of(), bought, titles);
        }
    }

    /** The name of an opponent as it is compared: upper and lower case and blanks at the ends do not matter. */
    static String opponent(String name) {
        return name.strip().toLowerCase(java.util.Locale.ROOT);
    }

    /** The opponents that give a gadget of their own, as {@link #opponent(String)} writes them (ERR-35). */
    private static final Set<String> OWN_GADGET = Arrays.stream(MascotItem.values())
            .filter(item -> item.subject != null).map(item -> opponent(item.subject))
            .collect(java.util.stream.Collectors.toUnmodifiableSet());

    /**
     * The points of a person (ERR-36): every award gives the points of its rarity, every star those of the rarity of
     * that star (E-235), a «Löli» takes some away. What a
     * team or the club has switched off does not count, in either direction: what is not shown costs nothing.
     */
    static int points(Collection<Had> had) {
        return had.stream().filter(Had::enabled).mapToInt(h -> h.achievement().points(h.count())).sum();
    }

    /**
     * Whether the person has this gadget (ERR-61, ERR-62, ERR-66). A level counts once it was reached, also if lost
     * again; the gadget of a star needs that star, the one of an opponent the banner of that opponent (ERR-35);
     * the plain gadget of a beaten opponent needs an opponent without a gadget of its own (E-232); the design of a
     * title is hers only while she holds the title.
     */
    static boolean owned(MascotItem item, Has has) {
        return switch (item.source) {
            case FREE -> true;
            case LEVEL -> has.best() >= item.level;
            case ACHIEVEMENT -> item.subject != null ? has.beaten().contains(opponent(item.subject))
                    : item.star != null ? has.stars().getOrDefault(item.achievement, 0) >= item.star
                    : item.achievement == Achievement.BEATEN ? has.beaten().stream().anyMatch(o -> !OWN_GADGET.contains(o))
                    : has.earned().contains(item.achievement);
            case SHOP -> has.bought().contains(item);
            case TITLE -> has.titles().contains(item.achievement);
        };
    }

    /**
     * What the mascot wears by itself, over what the person picked: the design of every title she holds right now
     * (ERR-66). {@code null} without one.
     */
    static MascotDto.Outfit forced(Set<Achievement> titles) {
        MascotItem skin = Arrays.stream(MascotItem.values()).filter(item -> item.source == ItemSource.TITLE
                && item.slot == MascotSlot.SKIN && titles.contains(item.achievement)).findFirst().orElse(null);
        return skin == null ? null : MascotDto.Outfit.ofSkin(skin);
    }

    /** The gadgets of an outfit by where they are worn: every place takes the things of the slot of its name. */
    static Map<String, MascotItem> worn(MascotDto.Outfit outfit) {
        Map<String, MascotItem> worn = new LinkedHashMap<>();
        worn.put("skin", outfit.skin());
        worn.put("background", outfit.background());
        worn.put("hat", outfit.hat());
        worn.put("glasses", outfit.glasses());
        worn.put("neck", outfit.neck());
        worn.put("hand", outfit.hand());
        worn.put("blade", outfit.blade());
        worn.put("grip", outfit.grip());
        worn.put("topper", outfit.topper());
        worn.put("friend", outfit.friend());
        worn.put("animation", outfit.animation());
        return worn;
    }

    /** What stands on the shelf by where it stands; both ends take things of {@link MascotSlot#DECO}. */
    static Map<String, MascotItem> placed(MascotDto.Shelf shelf) {
        Map<String, MascotItem> placed = new LinkedHashMap<>();
        placed.put("board", shelf.board());
        placed.put("left", shelf.left());
        placed.put("right", shelf.right());
        return placed;
    }

    /**
     * The mascot wears only what the person has, each thing where it belongs (ERR-60). The design of a title is
     * never picked: the mascot wears it by itself while she holds the title (ERR-66).
     */
    static void checkOutfit(MascotDto.Outfit outfit, Has has) {
        worn(outfit).forEach((field, item) -> check(field, item,
                MascotSlot.valueOf(field.toUpperCase(java.util.Locale.ROOT)), has));
    }

    /** The shelf holds only what the person has: a board, and a decoration at each end (ERR-65). */
    static void checkShelf(MascotDto.Shelf shelf, Has has) {
        placed(shelf).forEach((field, item) -> check(field, item,
                "board".equals(field) ? MascotSlot.SHELF : MascotSlot.DECO, has));
    }

    private static void check(String field, MascotItem item, MascotSlot slot, Has has) {
        if (item == null) {
            return;
        }
        if (item.slot != slot) {
            throw DomainError.invalidField(field, "Das passt dort nicht hin.");
        }
        if (item.source == ItemSource.TITLE) {
            throw DomainError.conflict("Nicht wählbar", "Dieses Design trägt Okti von selbst, solange du den Titel hast.",
                    "ERR-66");
        }
        if (!owned(item, has)) {
            throw DomainError.conflict("Noch nicht freigespielt", "Dieses Gadget hast du noch nicht.", "ERR-60");
        }
    }

    /** Only what the shop sells can be bought, and only with enough points (ERR-62). */
    static void checkPurchase(MascotItem item, int balance) {
        if (item.source != ItemSource.SHOP) {
            throw DomainError.ruleViolation("item", "Nicht im Shop",
                    "Dieses Gadget kann man nicht kaufen: man holt es mit der Serie oder einer Errungenschaft.", "ERR-62");
        }
        if (balance < item.price) {
            throw DomainError.conflict("Zu wenig Punkte",
                    "Dafür fehlen dir " + (item.price - balance) + " Punkte.", "ERR-62");
        }
    }
}
