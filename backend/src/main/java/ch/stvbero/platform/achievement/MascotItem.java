package ch.stvbero.platform.achievement;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

import static ch.stvbero.platform.achievement.ItemSource.LEVEL;
import static ch.stvbero.platform.achievement.ItemSource.SHOP;
import static ch.stvbero.platform.achievement.ItemSource.TITLE;
import static ch.stvbero.platform.achievement.MascotSlot.ANIMATION;
import static ch.stvbero.platform.achievement.MascotSlot.BACKGROUND;
import static ch.stvbero.platform.achievement.MascotSlot.BLADE;
import static ch.stvbero.platform.achievement.MascotSlot.FRIEND;
import static ch.stvbero.platform.achievement.MascotSlot.GLASSES;
import static ch.stvbero.platform.achievement.MascotSlot.GRIP;
import static ch.stvbero.platform.achievement.MascotSlot.HAND;
import static ch.stvbero.platform.achievement.MascotSlot.HAT;
import static ch.stvbero.platform.achievement.MascotSlot.NECK;
import static ch.stvbero.platform.achievement.MascotSlot.SHELF;
import static ch.stvbero.platform.achievement.MascotSlot.SKIN;
import static ch.stvbero.platform.achievement.MascotSlot.TOPPER;

/**
 * Every gadget of the mascot and of the shelf of trophies (ERR-61, ERR-62, ERR-65, ERR-66, ERR-69 to ERR-71) with
 * where it goes and how it is got: free, for a level of the series, for an achievement (every achievement gives at
 * least one; the rare ones also a friend or an animation where one fits; one that counts gives one per star, each
 * bigger than the one before, and for the cone, the tactics board and the hobby horse the fifth one is a friend; a
 * beaten opponent gives one at its first and another one at its second win of a season, ERR-35), from the shop for
 * points, or as the design of a title while it is held. In the shop banal things cost little and special ones get expensive quickly. Names
 * and drawings are texts and pictures of the user interface and live in the frontend.
 */
@Schema(name = "MascotItemId")
public enum MascotItem {

    // --- Colours and designs -----------------------------------------------------------------------------------
    CORAL(SKIN),
    MINT(SKIN, SHOP, 10),
    SKY(SKIN, SHOP, 10),
    LILAC(SKIN, SHOP, 10),
    LEMON(SKIN, SHOP, 10),
    BUBBLEGUM(SKIN, SHOP, 10),
    SLATE(SKIN, SHOP, 10),
    CAMO(SKIN, SHOP, 40),
    WATERMELON(SKIN, SHOP, 90),
    DOTTY(SKIN, SHOP, 150),
    NEON(SKIN, SHOP, 500),
    LAVA(SKIN, SHOP, 900),
    SUNBURN(SKIN, Achievement.HOLIDAY_RETURN),
    WHITE_VEST(SKIN, Achievement.CLEAN_SHEET),
    TIGER(SKIN, Achievement.TOKEN_FIGHT),
    MIDNIGHT(SKIN, Achievement.NIGHT_OWL),
    RAINBOW_SKIN(SKIN, Achievement.RAINBOW),
    BLACK_CAT(SKIN, Achievement.FRIDAY_13),
    GHOST(SKIN, Achievement.GHOST_RETURN),
    FROZEN(SKIN, Achievement.PENALTY_BOX),
    // The long steps of the series give whole designs (ERR-61)
    GOLD(SKIN, LEVEL, 10),
    SWISS(SKIN, LEVEL, 11),
    DIPLOMAT(SKIN, LEVEL, 12),
    PEARL(SKIN, LEVEL, 13),
    MYSTIC(SKIN, LEVEL, 14),
    MARBLE(SKIN, LEVEL, 15),
    STEEL(SKIN, LEVEL, 16),
    HOLOGRAM(SKIN, LEVEL, 17),
    COSMOS(SKIN, LEVEL, 18),
    /** Worn by itself while she is the MVP of the last match day, and given back with the title (ERR-66). */
    MVP_STAR(SKIN, TITLE, Achievement.MVP),

