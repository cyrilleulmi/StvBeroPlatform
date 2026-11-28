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
                        new MatchSlotRules.Slot(NINE, NINE.plusSeconds(50 * 60)),
                        new MatchSlotRules.Slot(ELEVEN, ELEVEN.plusSeconds(50 * 60))),
                MatchSlotRules.slots(List.of(ELEVEN, NINE), 50));
    }

    @Test
    void ter33AMatchWithoutStartIsLeftOut() {
        assertEquals(1, MatchSlotRules.slots(Arrays.asList(NINE, null), 40).size());
        assertTrue(MatchSlotRules.slots(List.of(), 40).isEmpty());
    }

    @Test
    void tml02SeveralTeamsTakeTheLongestDuration() {
        assertEquals(60, MatchSlotRules.duration(List.of(40, 60, 50)));
        assertEquals(50, MatchSlotRules.duration(List.of()));
    }
}
