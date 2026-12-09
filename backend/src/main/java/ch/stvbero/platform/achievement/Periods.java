package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.clock.BackendClock;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.IsoFields;
import java.time.temporal.TemporalAdjusters;
import java.util.UUID;

/** The periods an achievement is earned for, as keys of an award: at most one per key (ERR-20). Europe/Zurich. */
final class Periods {

    static final String ONCE = "once";

    private Periods() {
    }

    static LocalDate day(Instant instant) {
        return instant.atZone(BackendClock.ZONE).toLocalDate();
    }

    /** The Monday of the week of this day; a week runs from Monday to Sunday. */
    static LocalDate monday(LocalDate day) {
        return day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    /** «2026-W47». */
    static String week(LocalDate day) {
        return String.format("%d-W%02d", day.get(IsoFields.WEEK_BASED_YEAR), day.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR));
    }

    /** «2026-11». */
    static String month(LocalDate day) {
        return YearMonth.from(day).toString();
    }

    static String year(LocalDate day) {
        return String.valueOf(day.getYear());
    }

    static String event(UUID id) {
        return "event:" + id;
    }

    static String match(UUID id) {
        return "match:" + id;
    }

    static String season(UUID id) {
        return "season:" + id;
    }
}