    // --- Backgrounds -------------------------------------------------------------------------------------------
    SUNSET(BACKGROUND, SHOP, 20),
    OCEAN(BACKGROUND, SHOP, 20),
    MEADOW(BACKGROUND, SHOP, 20),
    HEARTS(BACKGROUND, SHOP, 40),
    HALL(BACKGROUND, SHOP, 120),
    DISCO(BACKGROUND, SHOP, 400),
    AURORA(BACKGROUND, SHOP, 700),
    DEEP_SEA(BACKGROUND, SHOP, 1000),
    BEACH(BACKGROUND, Achievement.PLANNER),
    SPOTLIGHT(BACKGROUND, Achievement.MATCH_DAYS),
    GRANDSTAND(BACKGROUND, Achievement.FULL_HOUSE),
    CHECKS(BACKGROUND, Achievement.ALL_ANSWERED),
    SUNDAY(BACKGROUND, Achievement.DOUBLE),
    TARGET(BACKGROUND, Achievement.TEN_GOALS),
    ROAD(BACKGROUND, Achievement.KILOMETRES),
    BRICKS(BACKGROUND, Achievement.TOKEN_WALL),
    STATION_CLOCK(BACKGROUND, Achievement.CLOCKWORK),
    FIREWORKS(BACKGROUND, Achievement.NEW_YEAR),
    DESERT(BACKGROUND, Achievement.NO_SHOW),
    STARDUST(BACKGROUND, LEVEL, 18),

    // --- Hats --------------------------------------------------------------------------------------------------
    SEEDLING(HAT, LEVEL, 0),
    CHECK_MARK(HAT, LEVEL, 1),
    HARD_HAT(HAT, LEVEL, 2),
    HEADSET(HAT, LEVEL, 4),
    TOP_HAT(HAT, LEVEL, 9),
    STATION_CAP(HAT, LEVEL, 11),
    BERET(HAT, LEVEL, 12),
    HALO(HAT, LEVEL, 13),
    THIRD_EYE(HAT, LEVEL, 14),
    WIG(HAT, LEVEL, 15),
    KNIGHT_HELMET(HAT, LEVEL, 16),
    SPACE_HELMET(HAT, LEVEL, 17),
    CROWN(HAT, LEVEL, 18),
    TROOPER_HELMET(HAT, Achievement.WEEK_DONE),
    TIARA(HAT, Achievement.SEASON_90),
    SWEATBAND(HAT, Achievement.VOLUNTARY),
    /** Back from an injury is legendary and gives a whole set in flames (E-234): helmet, shield, stick and a friend. */
    FLAME(HAT, Achievement.COMEBACK), BURNING_HELMET(HAT, Achievement.COMEBACK), GOALIE_HELMET(HAT, Achievement.TOKEN_ARMS),
    HEADPHONES(HAT, Achievement.TURNAROUND),
    TAXI_SIGN(HAT, Achievement.DRIVER),
    CONE_HAT_1(HAT, Achievement.COACH_PRACTICES, 1), CONE_HAT_2(HAT, Achievement.COACH_PRACTICES, 2),
    CONE_HAT_3(HAT, Achievement.COACH_PRACTICES, 3), CONE_HAT_4(HAT, Achievement.COACH_PRACTICES, 4),
    CONE_HAT_5(FRIEND, Achievement.COACH_PRACTICES, 5),
    ARCHER_HAT(HAT, Achievement.GOAL_RECORD),
    WIZARD_HAT(HAT, Achievement.HATTRICK),
    PARTY_HAT(HAT, Achievement.PARTY_STARTED),
    PROPELLER_CAP(HAT, Achievement.MIP),
    MUSHROOM(HAT, Achievement.TOKEN_LEVEL_UP),
    FOX_EARS(HAT, Achievement.TOKEN_TRICK),
    ANTENNA(HAT, Achievement.WORD_KEPT),
    ROOSTER_COMB(HAT, Achievement.ROOSTER),
    SANTA_HAT(HAT, Achievement.SANTA),
    JESTER_HAT(HAT, Achievement.CARNIVAL),
    MINI_OKTI(HAT, Achievement.MASCOT),
    NIGHTCAP(HAT, Achievement.REMINDER_SUB),
    FLOWER(HAT, SHOP, 10),
    CAP(HAT, SHOP, 15),
    BEANIE(HAT, SHOP, 15),
    CHEF_HAT(HAT, SHOP, 60),
    COWBOY_HAT(HAT, SHOP, 90),
    PIRATE_HAT(HAT, SHOP, 200),
    UNICORN_HORN(HAT, SHOP, 600),
    FISHBOWL(HAT, SHOP, 1200),

