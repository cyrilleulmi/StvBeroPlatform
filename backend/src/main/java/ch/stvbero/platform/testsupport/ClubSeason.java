package ch.stvbero.platform.testsupport;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;

/**
 * The season of the club data set, from the day it is loaded (E-275): from June to May, so that the environment does
 * not end with the season 2026/27. From June on swiss unihockey lists the next one.
 */
record ClubSeason(int year) {

    static ClubSeason of(LocalDate today) {
        return new ClubSeason(today.getMonthValue() >= 6 ? today.getYear() : today.getYear() - 1);
    }

    /** The season before, in the archive. */
    ClubSeason archive() {
        return new ClubSeason(year - 1);
    }

    String name() {
        return year + "/" + String.format("%02d", (year + 1) % 100);
    }

    LocalDate start() {
        return LocalDate.of(year, 6, 1);
    }

    LocalDate end() {
        return LocalDate.of(year + 1, 5, 31);
    }

    /** Practices start on a Monday in the middle of August (17.08.2026). */
    LocalDate practiceFrom() {
        return LocalDate.of(year, 8, 15).with(TemporalAdjusters.nextOrSame(DayOfWeek.MONDAY));
    }

    LocalDate practiceUntil() {
        return LocalDate.of(year + 1, 4, 30);
    }

    /** Two weeks without practices over Christmas and New Year (21.12.2026 to 03.01.2027). */
    LocalDate breakStart() {
        return LocalDate.of(year, 12, 19).with(TemporalAdjusters.nextOrSame(DayOfWeek.MONDAY));
    }

    LocalDate breakEnd() {
        return breakStart().plusDays(13);
    }
}
