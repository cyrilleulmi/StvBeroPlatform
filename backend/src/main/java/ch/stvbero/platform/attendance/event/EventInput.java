package ch.stvbero.platform.attendance.event;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Create or change a single event (TER-04, TER-10, TER-11). Without {@code attendanceCheck} a new event has the
 * check off and a changed event keeps its value (PRS-01). Without {@code variantId} the standard variant of the
 * type applies (VAR-03).
 */
@Schema(name = "EventInput")
public record EventInput(
        @NotNull EventType type,
        @NotBlank @Size(max = 80) String title,
        @NotNull OffsetDateTime start,
        @NotNull OffsetDateTime end,
        @NotEmpty List<@NotNull UUID> teamIds,
        @Valid LocationDto location,
        @Size(max = 500) String notes,
        @Min(value = 0, message = EventRules.MIN_RESPONSE_DEADLINE_TEXT)
        @Max(value = EventRules.MAX_RESPONSE_DEADLINE, message = EventRules.MAX_RESPONSE_DEADLINE_TEXT) Integer responseDeadlineHours,
        @Valid MeetingPointDto meetingPoint,
        Boolean attendanceCheck,
        @Schema(nullable = true, description = "Event variant of one of the teams (VAR-03); without it the standard variant of the type")
        UUID variantId,
        @Schema(nullable = true, description = "Teams of the event that are invited without obligation (TER-15); at least one team stays expected")
        List<@NotNull UUID> optionalTeamIds,
        @Schema(nullable = true, description = "Pre-training before the practice (TER-29); only for practices, missing or null removes it")
        PreTrainingDto preTraining,
        @Schema(nullable = true, description = "Only for OTHER: from how many days before its start the event shows on "
                + "the start page (TER-38), 1 to 365; missing or null: always. Ignored for other types")
        @Min(value = 1, message = EventRules.START_PAGE_DAYS_TEXT)
        @Max(value = EventRules.MAX_START_PAGE_DAYS, message = EventRules.START_PAGE_DAYS_TEXT) Integer startPageDays,
        @Schema(nullable = true, description = "Version of the event as it was loaded (`version`, TER-35); 409 if it changed since. Without it the change is not checked")
        String version) {
}