    // --- Glasses and faces -------------------------------------------------------------------------------------
    ROUND_GLASSES(GLASSES, LEVEL, 3),
    SUNGLASSES(GLASSES, LEVEL, 8),
    MONOCLE(GLASSES, LEVEL, 10),
    STAR_GLASSES(GLASSES, Achievement.NO_REMINDER),
    RACING_GOGGLES(GLASSES, Achievement.MEEP),
    BLINDFOLD(GLASSES, Achievement.BLIND_SAVE),
    LASER_VISOR(GLASSES, Achievement.TOKEN_PASS),
    EYE_BAGS(GLASSES, Achievement.THREE_AM),
    EYE_PATCH(GLASSES, Achievement.BEATEN),
    SLEEP_MASK(GLASSES, Achievement.HALL_ALLERGY),
    NERD_GLASSES(GLASSES, SHOP, 15),
    CLOWN_NOSE(GLASSES, SHOP, 10),
    MOUSTACHE(GLASSES, SHOP, 25),
    HEART_GLASSES(GLASSES, SHOP, 50),
    SKI_GOGGLES(GLASSES, SHOP, 120),

    // --- Round the neck ----------------------------------------------------------------------------------------
    TIE(NECK, LEVEL, 7),
    BOW_TIE(NECK, LEVEL, 10),
    CHAIN(NECK, LEVEL, 15),
    TOWEL_1(NECK, Achievement.PRACTICES, 1), TOWEL_2(NECK, Achievement.PRACTICES, 2),
    TOWEL_3(NECK, Achievement.PRACTICES, 3), TOWEL_4(NECK, Achievement.PRACTICES, 4),
    TOWEL_5(NECK, Achievement.PRACTICES, 5),
    BRONZE_MEDAL(NECK, Achievement.SEASON_80),
    LIFE_RING(NECK, Achievement.RESCUE),
    BOSS_BADGE(NECK, Achievement.LEAD),
    SASH_1(NECK, Achievement.COLLECTOR, 1), SASH_2(NECK, Achievement.COLLECTOR, 2),
    SASH_3(NECK, Achievement.COLLECTOR, 3),
    HEART_PENDANT(NECK, Achievement.TOKEN_FAIR),
    STOPWATCH(NECK, Achievement.BUZZER),
    DIAMOND(NECK, Achievement.HARD_CORE),
    SCARF(NECK, SHOP, 15),
    WHISTLE(NECK, SHOP, 25),
    LEI(NECK, SHOP, 70),

