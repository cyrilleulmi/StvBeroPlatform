package ch.stvbero.platform.attendance.event;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.time.OffsetDateTime;

/** When one match of a match day is played and against whom, for the time bar of the card (TER-33, TER-34). */
@Schema(name = "MatchSlot")
public record MatchSlotDto(OffsetDateTime start, OffsetDateTime end, String opponent, boolean home) {
}
