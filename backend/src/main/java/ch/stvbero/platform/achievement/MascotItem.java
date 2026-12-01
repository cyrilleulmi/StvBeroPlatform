package ch.stvbero.platform.achievement;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

import static ch.stvbero.platform.achievement.ItemSource.LEVEL;
import static ch.stvbero.platform.achievement.ItemSource.SHOP;
import static ch.stvbero.platform.achievement.ItemSource.TITLE;
import static ch.stvbero.platform.achievement.MascotSlot.BACKGROUND;
import static ch.stvbero.platform.achievement.MascotSlot.DECO;
import static ch.stvbero.platform.achievement.MascotSlot.GLASSES;
import static ch.stvbero.platform.achievement.MascotSlot.HAND;
import static ch.stvbero.platform.achievement.MascotSlot.HAT;
import static ch.stvbero.platform.achievement.MascotSlot.NECK;
import static ch.stvbero.platform.achievement.MascotSlot.SHELF;
import static ch.stvbero.platform.achievement.MascotSlot.SKIN;

/**
 * Every gadget of the mascot and of the shelf of trophies (ERR-61, ERR-62, ERR-65, ERR-66) with where it goes and
 * how it is got: free, for a level of the series, for an achievement (every achievement gives exactly one), from
 * the shop for points, or as the design of a title while it is held. Names and drawings are texts and pictures of
 * the user interface and live in the frontend.
 */
@Schema(name = "MascotItemId")
public enum MascotItem {

    // --- Colours and designs -----------------------------------------------------------------------------------
    CORAL(SKIN),
    MINT(SKIN, SHOP, 60),
    SKY(SKIN, SHOP, 60),
    LILAC(SKIN, SHOP, 60),
    LEMON(SKIN, SHOP, 60),
    BUBBLEGUM(SKIN, SHOP, 60),
    SLATE(SKIN, SHOP, 60),
    DOTTY(SKIN, SHOP, 150),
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
    PINSTRIPE(SKIN, LEVEL, 11),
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
    SUNSET(BACKGROUND, SHOP, 100),
    OCEAN(BACKGROUND, SHOP, 100),
    MEADOW(BACKGROUND, SHOP, 100),
    HEARTS(BACKGROUND, SHOP, 120),
    HALL(BACKGROUND, SHOP, 150),
    DISCO(BACKGROUND, SHOP, 250),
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
    BARN_DOOR(BACKGROUND, Achievement.OPEN_DOOR),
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
    FLAME(HAT, Achievement.COMEBACK),
    HEADPHONES(HAT, Achievement.TURNAROUND),
    TAXI_SIGN(HAT, Achievement.DRIVER),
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
    FLOWER(HAT, SHOP, 80),
    CAP(HAT, SHOP, 100),
    BEANIE(HAT, SHOP, 100),
    CHEF_HAT(HAT, SHOP, 150),
    COWBOY_HAT(HAT, SHOP, 150),
    PIRATE_HAT(HAT, SHOP, 200),
    UNICORN_HORN(HAT, SHOP, 300),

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
    NERD_GLASSES(GLASSES, SHOP, 100),
    CLOWN_NOSE(GLASSES, SHOP, 100),
    MOUSTACHE(GLASSES, SHOP, 120),
    HEART_GLASSES(GLASSES, SHOP, 120),
    SKI_GOGGLES(GLASSES, SHOP, 150),

    // --- Round the neck ----------------------------------------------------------------------------------------
    TIE(NECK, LEVEL, 7),
    BOW_TIE(NECK, LEVEL, 10),
    CHAIN(NECK, LEVEL, 15),
    TOWEL(NECK, Achievement.PRACTICES),
    BRONZE_MEDAL(NECK, Achievement.SEASON_80),
    LIFE_RING(NECK, Achievement.RESCUE),
    SASH(NECK, Achievement.COLLECTOR),
    HEART_PENDANT(NECK, Achievement.TOKEN_FAIR),
    STOPWATCH(NECK, Achievement.BUZZER),
    DIAMOND(NECK, Achievement.HARD_CORE),
    SCARF(NECK, SHOP, 100),
    WHISTLE(NECK, SHOP, 100),
    LEI(NECK, SHOP, 150),

