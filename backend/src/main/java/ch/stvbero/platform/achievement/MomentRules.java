package ch.stvbero.platform.achievement;

import ch.stvbero.platform.attendance.event.ResponseStatus;
import ch.stvbero.platform.core.clock.BackendClock;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * The secrets of the moment a person answers herself (ERR-31): the time of day, the last minute before the
 * deadline, New Year's Day, and changing her mind. Each at most once per week; New Year once per year.
 */
public final class MomentRules {

    /** Changes of the answer at one event for «Jein». */
    static final int CHANGES = 5;
    static final Duration LAST_MINUTE = Duration.ofMinutes(1);

    private MomentRules() {
    }

    /**
     * @param changes  how often the person has changed her answer at this event, this answer included
     * @param thisWeek the answers she gave in the week of this answer, this one included
     */
    static List<Earned> earned(UUID person, Instant at, Instant deadline, int changes,
                               Collection<ResponseStatus> thisWeek) {
        List<Achievement> achievements = new ArrayList<>(time(at.atZone(BackendClock.ZONE).toLocalTime()));
        if (!at.isAfter(deadline) && Duration.between(at, deadline).compareTo(LAST_MINUTE) <= 0) {
            achievements.add(Achievement.BUZZER);
        }
        if (changes >= CHANGES) {
            achievements.add(Achievement.YES_NO);
        }
        if (thisWeek.containsAll(List.of(ResponseStatus.ATTENDING, ResponseStatus.DECLINED, ResponseStatus.MAYBE))) {
            achievements.add(Achievement.RAINBOW);
        }
        LocalDate day = Periods.day(at);
        List<Earned> earned = new ArrayList<>();
        achievements.forEach(a -> earned.add(new Earned(person, a, Periods.week(day))));
        if (day.getDayOfYear() == 1) {
            earned.add(new Earned(person, Achievement.NEW_YEAR, Periods.year(day)));
        }
        return earned;
    }

    /** What the time of day gives: 01:00 to 03:00, 03:00 to 04:00, 04:00 to 05:30 (each without its end), 11:11, 22:22. */
    static List<Achievement> time(LocalTime time) {
        List<Achievement> achievements = new ArrayList<>();
        if (!time.isBefore(LocalTime.of(1, 0)) && time.isBefore(LocalTime.of(3, 0))) {
            achievements.add(Achievement.NIGHT_OWL);
        } else if (!time.isBefore(LocalTime.of(3, 0)) && time.isBefore(LocalTime.of(4, 0))) {
            achievements.add(Achievement.THREE_AM);
        } else if (!time.isBefore(LocalTime.of(4, 0)) && time.isBefore(LocalTime.of(5, 30))) {
            achievements.add(Achievement.ROOSTER);
        }
        if (time.getHour() == time.getMinute() && (time.getHour() == 11 || time.getHour() == 22)) {
            achievements.add(Achievement.REPDIGIT);
        }
        return achievements;
    }
}
