package ch.stvbero.platform.attendance.event;

import ch.stvbero.platform.attendance.variant.EventVariant;
import ch.stvbero.platform.attendance.variant.Variants;

/**
 * A new event or series that leaves the response deadline or the attendance check open takes those of its variant
 * (VAR-09, E-164): the chosen variant of the team's own, otherwise the standard variant of the type of the team that
 * comes first by name.
 */
final class VariantDefaults {

    private VariantDefaults() {
    }

    /** For a new event, after its details are set. */
    static void fill(Event event, Integer responseDeadlineHours, Boolean attendanceCheck) {
        if (responseDeadlineHours != null && attendanceCheck != null) {
            return;
        }
        EventVariant variant = Variants.of(event);
        if (responseDeadlineHours == null) {
            event.responseDeadlineHours = variant.responseDeadlineHours;
        }
        if (attendanceCheck == null) {
            event.attendanceCheck = variant.attendanceCheck;
        }
    }

    /** For a new series, after its details are set: the variant its events would have. */
    static void fill(Series s, Integer responseDeadlineHours, Boolean attendanceCheck) {
        if (responseDeadlineHours != null && attendanceCheck != null) {
            return;
        }
        // Never stored: only says which variant an event of the series gets
        Event probe = Event.create();
        probe.type = s.type.eventType();
        probe.season = s.season;
        probe.teams.addAll(s.teams);
        EventVariant variant = Variants.of(probe);
        if (responseDeadlineHours == null) {
            s.responseDeadlineHours = variant.responseDeadlineHours;
        }
        if (attendanceCheck == null) {
            s.attendanceCheck = variant.attendanceCheck;
        }
    }
}
