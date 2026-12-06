package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.MascotDto.Outfit;
import ch.stvbero.platform.achievement.MascotDto.Shelf;
import ch.stvbero.platform.achievement.MascotRules.Had;
import ch.stvbero.platform.achievement.MascotRules.Has;
import ch.stvbero.platform.core.error.DomainError;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;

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
        assertThat(MascotRules.points(List.of()), equalTo(0));
        assertThat(MascotRules.points(List.of(new Had(Achievement.WEEK_DONE, 3, true),
                new Had(Achievement.FIRST, 2, true), new Had(Achievement.MVP, 1, true))), equalTo(30 + 50 + 50));
        // A trophy counts like an award; every star gives the points of the rarity of that star (E-235)
        assertThat(MascotRules.points(List.of(new Had(Achievement.PRACTICES, 2, true),
                new Had(Achievement.GOAL_RECORD, 1, true))), equalTo(10 + 25 + 100));
        assertThat(MascotRules.points(List.of(new Had(Achievement.PRACTICES, 5, true))), equalTo(10 + 25 + 25 + 50 + 100));
        assertThat(MascotRules.points(List.of(new Had(Achievement.COLLECTOR, 3, true))), equalTo(25 + 50 + 100));
        assertThat(MascotRules.points(List.of(new Had(Achievement.WEEK_DONE, 1, true),
                new Had(Achievement.NO_SHOW, 2, true))), equalTo(10 - 40));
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
    void err36WhatIsSwitchedOffDoesNotCountInEitherDirection() {
        assertThat(MascotRules.points(List.of(new Had(Achievement.WEEK_DONE, 4, false),
                new Had(Achievement.NO_SHOW, 2, false), new Had(Achievement.FIRST, 1, true))), equalTo(25));
    }

    @Test
    void err61EveryAchievementGivesAGadgetAndTheRareOnesAFriendOrAnAnimationToo() {
        for (Achievement achievement : Achievement.values()) {
            // What it gives the first time: without the further stars and without the gadgets of single opponents
            List<MascotItem> items = Arrays.stream(MascotItem.values())
                    .filter(item -> item.source == ItemSource.ACHIEVEMENT && item.achievement == achievement
                            && item.subject == null && (item.star == null || item.star == 1)).toList();
            List<MascotItem> gadgets = items.stream().filter(item -> !EXTRAS.contains(item.slot)).toList();
            // One gadget each; the tenth goal pays the cake and the can, the «Phönix» gives a burning set (E-234),
            // «Krakenarm» the glove and the helmet of a goalie (E-241)
            assertThat(achievement.name(), gadgets, hasSize(achievement == Achievement.COMEBACK ? 5
                    : achievement == Achievement.TENTH_GOAL || achievement == Achievement.TOKEN_ARMS ? 2 : 1));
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
        Has two = new Has(0, Set.of(Achievement.HOT_STICK), Map.of(Achievement.HOT_STICK, 2), Set.of(), Set.of(), Set.of());
        assertThat(MascotRules.owned(MascotItem.HOBBY_HORSE_1, two), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.HOBBY_HORSE_2, two), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.HOBBY_HORSE_3, two), equalTo(false));
        // The stars of one achievement give nothing of another
        assertThat(MascotRules.owned(MascotItem.CAR_FISH_1, two), equalTo(false));
        // What an achievement that counts gives beside its stars comes with the first one
        Has driven = new Has(0, Set.of(Achievement.KILOMETRES), Map.of(Achievement.KILOMETRES, 1), Set.of(), Set.of(),
                Set.of());
        assertThat(MascotRules.owned(MascotItem.ROAD, driven), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.CAR_FISH_1, driven), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.CAR_FISH_2, driven), equalTo(false));
    }

    @Test
    void err35ABeatenOpponentGivesItsOwnGadget() {
        List<MascotItem> forOpponents = Arrays.stream(MascotItem.values()).filter(item -> item.subject != null).toList();
        assertThat(forOpponents, hasSize(19));
        forOpponents.forEach(item -> assertThat(item.name(), item.achievement, equalTo(Achievement.BEATEN)));
        // 17 opponents: UH Appenzell II gives two, the recipe and the cheese, HC Weggis-Küssnacht the kiss and the lake
        assertThat(forOpponents.stream().map(item -> MascotRules.opponent(item.subject)).distinct().count(), equalTo(17L));
        Has beaten = new Has(0, Set.of(Achievement.BEATEN), Map.of(), Set.of(MascotRules.opponent(" wild goose ")),
                Set.of(), Set.of());
        assertThat(MascotRules.owned(MascotItem.SUN_MASK, beaten), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.DEVIL_HORNS, beaten), equalTo(false));
        // The eye patch is only for an opponent without a gadget of its own (E-232)
        assertThat(MascotRules.owned(MascotItem.EYE_PATCH, beaten), equalTo(false));
        Has plain = new Has(0, Set.of(Achievement.BEATEN), Map.of(),
                Set.of(MascotRules.opponent("wild goose"), MascotRules.opponent("UHC Musterdorf")), Set.of(), Set.of());
        assertThat(MascotRules.owned(MascotItem.EYE_PATCH, plain), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.SUN_MASK, plain), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.SUN_MASK, has(0, Set.of(Achievement.BEATEN), Set.of())), equalTo(false));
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
        assertThat(Achievement.PENALTY_HOLDER.trophy(), equalTo(true));
        // The MVP hangs as a banner that counts
        assertThat(Achievement.MVP.trophy(), equalTo(false));
        assertThat(Achievement.MIP.trophy(), equalTo(false));
        assertThat(Achievement.WEEK_DONE.trophy(), equalTo(false));
    }

    @Test
    void err65TheShelfHoldsABoardAndADecorationAtEachEnd() {
        Has has = has(0, Set.of(), Set.of(MascotItem.CACTUS, MascotItem.WALNUT));
        // The plain board and the first plant are everybody's
        assertThat(MascotRules.owned(MascotItem.OAK, NOTHING), equalTo(true));
        assertThat(MascotRules.owned(MascotItem.PLANT, NOTHING), equalTo(true));
        assertDoesNotThrow(() -> MascotRules.checkShelf(new Shelf(null, null, null), has));
        assertDoesNotThrow(() -> MascotRules.checkShelf(new Shelf(MascotItem.WALNUT, MascotItem.PLANT, MascotItem.CACTUS), has));
        assertDoesNotThrow(() -> MascotRules.checkShelf(new Shelf(MascotItem.OAK, MascotItem.CACTUS, MascotItem.CACTUS), has));

        assertThat(assertThrows(DomainError.class, () -> MascotRules.checkShelf(
                new Shelf(MascotItem.PLANT, null, null), has)).status(), equalTo(400));
        assertThat(assertThrows(DomainError.class, () -> MascotRules.checkShelf(
                new Shelf(null, MascotItem.WALNUT, null), has)).status(), equalTo(400));
        assertThat(assertThrows(DomainError.class, () -> MascotRules.checkShelf(
                new Shelf(null, null, MascotItem.CAP), has)).status(), equalTo(400));
        DomainError notHers = assertThrows(DomainError.class, () -> MascotRules.checkShelf(
                new Shelf(MascotItem.GOLD_BOARD, null, null), has));
        assertThat(notHers.status(), equalTo(409));
        // A decoration is nothing the mascot wears
        assertThat(assertThrows(DomainError.class, () -> MascotRules.checkOutfit(
                outfit(null, MascotItem.PLANT, null), has)).status(), equalTo(400));
    }
}
