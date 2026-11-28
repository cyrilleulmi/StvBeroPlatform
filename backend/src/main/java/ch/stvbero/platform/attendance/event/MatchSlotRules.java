package ch.stvbero.platform.attendance.event;

import ch.stvbero.platform.core.team.MatchDaySettings;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.List;

/**
 * When the matches of a match day are played (TER-33): each from its start for the match duration of the team
 * (TML-02). With several teams the longest duration counts, as in the timeline. Without database.
 */
final class MatchSlotRules {

    /** One match, from start to end, against whom. */
    record Slot(Instant start, Instant end, String opponent, boolean home) {
    }

    /** A match as stored: when it starts and against whom. */
    record Stored(Instant start, String opponent, boolean home) {
    }

    private MatchSlotRules() {
    }

    /** The match duration of a match day: the longest of its teams, 50 minutes without a team. */
    static int duration(Collection<Integer> teamMinutes) {
        return teamMinutes.stream().mapToInt(Integer::intValue).max()
                .orElse(MatchDaySettings.DEFAULTS.matchDurationMinutes());
    }

    /** The matches by start; a match without a start time is left out. */
    static List<Slot> slots(Collection<Stored> matches, int minutes) {
        Duration length = Duration.ofMinutes(minutes);
        return matches.stream().filter(m -> m.start() != null).sorted(java.util.Comparator.comparing(Stored::start))
                .map(m -> new Slot(m.start(), m.start().plus(length), m.opponent(), m.home())).toList();
    }
}