    // --- In a hand ---------------------------------------------------------------------------------------------
    PENCIL(HAND, LEVEL, 1),
    ALARM_CLOCK(HAND, LEVEL, 5),
    CALENDAR(HAND, LEVEL, 6),
    CRYSTAL_BALL(HAND, LEVEL, 14),
    LIGHTNING_BOLT(HAND, Achievement.LIGHTNING),
    FINISH_FLAG(HAND, Achievement.FIRST),
    DUMBBELL(HAND, Achievement.MONTH_ALL),
    HALL_KEY(HAND, Achievement.SEASON_95),
    COFFEE_1(HAND, Achievement.PRE_TRAINING, 1), COFFEE_2(HAND, Achievement.PRE_TRAINING, 2),
    COFFEE_3(HAND, Achievement.PRE_TRAINING, 3), COFFEE_4(HAND, Achievement.PRE_TRAINING, 4),
    COFFEE_5(HAND, Achievement.PRE_TRAINING, 5),
    DRINK(HAND, Achievement.SOCIAL),
    TACTICS_BOARD_1(HAND, Achievement.COACH_WINS, 1), TACTICS_BOARD_2(HAND, Achievement.COACH_WINS, 2),
    TACTICS_BOARD_3(HAND, Achievement.COACH_WINS, 3), TACTICS_BOARD_4(HAND, Achievement.COACH_WINS, 4),
    TACTICS_BOARD_5(FRIEND, Achievement.COACH_WINS, 5),
    LOLLIPOP(HAND, Achievement.ASSISTS),
    BALL(HAND, Achievement.FIRST_GOAL),
    STOP_SIGN(HAND, Achievement.NO_YOU_DONT),
    CAKE(HAND, Achievement.TENTH_GOAL),
    /** The second gadget of the same achievement: a can without a label. */
    CAN(HAND, Achievement.TENTH_GOAL),
    HOBBY_HORSE_1(HAND, Achievement.HOT_STICK, 1), HOBBY_HORSE_2(HAND, Achievement.HOT_STICK, 2),
    HOBBY_HORSE_3(HAND, Achievement.HOT_STICK, 3), HOBBY_HORSE_4(HAND, Achievement.HOT_STICK, 4),
    HOBBY_HORSE_5(FRIEND, Achievement.HOT_STICK, 5),
    /**
     * The three stars of the draws give three different things (E-256): a shrug, a glass that is half full, and a
     * scoreboard that came alive and always shows a draw. They stand together, in the order of their stars.
     */
    SHRUG(ANIMATION, Achievement.DRAWS, 1), HALF_FULL_GLASS(HAND, Achievement.DRAWS, 2),
    SCOREBOARD(FRIEND, Achievement.DRAWS, 3),
    TROPHY(HAND, Achievement.MVP),
    WRENCH(HAND, Achievement.TOKEN_ENGINE),
    GOALIE_GLOVE(HAND, Achievement.TOKEN_ARMS),
    MEGAPHONE(HAND, Achievement.TOKEN_MOOD),
    DICE(HAND, Achievement.REPDIGIT),
    PINWHEEL(HAND, Achievement.YES_NO),
    PIZZA(HAND, Achievement.HUNDRED),
    SIGNAL(HAND, Achievement.GERMAN_RAIL),
    RED_LANTERN(HAND, Achievement.LAST_ONE),
    BURNING_SHIELD(HAND, Achievement.COMEBACK),
    WATER_BOTTLE(HAND, SHOP, 5),
    BALLOON(HAND, SHOP, 20),
    ICE_CREAM(HAND, SHOP, 25),
    BOUQUET(HAND, SHOP, 40),
    CHEESE(HAND, SHOP, 15),
    POMPOM(HAND, SHOP, 60),
    UMBRELLA(HAND, SHOP, 80),
    FOAM_FINGER(HAND, SHOP, 150),
    MAGIC_WAND(HAND, SHOP, 500),

    // --- The stick: Okti always holds one. Its blade ... -----------------------------------------------------------
    CLASSIC_BLADE(BLADE),
    BLACK_BLADE(BLADE, SHOP, 5),
    RED_BLADE(BLADE, SHOP, 5),
    BLUE_BLADE(BLADE, SHOP, 5),
    PINK_BLADE(BLADE, SHOP, 10),
    NEON_BLADE(BLADE, SHOP, 30),
    ICE_BLADE(BLADE, SHOP, 200),
    FLAME_BLADE(BLADE, SHOP, 400),
    RAINBOW_BLADE(BLADE, SHOP, 700),
    GOLDEN_BLADE(BLADE, Achievement.TOP_SCORER), EMBER_BLADE(BLADE, Achievement.COMEBACK),
    SWORD_BLADE(BLADE, LEVEL, 16),
    LASER_BLADE(BLADE, LEVEL, 17),

    // --- ... its shaft with the grip tape ... --------------------------------------------------------------------
    CLASSIC_GRIP(GRIP),
    WHITE_GRIP(GRIP, SHOP, 5),
    RED_GRIP(GRIP, SHOP, 5),
    BLUE_GRIP(GRIP, SHOP, 5),
    GREEN_GRIP(GRIP, SHOP, 5),
    PINK_GRIP(GRIP, SHOP, 10),
    WOOD_GRIP(GRIP, SHOP, 40),
    CARBON_GRIP(GRIP, SHOP, 150),
    CANDY_GRIP(GRIP, SHOP, 300),
    GOLD_GRIP(GRIP, SHOP, 1000),
    FRESH_GRIP(GRIP, Achievement.READY), BURNING_GRIP(GRIP, Achievement.COMEBACK),
    SWISS_GRIP(GRIP, LEVEL, 11),
    SCEPTRE(GRIP, LEVEL, 15),
    LASER_GRIP(GRIP, LEVEL, 17),

    // --- ... and what sits on its upper end ----------------------------------------------------------------------
    RIBBON(TOPPER, SHOP, 5),
    FEATHER(TOPPER, SHOP, 10),
    PENNANT(TOPPER, SHOP, 20),
    BELL(TOPPER, SHOP, 40),
    STAR_TOPPER(TOPPER, SHOP, 150),
    PROPELLER(TOPPER, SHOP, 300),
    TORCH(TOPPER, SHOP, 500),
    DISCO_BALL(TOPPER, SHOP, 800),
    SWISS_FLAG(TOPPER, LEVEL, 11),
    ORB(TOPPER, LEVEL, 15),
    COMET(TOPPER, LEVEL, 18),

