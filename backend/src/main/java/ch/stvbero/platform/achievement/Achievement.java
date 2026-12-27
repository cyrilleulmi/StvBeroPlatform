package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.team.TeamRole;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.util.List;

import static ch.stvbero.platform.achievement.Achievement.Flag.COACHES;
import static ch.stvbero.platform.achievement.Achievement.Flag.BY_HAND;
import static ch.stvbero.platform.achievement.Achievement.Flag.OFF;
import static ch.stvbero.platform.achievement.Achievement.Flag.PLAYERS;
import static ch.stvbero.platform.achievement.Achievement.Flag.SECRET;
import static ch.stvbero.platform.achievement.AchievementKind.HOLDER;
import static ch.stvbero.platform.achievement.AchievementKind.ONCE;
import static ch.stvbero.platform.achievement.AchievementKind.REPEAT;
import static ch.stvbero.platform.achievement.AchievementKind.STARS;
import static ch.stvbero.platform.achievement.AchievementScope.CLUB;
import static ch.stvbero.platform.achievement.AchievementScope.TEAM;
import static ch.stvbero.platform.achievement.Rarity.COMMON;
import static ch.stvbero.platform.achievement.Rarity.EPIC;
import static ch.stvbero.platform.achievement.Rarity.LEGENDARY;
import static ch.stvbero.platform.achievement.Rarity.LOELI;
import static ch.stvbero.platform.achievement.Rarity.RARE;

/**
 * Every achievement there is (ERR-20, the catalogue in docs/requirements/19-achievements.md). The backend knows
 * what decides: who switches it on, how often it can be earned, the stars. Names, icons and descriptions are texts
 * of the user interface and live in the frontend.
 */
@Schema(name = "AchievementId")
public enum Achievement {

    // Answers
    WEEK_DONE(CLUB, REPEAT, COMMON, 2),
    LIGHTNING(CLUB, REPEAT, RARE, 1, SECRET),
    FIRST(TEAM, REPEAT, RARE, 1),
    NO_REMINDER(CLUB, REPEAT, RARE, 2),
    PLANNER(CLUB, REPEAT, COMMON, 2),

    // Presence
    MONTH_ALL(TEAM, REPEAT, COMMON, 1),
    PRACTICES(TEAM, STARS, 1, new int[] {10, 25, 50, 100, 250}),
    SEASON_80(TEAM, REPEAT, RARE, 1),
    SEASON_90(TEAM, REPEAT, EPIC, 1),
    SEASON_95(TEAM, REPEAT, LEGENDARY, 2, SECRET),
    PRE_TRAINING(TEAM, STARS, 1, new int[] {5, 10, 20, 40, 80}),
    VOLUNTARY(TEAM, REPEAT, COMMON, 1),
    MATCH_DAYS(TEAM, REPEAT, EPIC, 1),
    COMEBACK(TEAM, REPEAT, LEGENDARY, 1),
    HOLIDAY_RETURN(TEAM, REPEAT, COMMON, 1),
    SOCIAL(TEAM, REPEAT, COMMON, 2),

    // Together
    FULL_HOUSE(TEAM, REPEAT, RARE, 1),
    ALL_ANSWERED(TEAM, REPEAT, RARE, 2),
    CLEAN_SHEET(TEAM, REPEAT, RARE, 1),
    TURNAROUND(TEAM, REPEAT, RARE, 2),
    DOUBLE(TEAM, REPEAT, RARE, 1),
    TEN_GOALS(TEAM, REPEAT, EPIC, 1),
    /** «Not great, not terrible»: the matches that ended in a draw. A draw is no win: it beats nobody (ERR-35). */
    DRAWS(TEAM, STARS, 1, new int[] {1, 2, 4, 7, 10}),

    // Driving
    DRIVER(TEAM, REPEAT, COMMON, 1),
    KILOMETRES(TEAM, STARS, 2, new int[] {100, 250, 500, 1000, 2500}),
    RESCUE(TEAM, REPEAT, RARE, 1, BY_HAND),

    // Coaching (ERR-30): what coaches earn, and what a player earns who leads a practice in their place
    COACH_PRACTICES(TEAM, STARS, 1, new int[] {10, 25, 50, 100, 250}, COACHES),
    COACH_WINS(TEAM, STARS, 1, new int[] {1, 5, 10, 25, 50}, COACHES),
    LEAD(TEAM, REPEAT, RARE, 1, PLAYERS),

    // Collecting
    READY(CLUB, ONCE, COMMON, 1),
    COLLECTOR(CLUB, STARS, 1, new int[] {10, 25, 40}, OFF),

