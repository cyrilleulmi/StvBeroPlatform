package ch.stvbero.platform.attendance.event;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MatchSlotRulesTest {

    private static final Instant NINE = Instant.parse("2026-11-22T08:00:00Z");
    private static final Instant ELEVEN = Instant.parse("2026-11-22T10:00:00Z");

    @Test
    void ter33EveryMatchLastsTheMatchDurationOfTheTeam() {
        assertEquals(List.of(
                        new MatchSlotRules.Slot(NINE, NINE.plusSeconds(50 * 60), "UHC Nord", true),
                        new MatchSlotRules.Slot(ELEVEN, ELEVEN.plusSeconds(50 * 60), "UHC Süd", false)),
                MatchSlotRules.slots(List.of(new MatchSlotRules.Stored(ELEVEN, "UHC Süd", false),
                        new MatchSlotRules.Stored(NINE, "UHC Nord", true)), 50));
    }

    @Test
    void ter33AMatchWithoutStartIsLeftOut() {
        assertEquals(1, MatchSlotRules.slots(Arrays.asList(new MatchSlotRules.Stored(NINE, "UHC Nord", true),
                new MatchSlotRules.Stored(null, "UHC Süd", true)), 40).size());
        assertTrue(MatchSlotRules.slots(List.of(), 40).isEmpty());
    }

    @Test
    void tml02SeveralTeamsTakeTheLongestDuration() {
        assertEquals(60, MatchSlotRules.duration(List.of(40, 60, 50)));
        assertEquals(50, MatchSlotRules.duration(List.of()));
    }
}
