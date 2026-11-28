package ch.stvbero.platform.attendance.event;

import java.time.DayOfWeek;

/** Weekday of a series (TER-05). */
public enum Weekday {
    MONDAY(DayOfWeek.MONDAY, "Montag"), TUESDAY(DayOfWeek.TUESDAY, "Dienstag"),
    WEDNESDAY(DayOfWeek.WEDNESDAY, "Mittwoch"), THURSDAY(DayOfWeek.THURSDAY, "Donnerstag"),
    FRIDAY(DayOfWeek.FRIDAY, "Freitag"), SATURDAY(DayOfWeek.SATURDAY, "Samstag"), SUNDAY(DayOfWeek.SUNDAY, "Sonntag");

    public final DayOfWeek day;

    /** Name in the user interface, e.g. in the reason of a cancellation (E-166). */
    public final String german;

    Weekday(DayOfWeek day, String german) {
        this.day = day;
        this.german = german;
    }
}