    // --- In a hand ---------------------------------------------------------------------------------------------
    PENCIL(HAND, LEVEL, 1),
    ALARM_CLOCK(HAND, LEVEL, 5),
    CALENDAR(HAND, LEVEL, 6),
    CRYSTAL_BALL(HAND, LEVEL, 14),
    LIGHTNING_BOLT(HAND, Achievement.LIGHTNING),
    FINISH_FLAG(HAND, Achievement.FIRST),
    DUMBBELL(HAND, Achievement.MONTH_ALL),
    HALL_KEY(HAND, Achievement.SEASON_95),
    COFFEE(HAND, Achievement.PRE_TRAINING),
    DRINK(HAND, Achievement.SOCIAL),
    STICK(HAND, Achievement.READY),
    GOLDEN_STICK(HAND, Achievement.TOP_SCORER),
    LOLLIPOP(HAND, Achievement.ASSISTS),
    BALL(HAND, Achievement.FIRST_GOAL),
    STOP_SIGN(HAND, Achievement.NO_YOU_DONT),
    CAKE(HAND, Achievement.TENTH_GOAL),
    HOBBY_HORSE(HAND, Achievement.HOT_STICK),
    TROPHY(HAND, Achievement.MVP),
    WRENCH(HAND, Achievement.TOKEN_ENGINE),
    GOALIE_GLOVE(HAND, Achievement.TOKEN_ARMS),
    MEGAPHONE(HAND, Achievement.TOKEN_MOOD),
    DICE(HAND, Achievement.REPDIGIT),
    PINWHEEL(HAND, Achievement.YES_NO),
    PIZZA(HAND, Achievement.HUNDRED),
    SIGNAL(HAND, Achievement.GERMAN_RAIL),
    RED_LANTERN(HAND, Achievement.LAST_ONE),
    HOURGLASS(HAND, Achievement.PENALTY_HOLDER),
    WATER_BOTTLE(HAND, SHOP, 80),
    BALLOON(HAND, SHOP, 100),
    ICE_CREAM(HAND, SHOP, 100),
    BOUQUET(HAND, SHOP, 100),
    CHEESE(HAND, SHOP, 100),
    POMPOM(HAND, SHOP, 120),
    UMBRELLA(HAND, SHOP, 120),
    FOAM_FINGER(HAND, SHOP, 150),
    MAGIC_WAND(HAND, SHOP, 250),

    // --- The shelf of trophies: its board and what decorates it -----------------------------------------------
    OAK(SHELF),
    WALNUT(SHELF, SHOP, 50),
    WHITE_BOARD(SHELF, SHOP, 50),
    ROSE_BOARD(SHELF, SHOP, 50),
    GLASS_BOARD(SHELF, SHOP, 100),
    GOLD_BOARD(SHELF, SHOP, 200),
    PLANT(DECO),
    CACTUS(DECO, SHOP, 40),
    FLOWER_POT(DECO, SHOP, 40),
    BOOKS(DECO, SHOP, 60),
    RUBBER_DUCK(DECO, SHOP, 60),
    TEAM_PHOTO(DECO, SHOP, 80),
    MATCH_BALL(DECO, SHOP, 80),
    LAVA_LAMP(DECO, SHOP, 100),
    BONSAI(DECO, SHOP, 120),
    SNOW_GLOBE(DECO, SHOP, 120),
    GNOME(DECO, SHOP, 150);

    public final MascotSlot slot;
    public final ItemSource source;
    /** {@link ItemSource#LEVEL}: the level of the series that gives it. */
    public final Integer level;
    /** {@link ItemSource#ACHIEVEMENT}: the achievement that gives it. {@link ItemSource#TITLE}: the title it is worn for. */
    public final Achievement achievement;
    /** {@link ItemSource#SHOP}: what it costs in points. */
    public final Integer price;

    MascotItem(MascotSlot slot) {
        this(slot, ItemSource.FREE, null, null, null);
    }

    MascotItem(MascotSlot slot, Achievement achievement) {
        this(slot, ItemSource.ACHIEVEMENT, null, achievement, null);
    }

    MascotItem(MascotSlot slot, ItemSource source, Achievement title) {
        this(slot, source, null, title, null);
    }

    MascotItem(MascotSlot slot, ItemSource source, int number) {
        this(slot, source, source == LEVEL ? Integer.valueOf(number) : null, null,
                source == SHOP ? Integer.valueOf(number) : null);
    }

    MascotItem(MascotSlot slot, ItemSource source, Integer level, Achievement achievement, Integer price) {
        this.slot = slot;
        this.source = source;
        this.level = level;
        this.achievement = achievement;
        this.price = price;
    }
}