    // On the field
    TOP_SCORER(TEAM, HOLDER, EPIC, 1),
    GOAL_RECORD(TEAM, HOLDER, LEGENDARY, 1),
    ASSISTS(TEAM, HOLDER, EPIC, 1),
    HATTRICK(TEAM, REPEAT, EPIC, 1),
    FIRST_GOAL(TEAM, REPEAT, COMMON, 1),
    PARTY_STARTED(TEAM, REPEAT, RARE, 1),
    MEEP(TEAM, REPEAT, EPIC, 2),
    NO_YOU_DONT(TEAM, REPEAT, EPIC, 1),
    TENTH_GOAL(TEAM, REPEAT, EPIC, 2),
    /** Its stars are rarer than the rule says: one rare, two epic, two legendary (E-238). */
    HOT_STICK(TEAM, STARS, 1, new int[] {2, 3, 5, 10, 20}, new Rarity[] {RARE, EPIC, EPIC, LEGENDARY, LEGENDARY}),
    BLIND_SAVE(TEAM, REPEAT, EPIC, 1),
    MVP(TEAM, REPEAT, EPIC, 1),
    MIP(TEAM, REPEAT, LEGENDARY, 1),

    // Tokens from the team: each is a challenge trophy too, for whoever got the most of it in the season (ERR-46)
    TOKEN_ENGINE(TEAM, HOLDER, COMMON, 1),
    TOKEN_LEVEL_UP(TEAM, HOLDER, COMMON, 1),
    TOKEN_PASS(TEAM, HOLDER, COMMON, 1),
    TOKEN_WALL(TEAM, HOLDER, COMMON, 1),
    TOKEN_ARMS(TEAM, HOLDER, COMMON, 1),
    TOKEN_MOOD(TEAM, HOLDER, COMMON, 1),
    TOKEN_FIGHT(TEAM, HOLDER, COMMON, 2),
    TOKEN_TRICK(TEAM, HOLDER, COMMON, 1),
    TOKEN_FAIR(TEAM, HOLDER, COMMON, 1),

    // Secret
    WORD_KEPT(CLUB, REPEAT, EPIC, 2, SECRET),
    CLOCKWORK(CLUB, REPEAT, LEGENDARY, 1, SECRET),
    NIGHT_OWL(CLUB, REPEAT, RARE, 1, SECRET),
    THREE_AM(CLUB, REPEAT, EPIC, 1, SECRET),
    ROOSTER(CLUB, REPEAT, RARE, 2, SECRET),
    REPDIGIT(CLUB, REPEAT, EPIC, 2, SECRET),
    BUZZER(CLUB, REPEAT, EPIC, 1, SECRET),
    YES_NO(CLUB, REPEAT, RARE, 1, SECRET),
    RAINBOW(CLUB, REPEAT, RARE, 1, SECRET),
    FRIDAY_13(CLUB, REPEAT, EPIC, 1, SECRET),
    SANTA(CLUB, REPEAT, RARE, 1, SECRET),
    CARNIVAL(CLUB, REPEAT, EPIC, 1, SECRET),
    NEW_YEAR(CLUB, REPEAT, RARE, 1, SECRET),
    HARD_CORE(TEAM, REPEAT, RARE, 1, SECRET),
    MASCOT(CLUB, ONCE, RARE, 1, SECRET),
    HUNDRED(TEAM, ONCE, LEGENDARY, 1, SECRET),
    /** One per beaten opponent: the award names the opponent as its subject (ERR-35). */
    BEATEN(TEAM, REPEAT, RARE, 1, SECRET),

    // «Löli»: teasing, off until the coaches of a team switch it on (ERR-04); every one costs points (ERR-36)
    GERMAN_RAIL(TEAM, REPEAT, LOELI, 1),
    NO_SHOW(TEAM, REPEAT, LOELI, 1),
    REMINDER_SUB(TEAM, REPEAT, LOELI, 1),
    LAST_ONE(TEAM, REPEAT, LOELI, 1),
    HALL_ALLERGY(TEAM, REPEAT, LOELI, 1),
    GHOST_RETURN(TEAM, REPEAT, LOELI, 1),
    PENALTY_BOX(TEAM, REPEAT, LOELI, 1);

    enum Flag {
        /** Shown only once it is earned. */
        SECRET,
        /** Proposed as switched off. */
        OFF,
        /** The platform has no data to award it: only a coach gives it by hand (ERR-23, ERR-73). */
        BY_HAND,
        /** Only the coaches of a team can earn it; it is not among the banners of its players (ERR-30). */
        COACHES,
        /** Only the players of a team can earn it; it is not among the banners of its coaches (ERR-30). */
        PLAYERS
    }

    public final AchievementScope scope;
    public final AchievementKind kind;
    public final Rarity rarity;
    /** How many looks (name and icon) a team can pick from; the first is the default of active teams. */
    public final int looks;
    private final int[] stars;
    /** The rarity of each star where it is not the one of {@link #starRarity}; otherwise {@code null}. */
    private final Rarity[] ownStarRarities;
    private final List<Flag> flags;

    Achievement(AchievementScope scope, AchievementKind kind, Rarity rarity, int looks, Flag... flags) {
        this(scope, kind, rarity, looks, new int[0], null, flags);
    }