    // --- A fishy friend at its side: the high levels bring one, rare achievements too, the shop sells them dearly --
    GOLDFISH(FRIEND, LEVEL, 10),
    SEAHORSE(FRIEND, LEVEL, 12),
    ANGELFISH(FRIEND, LEVEL, 13),
    JELLYFISH(FRIEND, LEVEL, 14),
    SWORDFISH(FRIEND, LEVEL, 16),
    UFO_SQUID(FRIEND, LEVEL, 17),
    SPACE_WHALE(FRIEND, LEVEL, 18),
    HERMIT_CRAB(FRIEND, Achievement.SEASON_95),
    ARCHERFISH(FRIEND, Achievement.GOAL_RECORD),
    PILOT_FISH(FRIEND, Achievement.ASSISTS),
    PUFFERFISH(FRIEND, Achievement.NO_YOU_DONT),
    BLIND_FISH(FRIEND, Achievement.BLIND_SAVE),
    ANGLERFISH(FRIEND, Achievement.THREE_AM),
    CATSHARK(FRIEND, Achievement.FRIDAY_13),
    PIZZA_RAY(FRIEND, Achievement.HUNDRED),
    PHOENIX(FRIEND, Achievement.COMEBACK),
    /** A fish that is a car: it grows with every star of the kilometres driven. */
    CAR_FISH_1(FRIEND, Achievement.KILOMETRES, 1), CAR_FISH_2(FRIEND, Achievement.KILOMETRES, 2),
    CAR_FISH_3(FRIEND, Achievement.KILOMETRES, 3), CAR_FISH_4(FRIEND, Achievement.KILOMETRES, 4),
    CAR_FISH_5(FRIEND, Achievement.KILOMETRES, 5),
    GUPPY(FRIEND, SHOP, 300),
    CLOWNFISH(FRIEND, SHOP, 450),
    CRAB(FRIEND, SHOP, 600),
    TURTLE(FRIEND, SHOP, 900),
    SHARK(FRIEND, SHOP, 1400),
    KOI(FRIEND, SHOP, 1800),
    NARWHAL(FRIEND, SHOP, 2500),

    // --- For beating an opponent (ERR-35): which opponent gives which, at its first or its second win of a season,
    // says OpponentRewards. Season 2026/27, the first wins ...
    DEFUSED_CHILI(HAND, Achievement.BEATEN), PAPER_BOAT(HAT, Achievement.BEATEN), PLUSH_MARMOT(HAND, Achievement.BEATEN),
    LAUREL_WREATH(HAT, Achievement.BEATEN), DEVIL_HORNS(HAT, Achievement.BEATEN), SECRET_RECIPE(HAND, Achievement.BEATEN),
    APPENZELLER(FRIEND, Achievement.BEATEN), DOWN_SIGN(HAND, Achievement.BEATEN), BROKEN_CHAIN(NECK, Achievement.BEATEN),
    TAME_VIPER(NECK, Achievement.BEATEN), SUN_MASK(GLASSES, Achievement.BEATEN),
    FEATHER_HEADDRESS(HAT, Achievement.BEATEN), GOODNIGHT_KISS(GLASSES, Achievement.BEATEN),
    LAKE_LUCERNE(BACKGROUND, Achievement.BEATEN), GARDEN_FENCE(HAND, Achievement.BEATEN),
    PENGUIN(FRIEND, Achievement.BEATEN), EAGLE_FEATHER(HAT, Achievement.BEATEN), SLEDGE(HAND, Achievement.BEATEN),
    COW_FISH(FRIEND, Achievement.BEATEN),
    // ... and the second wins: another thing each, not the first one again (E-254)
    SOMBRERO(HAT, Achievement.BEATEN), RUBBER_DUCK(FRIEND, Achievement.BEATEN), MAGNET(HAND, Achievement.BEATEN),
    LEGION_EAGLE(TOPPER, Achievement.BEATEN), DEVIL_RAY(FRIEND, Achievement.BEATEN), HERDSMAN_HAT(HAT, Achievement.BEATEN),
    DIVING_MASK(GLASSES, Achievement.BEATEN), BOLT_CUTTER(HAND, Achievement.BEATEN), ANTIDOTE(HAND, Achievement.BEATEN),
    RED_CLOAK(NECK, Achievement.BEATEN), BLACK_CREEK(BACKGROUND, Achievement.BEATEN),
    BEDTIME_CANDLE(HAND, Achievement.BEATEN), GNOME_CAP(HAT, Achievement.BEATEN), ICE_SKATE(HAND, Achievement.BEATEN),
    FEATHER_BOA(NECK, Achievement.BEATEN), CABLE_CAR(BACKGROUND, Achievement.BEATEN), COW_BELL(NECK, Achievement.BEATEN),

