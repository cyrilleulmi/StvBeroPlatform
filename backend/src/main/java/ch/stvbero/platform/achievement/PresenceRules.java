package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.Facts.Answer;
import ch.stvbero.platform.achievement.Facts.Ev;
import ch.stvbero.platform.achievement.Facts.Member;
import ch.stvbero.platform.attendance.absence.AbsenceReason;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.attendance.event.ResponseStatus;

import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * What a member earns by being there (ERR-26). «Being there» is {@link Facts#present}: the attendance check
 * where it was recorded, otherwise the answer «dabei». Only events that are over count.
 */
public final class PresenceRules {

    /** Fewer practices in a month or a season say nothing. */
    static final int MIN_MONTH = 4;
    static final int MIN_SEASON = 10;
    static final int MIN_MATCH_DAYS = 3;
    /** A pause: at least this many practices missed in a row, over at least this many days. */
    static final int PAUSE_PRACTICES = 4;
    static final int PAUSE_DAYS = 28;
    static final int FULL_HOUSE_PLAYERS = 5;
    static final int HARD_CORE_PEOPLE = 5;
    static final int HARD_CORE_MIN = 2;
    static final int HARD_CORE_TEAM = 8;

    private PresenceRules() {
    }

    static List<Earned> earned(Facts.Team team, Instant now) {
        List<Earned> earned = new ArrayList<>();
        LocalDate today = Periods.day(now);
        List<Ev> over = team.events().stream().filter(e -> !e.end().isAfter(now)).toList();
        for (Member member : team.members()) {
            List<Ev> mine = over.stream().filter(e -> team.counts(e, member)).toList();
            earned.addAll(months(team, member, mine, today));
            earned.addAll(returns(team, member, mine));
            for (Ev event : mine) {
                if (!team.present(event, member.person())) {
                    continue;
                }
                if (event.practice() && event.voluntary()) {
                    earned.add(new Earned(member.person(), Achievement.VOLUNTARY, Periods.event(event.id())));
                }
                if (event.type() == EventType.OTHER) {
                    earned.add(new Earned(member.person(), Achievement.SOCIAL, Periods.event(event.id())));
                }
            }
            if (team.season().over(today)) {
                earned.addAll(season(team, member, mine));
            }
        }
        for (Ev event : over) {
            if (event.practice()) {
                earned.addAll(practice(team, event));
            }
        }
        return earned;
    }

    /** The counts behind the stars: practices and pre-trainings a member was at in this season. */
    static List<Counted> counted(Facts.Team team, Instant now) {
        List<Counted> counted = new ArrayList<>();
        for (Member member : team.members()) {
            int practices = 0;
            int preTrainings = 0;
            for (Ev event : team.events()) {
                if (event.end().isAfter(now) || !event.practice() || !team.counts(event, member)
                        || !team.present(event, member.person())) {
                    continue;
                }
                practices++;
                Answer answer = team.answer(event, member.person());
                if (event.preTraining() && answer.preTraining() == ResponseStatus.ATTENDING) {
                    preTrainings++;
                }
            }
            counted.add(new Counted(member.person(), Achievement.PRACTICES, practices));
            counted.add(new Counted(member.person(), Achievement.PRE_TRAINING, preTrainings));
        }
        return counted;
    }

    /** The practices the member is expected at. */
    private static List<Ev> practices(List<Ev> events) {
        return events.stream().filter(e -> e.practice() && !e.voluntary()).toList();
    }

    /** «Stammgast» for a complete month at every practice, «Hallenallergie» for less than a quarter of them. */
    private static List<Earned> months(Facts.Team team, Member member, List<Ev> mine, LocalDate today) {
        Map<YearMonth, List<Ev>> months = new LinkedHashMap<>();
        for (Ev event : practices(mine)) {
            YearMonth month = YearMonth.from(event.day());
            if (month.isBefore(YearMonth.from(today))) {
                months.computeIfAbsent(month, k -> new ArrayList<>()).add(event);
            }
        }
        List<Earned> earned = new ArrayList<>();
        months.forEach((month, events) -> {
            long present = events.stream().filter(e -> team.present(e, member.person())).count();
            if (events.size() >= MIN_MONTH && present == events.size()) {
                earned.add(new Earned(member.person(), Achievement.MONTH_ALL, month.toString()));
            }
            // Away with notice does not count against her
            long expected = events.stream().filter(e -> !excused(team.answer(e, member.person()))).count();
            if (expected >= MIN_MONTH && present * 4 < expected) {
                earned.add(new Earned(member.person(), Achievement.HALL_ALLERGY, month.toString()));
            }
        });
        return earned;
    }

    private static boolean excused(Answer answer) {
        return answer != null && answer.excused();
    }

    /** At the end of a season: the highest of the three practice banners, and every match day. */
    private static List<Earned> season(Facts.Team team, Member member, List<Ev> mine) {
        List<Earned> earned = new ArrayList<>();
        String period = Periods.season(team.season().id());
        List<Ev> practices = practices(mine);
        if (practices.size() >= MIN_SEASON) {
            long present = practices.stream().filter(e -> team.present(e, member.person())).count();
            long rate = present * 100 / practices.size();
            Achievement banner = rate >= 95 ? Achievement.SEASON_95 : rate >= 90 ? Achievement.SEASON_90
                    : rate >= 80 ? Achievement.SEASON_80 : null;
            if (banner != null) {
                earned.add(new Earned(member.person(), banner, period));
            }
        }
        List<Ev> matchDays = mine.stream().filter(e -> e.type() == EventType.MATCH_DAY && !e.voluntary()).toList();
        if (matchDays.size() >= MIN_MATCH_DAYS && matchDays.stream().allMatch(e -> team.present(e, member.person()))) {
            earned.add(new Earned(member.person(), Achievement.MATCH_DAYS, period));
        }
        return earned;
    }

    /**
     * Back at a practice after a pause (ERR-27): after an injury «Phönix», after holidays the holiday banner, and
     * without a word the «Löli». An absence for another reason gives nothing.
     */
    private static List<Earned> returns(Facts.Team team, Member member, List<Ev> mine) {
        List<Earned> earned = new ArrayList<>();
        LocalDate since = null;
        int missed = 0;
        for (Ev event : practices(mine)) {
            if (since == null) {
                since = event.day();
            }
            if (!team.present(event, member.person())) {
                missed++;
                continue;
            }
            if (missed >= PAUSE_PRACTICES && ChronoUnit.DAYS.between(since, event.day()) >= PAUSE_DAYS) {
                Achievement banner = back(team, member, since, event.day());
                if (banner != null) {
                    earned.add(new Earned(member.person(), banner, Periods.event(event.id())));
                }
            }
            since = event.day();
            missed = 0;
        }
        return earned;
    }

    private static Achievement back(Facts.Team team, Member member, LocalDate from, LocalDate to) {
        Set<AbsenceReason> reasons = team.absences().stream()
                .filter(a -> a.person().equals(member.person()) && !a.first().isAfter(to) && !a.last().isBefore(from))
                .map(Facts.Absence::reason).collect(Collectors.toSet());
        if (reasons.contains(AbsenceReason.INJURY)) {
            return Achievement.COMEBACK;
        }
        if (reasons.contains(AbsenceReason.VACATION)) {
            return Achievement.HOLIDAY_RETURN;
        }
        return reasons.isEmpty() ? Achievement.GHOST_RETURN : null;
    }

    /**
     * «Volles Haus» when every player who is not away with notice was there. «Harter Kern» for two to five people
     * at a practice everybody of the team has answered: without an answer nobody knows who was really there.
     */
    private static List<Earned> practice(Facts.Team team, Ev event) {
        List<Earned> earned = new ArrayList<>();
        List<Member> members = team.members().stream().filter(m -> team.counts(event, m)).toList();
        List<Member> present = members.stream().filter(m -> team.present(event, m.person())).toList();
        List<Member> required = members.stream()
                .filter(m -> m.player() && !excused(team.answer(event, m.person()))).toList();
        if (!event.voluntary() && required.size() >= FULL_HOUSE_PLAYERS && present.containsAll(required)) {
            present.forEach(m -> earned.add(new Earned(m.person(), Achievement.FULL_HOUSE, Periods.week(event.day()))));
        }
        boolean allAnswered = members.stream().map(m -> team.answer(event, m.person()))
                .allMatch(a -> a != null && a.answered());
        if (allAnswered && present.size() >= HARD_CORE_MIN && present.size() <= HARD_CORE_PEOPLE
                && members.size() >= HARD_CORE_TEAM) {
            present.forEach(m -> earned.add(new Earned(m.person(), Achievement.HARD_CORE, Periods.event(event.id()))));
        }
        return earned;
    }
}
