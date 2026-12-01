package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.MascotDto.Outfit;
import ch.stvbero.platform.achievement.MascotDto.Shelf;
import ch.stvbero.platform.achievement.MascotRules.Had;
import ch.stvbero.platform.achievement.MascotRules.Has;
import ch.stvbero.platform.core.error.DomainError;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;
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

    private static Has has(int best, Set<Achievement> earned, Set<MascotItem> bought) {
        return new Has(best, earned, bought, Set.of());
    }

    @Test
    void err36EveryAwardGivesThePointsOfItsRarityAndALoeliTakesSomeAway() {
        assertThat(MascotRules.points(List.of()), equalTo(0));
        assertThat(MascotRules.points(List.of(new Had(Achievement.WEEK_DONE, 3, true),
                new Had(Achievement.FIRST, 2, true), new Had(Achievement.MVP, 1, true))), equalTo(30 + 50 + 50));
        // Stars and trophies count like awards
        assertThat(MascotRules.points(List.of(new Had(Achievement.PRACTICES, 2, true),
                new Had(Achievement.GOAL_RECORD, 1, true))), equalTo(20 + 100));
        assertThat(MascotRules.points(List.of(new Had(Achievement.WEEK_DONE, 1, true),
                new Had(Achievement.NO_SHOW, 2, true))), equalTo(10 - 40));
    }

    @Test
    void err36WhatIsSwitchedOffDoesNotCountInEitherDirection() {
        assertThat(MascotRules.points(List.of(new Had(Achievement.WEEK_DONE, 4, false),
                new Had(Achievement.NO_SHOW, 2, false), new Had(Achievement.FIRST, 1, true))), equalTo(25));
    }

    @Test
    void err61EveryAchievementGivesExactlyOneGadget() {
        for (Achievement achievement : Achievement.values()) {
            assertThat(achievement.name(), Arrays.stream(MascotItem.values())
                    .filter(item -> item.source == ItemSource.ACHIEVEMENT && item.achievement == achievement).toList(),
                    hasSize(1));
        }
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
        // A hand holds what is made for hands, left or right, also the same thing twice
        assertDoesNotThrow(() -> MascotRules.checkOutfit(new Outfit(MascotItem.MINT, null, MascotItem.SEEDLING, null,
                null, MascotItem.STICK, MascotItem.PENCIL), has));
        assertDoesNotThrow(() -> MascotRules.checkOutfit(new Outfit(null, null, null, null, null, MascotItem.STICK,
                MascotItem.STICK), has));
        assertDoesNotThrow(() -> MascotRules.checkOutfit(new Outfit(null, null, null, null, null, null, null), has));

        DomainError wrongPlace = assertThrows(DomainError.class, () -> MascotRules.checkOutfit(
                new Outfit(null, null, MascotItem.STICK, null, null, null, null), has));
        assertThat(wrongPlace.status(), equalTo(400));
        DomainError notHers = assertThrows(DomainError.class, () -> MascotRules.checkOutfit(
                new Outfit(null, null, MascotItem.TOP_HAT, null, null, null, null), has));
        assertThat(notHers.status(), equalTo(409));
        assertThat(notHers.rule(), equalTo("ERR-60"));
    }

    @Test
    void err62OnlyTheShopSellsAndOnlyForEnoughPoints() {
        assertDoesNotThrow(() -> MascotRules.checkPurchase(MascotItem.CAP, 100));
        DomainError poor = assertThrows(DomainError.class, () -> MascotRules.checkPurchase(MascotItem.CAP, 99));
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
                equalTo(new Outfit(MascotItem.MVP_STAR, null, null, null, null, null, null)));
        assertThat(MascotRules.forced(Set.of()), equalTo(null));
        assertThat(MascotRules.forced(Set.of(Achievement.TOP_SCORER)), equalTo(null));

        // The mascot wears it by itself: it is never picked, not even by the MVP
        DomainError picked = assertThrows(DomainError.class, () -> MascotRules.checkOutfit(
                new Outfit(MascotItem.MVP_STAR, null, null, null, null, null, null), mvp));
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
                new Outfit(null, null, MascotItem.PLANT, null, null, null, null), has)).status(), equalTo(400));
    }
}
