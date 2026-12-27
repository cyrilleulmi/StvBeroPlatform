package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.MascotDto.Outfit;
import ch.stvbero.platform.achievement.MascotDto.Shelf;
import ch.stvbero.platform.achievement.MascotRules.Has;
import ch.stvbero.platform.core.error.DomainError;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** ERR-36, ERR-60 to ERR-66: the points, the gadgets of the mascot, what it may wear, the shelf and the shop. */
class MascotRulesTest {

    private static final Has NOTHING = has(0, Set.of(), Set.of());

    private static final Set<MascotSlot> EXTRAS = Set.of(MascotSlot.FRIEND, MascotSlot.ANIMATION);

    private static Has has(int best, Set<Achievement> earned, Set<MascotItem> bought) {
        return new Has(best, earned, bought, Set.of());
    }

    /** An outfit with a design, a hat and something in the free hand. */
    private static Outfit outfit(MascotItem skin, MascotItem hat, MascotItem hand) {
        return new Outfit(skin, null, hat, null, null, hand, null, null, null, null, null, null);
    }

    @Test
    void err36EveryAwardGivesThePointsOfItsRarityAndALoeliTakesSomeAway() {
        assertThat(Achievement.pointsOf("WEEK_DONE", "2026-W47"), equalTo(10));
        assertThat(Achievement.pointsOf("MVP", "event:1"), equalTo(50));
        assertThat(Achievement.pointsOf("NO_SHOW", "2026-11"), equalTo(-20));
        // Every star gives the points of the rarity of that star (E-235)
        assertThat(Achievement.pointsOf("PRACTICES", "star:1"), equalTo(10));
        assertThat(Achievement.pointsOf("PRACTICES", "star:4"), equalTo(50));
        assertThat(Achievement.pointsOf("PRACTICES", "star:5"), equalTo(100));
        assertThat(Achievement.pointsOf("COLLECTOR", "star:3"), equalTo(100));
        // A trophy counts like an award, the trophy of a token gives nothing on top of its tokens (ERR-46)
        assertThat(Achievement.pointsOf("GOAL_RECORD", "trophy:" + UUID.randomUUID()), equalTo(100));
        assertThat(Achievement.pointsOf("TOKEN_FIGHT", "2026-W47"), equalTo(10));
        assertThat(Achievement.pointsOf("TOKEN_FIGHT", "trophy:" + UUID.randomUUID()), equalTo(0));
        // What tells of the series, and what is no achievement any more, gives nothing
        assertThat(Achievement.pointsOf("SERIES_UP", "2026-W47"), equalTo(0));
        assertThat(Achievement.pointsOf("PENALTY_HOLDER", "trophy:x"), equalTo(0));
    }

    @Test
    void e235AllStarsAreLegendaryAndTheRarityClimbsWithEveryStar() {
        assertThat(Achievement.PRACTICES.starRarities(), equalTo(List.of(Rarity.COMMON, Rarity.RARE, Rarity.RARE,
                Rarity.EPIC, Rarity.LEGENDARY)));
        // With three stars there is no everyday one
        assertThat(Achievement.COLLECTOR.starRarities(), equalTo(List.of(Rarity.RARE, Rarity.EPIC, Rarity.LEGENDARY)));
        // «Krasses Pferd» is rarer from the start: one rare, two epic, two legendary (E-238)
        assertThat(Achievement.HOT_STICK.starRarities(), equalTo(List.of(Rarity.RARE, Rarity.EPIC, Rarity.EPIC,
                Rarity.LEGENDARY, Rarity.LEGENDARY)));
        assertThat(Achievement.HOT_STICK.points(5), equalTo(25 + 50 + 50 + 100 + 100));
        assertThat(Achievement.HOT_STICK.points(2), equalTo(25 + 50));
        for (Achievement achievement : Achievement.values()) {
            List<Rarity> rarities = achievement.starRarities();
            if (achievement.kind != AchievementKind.STARS) {
                assertThat(achievement.name(), rarities, hasSize(0));
                continue;
            }
            assertThat(achievement.name(), rarities, hasSize(achievement.stars().size()));
            assertThat(achievement.name(), rarities.get(rarities.size() - 1), equalTo(Rarity.LEGENDARY));
            // Before the first star it shows the rarity of the first
            assertThat(achievement.name(), achievement.rarity, equalTo(rarities.get(0)));
            for (int i = 1; i < rarities.size(); i++) {
                assertThat(achievement.name(), rarities.get(i).points >= rarities.get(i - 1).points, equalTo(true));
            }
        }
    }