    /** One that counts: its rarity follows its stars (E-235). */
    Achievement(AchievementScope scope, AchievementKind kind, int looks, int[] stars, Flag... flags) {
        this(scope, kind, starRarity(1, stars.length), looks, stars, null, flags);
    }

    /** One that counts, with a rarity of its own for every star (E-238). */
    Achievement(AchievementScope scope, AchievementKind kind, int looks, int[] stars, Rarity[] starRarities) {
        this(scope, kind, starRarities[0], looks, stars, starRarities);
    }

    private Achievement(AchievementScope scope, AchievementKind kind, Rarity rarity, int looks, int[] stars,
                        Rarity[] ownStarRarities, Flag... flags) {
        this.scope = scope;
        this.kind = kind;
        this.rarity = rarity;
        this.looks = looks;
        this.stars = stars;
        this.ownStarRarities = ownStarRarities;
        this.flags = List.of(flags);
    }

    /**
     * The rarity of a star of an achievement with {@code of} stars (E-235): all of them is always legendary, the
     * one before epic; the first of four or more is «Alltag», what lies between is rare.
     */
    static Rarity starRarity(int star, int of) {
        if (star >= of) {
            return LEGENDARY;
        }
        if (star == of - 1) {
            return EPIC;
        }
        return star <= 1 && of > 3 ? COMMON : RARE;
    }

    /** The rarity of each star, the first one first; empty unless it counts. For such a one {@link #rarity} is the first. */
    public List<Rarity> starRarities() {
        if (ownStarRarities != null) {
            return List.of(ownStarRarities);
        }
        return java.util.stream.IntStream.rangeClosed(1, stars.length).mapToObj(star -> starRarity(star, stars.length))
                .toList();
    }

    /** A «Löli» is always secret (ERR-04). */
    public boolean secret() {
        return rarity == LOELI || flags.contains(SECRET);
    }

    public boolean loeli() {
        return rarity == LOELI;
    }

    /** Switched on unless a team or the club says otherwise; a «Löli» starts switched off. */
    public boolean enabledByDefault() {
        return rarity != LOELI && !flags.contains(OFF);
    }

    public boolean computed() {
        return !flags.contains(BY_HAND);
    }

    /** The role in the team that can earn it, or {@code null}: every member (ERR-30). */
    public TeamRole earnedBy() {
        return flags.contains(COACHES) ? TeamRole.COACH : flags.contains(PLAYERS) ? TeamRole.PLAYER : null;
    }

    /**
     * A token team mates hand each other after a match day (ERR-42). Every token she gets is an award of its own;
     * the trophy is with whoever got the most of them in the season (ERR-46).
     */
    public boolean token() {
        return name().startsWith("TOKEN_");
    }

    /** A challenge trophy: it stands on the shelf of trophies instead of hanging with the banners (ERR-64). */
    public boolean trophy() {
        return kind == HOLDER;
    }

    /** The points every award of it gives; a «Löli» takes points away (ERR-36). One that counts: its first star. */
    public int points() {
        return rarity.points;
    }

    /**
     * The points of {@code count} awards of it (ERR-36). One that counts gives for every star the points of the
     * rarity of that star (E-235).
     */
    public int points(int count) {
        if (kind != AchievementKind.STARS) {
            return rarity.points * count;
        }
        return starRarities().stream().limit(Math.max(0, count)).mapToInt(r -> r.points).sum();
    }

    /**
     * The points one award of it gives, fixed when it is given (ERR-36, E-252): a star those of the rarity of that
     * star, the trophy of a token none (its tokens gave them), every other the points of its rarity. What tells of
     * the series is no achievement and gives nothing.
     */
    public static int pointsOf(String achievement, String period) {
        Achievement known = AchievementSettings.known(achievement);
        if (known == null) {
            return 0;
        }
        if (period.startsWith("trophy:")) {
            return known.token() ? 0 : known.rarity.points;
        }
        if (known.kind == AchievementKind.STARS && period.startsWith("star:")) {
            int star = Integer.parseInt(period.substring("star:".length()));
            return known.starRarities().get(Math.min(star, known.starRarities().size()) - 1).points;
        }
        return known.rarity.points;
    }

    /** The look a team of this kind gets without a choice: junior teams the last one, the tamer. */
    public int defaultLook(Audience audience) {
        return audience == Audience.JUNIOR ? looks - 1 : 0;
    }

    /** What it takes for each star, ascending; empty unless the kind is {@link AchievementKind#STARS}. */
    public List<Integer> stars() {
        return java.util.Arrays.stream(stars).boxed().toList();
    }

    /** How many stars this value reaches. */
    public int starsFor(int value) {
        int reached = 0;
        for (int threshold : stars) {
            if (value >= threshold) {
                reached++;
            }
        }
        return reached;
    }
}