    // --- What it does when it is tapped ---------------------------------------------------------------------------
    WIGGLE(ANIMATION),
    HOP(ANIMATION, SHOP, 200),
    PIROUETTE(ANIMATION, SHOP, 350),
    OLA(ANIMATION, SHOP, 500),
    BUBBLES(ANIMATION, SHOP, 700),
    LOVE(ANIMATION, SHOP, 900),
    INK_CLOUD(ANIMATION, SHOP, 1200),
    SOMERSAULT(ANIMATION, SHOP, 1500),
    DISCO_FEVER(ANIMATION, SHOP, 2000),
    GOAL_FIREWORK(ANIMATION, Achievement.TEN_GOALS),
    SLAPSHOT(ANIMATION, Achievement.TOP_SCORER),
    HAT_TRICK(ANIMATION, Achievement.HATTRICK),
    DASH(ANIMATION, Achievement.MEEP),
    STAR_RAIN(ANIMATION, Achievement.MVP),
    ROCKET(ANIMATION, Achievement.MIP),
    TICK_TOCK(ANIMATION, Achievement.CLOCKWORK),
    CONFETTI(ANIMATION, Achievement.CARNIVAL),
    SUPERNOVA(ANIMATION, LEVEL, 18),

    // --- The shelf of trophies: its looks; the dear ones bring what stands at its ends (ERR-65, E-242) --------------
    OAK(SHELF),
    WALNUT(SHELF, SHOP, 20),
    WHITE_BOARD(SHELF, SHOP, 20),
    ROSE_BOARD(SHELF, SHOP, 20),
    JUNGLE_BOARD(SHELF, SHOP, 150),
    GLASS_BOARD(SHELF, SHOP, 200),
    LAVA_BOARD(SHELF, SHOP, 400),
    GOLD_BOARD(SHELF, SHOP, 800);

    public final MascotSlot slot;
    public final ItemSource source;
    /** {@link ItemSource#LEVEL}: the level of the series that gives it. */
    public final Integer level;
    /** {@link ItemSource#ACHIEVEMENT}: the achievement that gives it. {@link ItemSource#TITLE}: the title it is worn for. */
    public final Achievement achievement;
    /** {@link ItemSource#SHOP}: what it costs in points. */
    public final Integer price;
    /** The star of the achievement that gives it; {@code null}: the achievement gives it the first time (ERR-61). */
    public final Integer star;

    MascotItem(MascotSlot slot) {
        this(slot, ItemSource.FREE, null, null, null, null);
    }

    MascotItem(MascotSlot slot, Achievement achievement) {
        this(slot, ItemSource.ACHIEVEMENT, null, achievement, null, null);
    }

    /** The gadget of one star of an achievement that counts. */
    MascotItem(MascotSlot slot, Achievement achievement, int star) {
        this(slot, ItemSource.ACHIEVEMENT, null, achievement, null, star);
    }

    MascotItem(MascotSlot slot, ItemSource source, Achievement title) {
        this(slot, source, null, title, null, null);
    }

    MascotItem(MascotSlot slot, ItemSource source, int number) {
        this(slot, source, source == LEVEL ? Integer.valueOf(number) : null, null,
                source == SHOP ? Integer.valueOf(number) : null, null);
    }

    MascotItem(MascotSlot slot, ItemSource source, Integer level, Achievement achievement, Integer price, Integer star) {
        this.slot = slot;
        this.source = source;
        this.level = level;
        this.achievement = achievement;
        this.price = price;
        this.star = star;
    }

    /** The opponent, the season and the win that give it, or {@code null} for every other gadget (ERR-35). */
    public OpponentRewards.Reward opponent() {
        return OpponentRewards.of(this);
    }
}