    @Test
    void err61EveryAchievementGivesAGadgetAndTheRareOnesAFriendOrAnAnimationToo() {
        for (Achievement achievement : Achievement.values()) {
            // What it gives the first time: without the further stars and without the gadgets of single opponents
            List<MascotItem> items = Arrays.stream(MascotItem.values())
                    .filter(item -> item.source == ItemSource.ACHIEVEMENT && item.achievement == achievement
                            && item.opponent() == null && (item.star == null || item.star == 1)).toList();
            List<MascotItem> gadgets = items.stream().filter(item -> !EXTRAS.contains(item.slot)).toList();
            // One gadget each; the tenth goal pays the cake and the can, the «Phönix» gives a burning set (E-234),
            // «Krakenarm» the glove and the helmet of a goalie (E-241). The first star of the draws gives a shrug,
            // which is an animation, and the gadget only with the second star (E-256)
            assertThat(achievement.name(), gadgets, hasSize(achievement == Achievement.COMEBACK ? 5
                    : achievement == Achievement.TENTH_GOAL || achievement == Achievement.TOKEN_ARMS ? 2
                    : achievement == Achievement.DRAWS ? 0 : 1));
            // The friend that grows with the stars of the kilometres is no extra: it is what the stars give
            List<MascotItem> extras = items.stream().filter(item -> EXTRAS.contains(item.slot) && item.star == null)
                    .toList();
            assertThat(achievement.name(), extras.size() <= 1, equalTo(true));
            if (!extras.isEmpty()) {
                // A friend or an animation is a reward for what is hard to get
                assertThat(achievement.name(), achievement.rarity == Rarity.EPIC || achievement.rarity == Rarity.LEGENDARY,
                        equalTo(true));
            }
        }
    }

    @Test
    void err69To71TheStickTheFriendsAndTheAnimations() {
        // Everybody has a whole stick and an animation from the start; a friend has to be got
        assertThat(MascotItem.CLASSIC_BLADE.source, equalTo(ItemSource.FREE));
        assertThat(MascotItem.CLASSIC_GRIP.source, equalTo(ItemSource.FREE));
        assertThat(MascotItem.WIGGLE.source, equalTo(ItemSource.FREE));
        for (MascotItem item : MascotItem.values()) {
            if (item.slot == MascotSlot.FRIEND) {
                assertThat(item.name(), item.source != ItemSource.FREE, equalTo(true));
            }
            // In the shop friends and animations are dear
            if (EXTRAS.contains(item.slot) && item.source == ItemSource.SHOP) {
                assertThat(item.name(), item.price, greaterThan(150));
            }
        }
        Has has = has(18, Set.of(Achievement.READY), Set.of(MascotItem.GUPPY));
        assertDoesNotThrow(() -> MascotRules.checkOutfit(new Outfit(null, null, null, null, null, MascotItem.PENCIL,
                StickSide.LEFT, MascotItem.CLASSIC_BLADE, MascotItem.FRESH_GRIP, MascotItem.COMET, MascotItem.GUPPY,
                MascotItem.SUPERNOVA), has));
        // Every part of the stick has its place
        DomainError wrongPlace = assertThrows(DomainError.class, () -> MascotRules.checkOutfit(new Outfit(null, null,
                null, null, null, null, null, MascotItem.CLASSIC_GRIP, null, null, null, null), has));
        assertThat(wrongPlace.status(), equalTo(400));
        DomainError notHers = assertThrows(DomainError.class, () -> MascotRules.checkOutfit(new Outfit(null, null,
                null, null, null, null, null, null, null, null, MascotItem.NARWHAL, null), has));
        assertThat(notHers.rule(), equalTo("ERR-60"));
    }

