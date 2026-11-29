package ch.stvbero.platform.swissunihockey;

import java.time.Instant;
import java.util.Objects;

/**
 * An earlier match between two teams, from the «Direktbegegnungen» of swiss unihockey (SUH-17). Goes back over the
 * seasons; without the hall.
 *
 * @param result home:away, e.g. «5:1», or {@code null}
 */
public record SuEncounter(int suMatchId, Instant startTime, String homeTeam, String awayTeam, String result) {

    public SuEncounter {
        Objects.requireNonNull(startTime, "startTime");
        Objects.requireNonNull(homeTeam, "homeTeam");
        Objects.requireNonNull(awayTeam, "awayTeam");
    }
}
