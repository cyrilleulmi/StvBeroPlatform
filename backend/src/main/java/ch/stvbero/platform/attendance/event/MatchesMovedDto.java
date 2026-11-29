package ch.stvbero.platform.attendance.event;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.time.OffsetDateTime;
import java.util.UUID;

/** The match day that the matches of an emptied imported match day moved to (E-142). */
@Schema(name = "MatchesMovedTo")
public record MatchesMovedDto(UUID eventId, String title, OffsetDateTime start) {
}