    @Test
    void err62BanalThingsAreCheapAndSpecialOnesDear() {
        List<Integer> prices = Arrays.stream(MascotItem.values()).filter(item -> item.source == ItemSource.SHOP)
                .map(item -> item.price).sorted().toList();
        assertThat(prices.get(0), equalTo(5));
        assertThat(prices.get(prices.size() / 4) <= 20, equalTo(true));
        assertThat(prices.get(prices.size() - 1), greaterThan(2000));
    }

    @Test
    void err61TheLongStepsOfTheSeriesGiveADesign() {
        for (int level = 0; level <= SeriesRules.TOP; level++) {
            int reached = level;
            List<MascotItem> items = Arrays.stream(MascotItem.values())
                    .filter(item -> item.source == ItemSource.LEVEL && item.level == reached).toList();
            assertThat("level " + level, items.size(), greaterThan(0));
            boolean longStep = level > 0 && SeriesRules.STEPS.get(level - 1) >= SeriesRules.LONG_STEP;
            assertThat("level " + level, items.stream().anyMatch(item -> item.slot == MascotSlot.SKIN), equalTo(longStep));
        }
    }

    @Test
    void err61EveryStarGivesAGadgetOfItsOwn() {
        for (Achievement achievement : Achievement.values()) {
            List<Integer> stars = Arrays.stream(MascotItem.values())
                    .filter(item -> item.achievement == achievement && item.star != null).map(item -> item.star).toList();
            List<Integer> wanted = java.util.stream.IntStream.rangeClosed(1, achievement.stars().size()).boxed().toList();
            assertThat(achievement.name(), stars, equalTo(wanted));
        }
        Has two = new Has(0, Set.of(Achievement.HOT_STICK), Map.of(Achievement.HOT_STICK, 2), Map.of(), Set.of(), Set.of());
        assertThat(MascotRules.owned(MascotItem.HOBBY_HORSE_1, two), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.HOBBY_HORSE_2, two), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.HOBBY_HORSE_3, two), equalTo(false));
        // The stars of one achievement give nothing of another
        assertThat(MascotRules.owned(MascotItem.CAR_FISH_1, two), equalTo(false));
        // What an achievement that counts gives beside its stars comes with the first one
        Has driven = new Has(0, Set.of(Achievement.KILOMETRES), Map.of(Achievement.KILOMETRES, 1), Map.of(), Set.of(),
                Set.of());
        assertThat(MascotRules.owned(MascotItem.ROAD, driven), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.CAR_FISH_1, driven), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.CAR_FISH_2, driven), equalTo(false));
        // The stars of the draws give three different things, in three places (E-256)
        assertThat(MascotItem.SHRUG.slot, equalTo(MascotSlot.ANIMATION));
        assertThat(MascotItem.HALF_FULL_GLASS.slot, equalTo(MascotSlot.HAND));
        assertThat(MascotItem.SCOREBOARD.slot, equalTo(MascotSlot.FRIEND));
        Has drawn = new Has(0, Set.of(Achievement.DRAWS), Map.of(Achievement.DRAWS, 2), Map.of(), Set.of(), Set.of());
        assertThat(MascotRules.owned(MascotItem.SHRUG, drawn), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.HALF_FULL_GLASS, drawn), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.SCOREBOARD, drawn), equalTo(false));
    }

    /** E-241: «Krakenarm» gives the goalie helmet too. */
    @Test
    void err77TheKrakenArmGivesTheGoalieHelmetAsWell() {
        assertThat(MascotItem.GOALIE_HELMET.achievement, equalTo(Achievement.TOKEN_ARMS));
        assertThat(MascotItem.GOALIE_HELMET.slot, equalTo(MascotSlot.HAT));
    }

    /** What a person has with these wins: «2026 wild goose» → 1. */
    private static Has beaten(Map<OpponentRewards.Key, Integer> wins) {
        return new Has(0, Set.of(Achievement.BEATEN), Map.of(), wins, Set.of(), Set.of());
    }

    @Test
    void err35TheRewardsOfTheSeason2026HaveAGadgetForTheFirstAndAnotherForTheSecondWin() {
        List<OpponentRewards.Reward> rewards = OpponentRewards.all();
        // 17 opponents: each one gadget per win, UH Appenzell II and HC Weggis-Küssnacht two for the first
        assertThat(rewards, hasSize(36));
        assertThat(rewards.stream().map(r -> OpponentRewards.Key.of(r.season(), r.opponent())).distinct().count(),
                equalTo(17L));
        assertThat(rewards.stream().filter(r -> r.win() == 1).count(), equalTo(19L));
        assertThat(rewards.stream().filter(r -> r.win() == 2).count(), equalTo(17L));
        rewards.forEach(r -> {
            assertThat(r.item().name(), r.season(), equalTo(2026));
            assertThat(r.item().name(), r.item().achievement, equalTo(Achievement.BEATEN));
            assertThat(r.item().name(), r.item().source, equalTo(ItemSource.ACHIEVEMENT));
            assertThat(r.item().name(), r.item().opponent(), equalTo(r));
        });
        // A gadget is given once: no opponent and no win shares one with another
        assertThat(rewards.stream().map(OpponentRewards.Reward::item).distinct().count(), equalTo(36L));
        // Every gadget of «<Gegner> besiegt» belongs to an opponent, but the plain one (E-232)
        List<MascotItem> plain = Arrays.stream(MascotItem.values())
                .filter(item -> item.achievement == Achievement.BEATEN && item.opponent() == null).toList();
        assertThat(plain, equalTo(List.of(MascotItem.EYE_PATCH)));
        // The second win gives another thing, not the first one again: for every opponent it is worn somewhere else
        // or is at least a gadget of its own
        assertThat(MascotItem.SUN_MASK.opponent().win(), equalTo(1));
        assertThat(MascotItem.RED_CLOAK.opponent(), equalTo(new OpponentRewards.Reward(2026, "Wild Goose", 2,
                MascotItem.RED_CLOAK)));
        assertThat(OpponentRewards.season(java.time.LocalDate.of(2026, 6, 1)), equalTo(2026));
    }

    @Test
    void err35TheFirstWinOfASeasonGivesOneGadgetTheSecondAnother() {
        Has once = beaten(Map.of(OpponentRewards.Key.of(2026, " wild goose "), 1));
        assertThat(MascotRules.owned(MascotItem.SUN_MASK, once), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.RED_CLOAK, once), equalTo(false));
        assertThat(MascotRules.owned(MascotItem.DEVIL_HORNS, once), equalTo(false));
        // The eye patch is only for an opponent without a gadget of its own (E-232)
        assertThat(MascotRules.owned(MascotItem.EYE_PATCH, once), equalTo(false));
        Has twice = beaten(Map.of(OpponentRewards.Key.of(2026, "Wild Goose"), 2));
        assertThat(MascotRules.owned(MascotItem.SUN_MASK, twice), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.RED_CLOAK, twice), equalTo(true));
        // An opponent with two gadgets for the first win gives both at once
        Has appenzell = beaten(Map.of(OpponentRewards.Key.of(2026, "UH Appenzell II"), 1));
        assertThat(MascotRules.owned(MascotItem.SECRET_RECIPE, appenzell), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.APPENZELLER, appenzell), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.HERDSMAN_HAT, appenzell), equalTo(false));
        // ERR-77: which gadget the overview shows for which opponent and win
        assertThat(MascotItem.HERDSMAN_HAT.opponent().opponent(), equalTo("UH Appenzell II"));
        assertThat(MascotItem.HERDSMAN_HAT.opponent().win(), equalTo(2));
        assertThat(MascotItem.COW_FISH.opponent().opponent(), equalTo("Unihockey Ruswil"));
        assertThat(MascotItem.COW_FISH.opponent().win(), equalTo(1));
        assertThat(MascotRules.owned(MascotItem.SUN_MASK, has(0, Set.of(Achievement.BEATEN), Set.of())), equalTo(false));
    }

    @Test
    void err35ASeasonNobodySetUpGivesThePlainGadgetOnly() {
        // The same opponent a season later: its gadgets of 2026/27 are not won again
        Has next = beaten(Map.of(OpponentRewards.Key.of(2027, "Wild Goose"), 2));
        assertThat(MascotRules.owned(MascotItem.SUN_MASK, next), equalTo(false));
        assertThat(MascotRules.owned(MascotItem.RED_CLOAK, next), equalTo(false));
        assertThat(MascotRules.owned(MascotItem.EYE_PATCH, next), equalTo(true));
        // What she won in the season before stays hers
        Has both = beaten(Map.of(OpponentRewards.Key.of(2026, "Wild Goose"), 1, OpponentRewards.Key.of(2027, "Wild Goose"), 1));
        assertThat(MascotRules.owned(MascotItem.SUN_MASK, both), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.RED_CLOAK, both), equalTo(false));
        // An opponent that is not set up, and a win of which the season is not known
        assertThat(MascotRules.owned(MascotItem.EYE_PATCH, beaten(Map.of(OpponentRewards.Key.of(2026, "UHC Musterdorf"), 1))),
                equalTo(true));
        Has unknown = beaten(Map.of(OpponentRewards.Key.of(null, "Wild Goose"), 3));
        assertThat(MascotRules.owned(MascotItem.SUN_MASK, unknown), equalTo(false));
        assertThat(MascotRules.owned(MascotItem.EYE_PATCH, unknown), equalTo(true));
    }

    @Test
    void err61ASourceSaysWhatItNeeds() {
        for (MascotItem item : MascotItem.values()) {
            assertThat(item.name(), item.level != null, equalTo(item.source == ItemSource.LEVEL));
            assertThat(item.name(), item.achievement != null,
                    equalTo(item.source == ItemSource.ACHIEVEMENT || item.source == ItemSource.TITLE));
            assertThat(item.name(), item.price != null && item.price > 0, equalTo(item.source == ItemSource.SHOP));
        }
        // The colour everybody starts with
        assertThat(MascotItem.CORAL.source, equalTo(ItemSource.FREE));
    }

    @Test
    void err61AGadgetIsOwnedOnceItsLevelOrAchievementWasReached() {
        assertThat(MascotRules.owned(MascotItem.CORAL, NOTHING), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.SEEDLING, NOTHING), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.TOP_HAT, has(8, Set.of(), Set.of())), equalTo(false));
        // The best level counts, also after a fall
        assertThat(MascotRules.owned(MascotItem.TOP_HAT, has(9, Set.of(), Set.of())), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.TAXI_SIGN, NOTHING), equalTo(false));
        assertThat(MascotRules.owned(MascotItem.TAXI_SIGN, has(0, Set.of(Achievement.DRIVER), Set.of())), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.CAP, NOTHING), equalTo(false));
        assertThat(MascotRules.owned(MascotItem.CAP, has(0, Set.of(), Set.of(MascotItem.CAP))), equalTo(true));
    }

    @Test
    void err60TheMascotWearsOnlyWhatThePersonHasWhereItBelongs() {
        Has has = has(1, Set.of(Achievement.READY), Set.of(MascotItem.MINT));
        // The free hand holds what is made for hands
        assertDoesNotThrow(() -> MascotRules.checkOutfit(outfit(MascotItem.MINT, MascotItem.SEEDLING, MascotItem.PENCIL), has));
        assertDoesNotThrow(() -> MascotRules.checkOutfit(outfit(null, null, null), has));

        DomainError wrongPlace = assertThrows(DomainError.class, () -> MascotRules.checkOutfit(
                outfit(null, MascotItem.PENCIL, null), has));
        assertThat(wrongPlace.status(), equalTo(400));
        DomainError notHers = assertThrows(DomainError.class, () -> MascotRules.checkOutfit(
                outfit(null, MascotItem.TOP_HAT, null), has));
        assertThat(notHers.status(), equalTo(409));
        assertThat(notHers.rule(), equalTo("ERR-60"));
    }

    @Test
    void err62OnlyTheShopSellsAndOnlyForEnoughPoints() {
        assertDoesNotThrow(() -> MascotRules.checkPurchase(MascotItem.CAP, 15));
        DomainError poor = assertThrows(DomainError.class, () -> MascotRules.checkPurchase(MascotItem.CAP, 14));
        assertThat(poor.status(), equalTo(409));
        assertThat(poor.rule(), equalTo("ERR-62"));
        assertThat(assertThrows(DomainError.class, () -> MascotRules.checkPurchase(MascotItem.CAP, -20)).status(),
                equalTo(409));
        DomainError earned = assertThrows(DomainError.class, () -> MascotRules.checkPurchase(MascotItem.TOP_HAT, 9999));
        assertThat(earned.status(), equalTo(422));
        assertThat(assertThrows(DomainError.class, () -> MascotRules.checkPurchase(MascotItem.TAXI_SIGN, 9999)).status(),
                equalTo(422));
    }

    @Test
    void err66TheDesignOfTheMvpIsWornOnlyWhileSheHoldsTheTitle() {
        Has mvp = new Has(0, Set.of(Achievement.MVP), Set.of(), Set.of(Achievement.MVP));
        Has before = has(0, Set.of(Achievement.MVP), Set.of());
        assertThat(MascotItem.MVP_STAR.source, equalTo(ItemSource.TITLE));
        assertThat(MascotRules.owned(MascotItem.MVP_STAR, mvp), equalTo(true));
        // Having been the MVP once is not enough: the design goes back with the title
        assertThat(MascotRules.owned(MascotItem.MVP_STAR, before), equalTo(false));
        // What the title gives for good stays hers
        assertThat(MascotRules.owned(MascotItem.TROPHY, before), equalTo(true));

        assertThat(MascotRules.forced(Set.of(Achievement.MVP)),
                equalTo(outfit(MascotItem.MVP_STAR, null, null)));
        assertThat(MascotRules.forced(Set.of()), equalTo(null));
        assertThat(MascotRules.forced(Set.of(Achievement.TOP_SCORER)), equalTo(null));

        // The mascot wears it by itself: it is never picked, not even by the MVP
        DomainError picked = assertThrows(DomainError.class, () -> MascotRules.checkOutfit(
                outfit(MascotItem.MVP_STAR, null, null), mvp));
        assertThat(picked.status(), equalTo(409));
        assertThat(picked.rule(), equalTo("ERR-66"));
    }

    @Test
    void err64TheChallengeTrophiesStandOnTheShelf() {
        assertThat(Achievement.TOP_SCORER.trophy(), equalTo(true));
        assertThat(Achievement.GOAL_RECORD.trophy(), equalTo(true));
        assertThat(Achievement.ASSISTS.trophy(), equalTo(true));
        // The MVP hangs as a banner that counts
        assertThat(Achievement.MVP.trophy(), equalTo(false));
        assertThat(Achievement.MIP.trophy(), equalTo(false));
        assertThat(Achievement.WEEK_DONE.trophy(), equalTo(false));
    }

    @Test
    void err65TheShelfHasALookThePersonHas() {
        Has has = has(0, Set.of(), Set.of(MascotItem.JUNGLE_BOARD, MascotItem.WALNUT));
        // The plain board is everybody's
        assertThat(MascotRules.owned(MascotItem.OAK, NOTHING), equalTo(true));
        assertDoesNotThrow(() -> MascotRules.checkShelf(new Shelf(null), has));
        assertDoesNotThrow(() -> MascotRules.checkShelf(new Shelf(MascotItem.WALNUT), has));
        assertDoesNotThrow(() -> MascotRules.checkShelf(new Shelf(MascotItem.JUNGLE_BOARD), has));
        assertDoesNotThrow(() -> MascotRules.checkShelf(new Shelf(MascotItem.OAK), has));

        // What is no look of the shelf does not fit
        assertThat(assertThrows(DomainError.class, () -> MascotRules.checkShelf(new Shelf(MascotItem.CAP), has)).status(),
                equalTo(400));
        DomainError notHers = assertThrows(DomainError.class, () -> MascotRules.checkShelf(new Shelf(MascotItem.GOLD_BOARD), has));
        assertThat(notHers.status(), equalTo(409));
        // A look of the shelf is nothing the mascot wears
        assertThat(assertThrows(DomainError.class, () -> MascotRules.checkOutfit(
                outfit(null, MascotItem.WALNUT, null), has)).status(), equalTo(400));
    }
}
