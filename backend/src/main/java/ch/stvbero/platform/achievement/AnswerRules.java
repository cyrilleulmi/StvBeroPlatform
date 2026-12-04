package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.Facts.Answer;
import ch.stvbero.platform.achievement.Facts.Ev;
import ch.stvbero.platform.achievement.Facts.Member;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;

/**
 * What a team earns with its answers (ERR-24): who was first, a week in which everybody answered on time, and
 * the «Löli» for answering late. Events a team is invited to without obligation never count here (TER-15).
 */
public final class AnswerRules {

    /** Fewer answers than this say nothing about who was last. */
    static final int MIN_ANSWERS = 3;
    static final int LAST_STREAK = 5;
    static final int REMINDER_STREAK = 5;
    static final int MISSED_STREAK = 10;
    static final int LATE_CANCELLATIONS = 3;
    /** A team of fewer people is no «whole team». */
    static final int MIN_TEAM = 3;

    private AnswerRules() {
    }

    static List<Earned> earned(Facts.Team team, Instant now) {
        List<Earned> earned = new ArrayList<>();
        earned.addAll(first(team));
        earned.addAll(allAnswered(team, now));
        String season = Periods.season(team.season().id());
        for (Member member : team.members()) {
            List<Ev> due = due(team, member, now);
            for (Ev event : streaks(due, e -> last(team, e, member), LAST_STREAK)) {
                earned.add(new Earned(member.person(), Achievement.LAST_ONE, Periods.month(Periods.day(event.deadline()))));
            }
            if (!streaks(due, e -> reminded(team.answer(e, member.person())), REMINDER_STREAK).isEmpty()) {
                earned.add(new Earned(member.person(), Achievement.REMINDER_SUB, season));
            }
            if (!streaks(due, e -> !team.onTime(e, member.person()), MISSED_STREAK).isEmpty()) {
                earned.add(new Earned(member.person(), Achievement.GERMAN_RAIL, season));
            }
            long late = team.events().stream().filter(e -> !e.voluntary() && team.counts(e, member))
                    .map(e -> team.answer(e, member.person())).filter(a -> a != null && a.late()).count();
            if (late >= LATE_CANCELLATIONS) {
                earned.add(new Earned(member.person(), Achievement.NO_SHOW, season));
            }
        }
        return earned;
    }

    /** The events the member is expected at whose deadline has passed, by deadline. */
    static List<Ev> due(Facts.Team team, Member member, Instant now) {
        return team.events().stream()
                .filter(e -> !e.voluntary() && !e.deadline().isAfter(now) && team.counts(e, member))
                .sorted(Comparator.comparing(Ev::deadline).thenComparing(Ev::id)).toList();
    }

    /** The events at which a run of {@code length} hits in a row was complete; the count begins again after each. */
    static List<Ev> streaks(List<Ev> events, Predicate<Ev> hit, int length) {
        List<Ev> complete = new ArrayList<>();
        int run = 0;
        for (Ev event : events) {
            run = hit.test(event) ? run + 1 : 0;
            if (run == length) {
                complete.add(event);
                run = 0;
            }
        }
        return complete;
    }

    private static boolean reminded(Answer answer) {
        return answer != null && answer.remindedAt() != null;
    }

    /** «Erste! / Erster!»: whoever of the team answered an event first herself, once per week of the answer. */
    static List<Earned> first(Facts.Team team) {
        List<Earned> earned = new ArrayList<>();
        if (team.members().size() < 2) {
            return earned;
        }
        for (Ev event : team.events()) {
            if (event.voluntary()) {
                continue;
            }
            Instant earliest = null;
            List<Member> firsts = new ArrayList<>();
            for (Member member : team.members()) {
                Answer answer = team.answer(event, member.person());
                if (answer == null || !answer.answered() || answer.byOther() || answer.absence() != null
                        || !team.counts(event, member)) {
                    continue;
                }
                if (earliest == null || answer.firstAnsweredAt().isBefore(earliest)) {
                    earliest = answer.firstAnsweredAt();
                    firsts.clear();
                }
                if (answer.firstAnsweredAt().equals(earliest)) {
                    firsts.add(member);
                }
            }
            for (Member member : firsts) {
                earned.add(new Earned(member.person(), Achievement.FIRST, Periods.week(Periods.day(earliest))));
            }
        }
        return earned;
    }

    /**
     * The member answered after everybody else of the team, or is the only one still without an answer. Says
     * nothing while fewer than {@link #MIN_ANSWERS} have answered.
     */
    static boolean last(Facts.Team team, Ev event, Member member) {
        int answered = 0;
        int others = 0;
        Instant latestOther = null;
        for (Member other : team.members()) {
            if (!team.counts(event, other)) {
                continue;
            }
            Answer answer = team.answer(event, other.person());
            boolean has = answer != null && answer.answered();
            if (has) {
                answered++;
            }
            if (!other.person().equals(member.person())) {
                others++;
                if (!has) {
                    return false;
                }
                if (latestOther == null || answer.firstAnsweredAt().isAfter(latestOther)) {
                    latestOther = answer.firstAnsweredAt();
                }
            }
        }
        if (answered < MIN_ANSWERS || others == 0) {
            return false;
        }
        Answer own = team.answer(event, member.person());
        return own == null || !own.answered() || own.firstAnsweredAt().isAfter(latestOther);
    }

    /** A complete week in which every member met every deadline of the team: all of them earn it. */
    static List<Earned> allAnswered(Facts.Team team, Instant now) {
        List<Earned> earned = new ArrayList<>();
        if (team.members().size() < MIN_TEAM) {
            return earned;
        }
        LocalDate thisWeek = Periods.monday(Periods.day(now));
        Map<LocalDate, List<Ev>> weeks = new LinkedHashMap<>();
        for (Ev event : team.events()) {
            LocalDate monday = Periods.monday(Periods.day(event.deadline()));
            if (!event.voluntary() && monday.isBefore(thisWeek)) {
                weeks.computeIfAbsent(monday, k -> new ArrayList<>()).add(event);
            }
        }
        weeks.forEach((monday, events) -> {
            List<Member> involved = team.members().stream()
                    .filter(m -> events.stream().anyMatch(e -> team.counts(e, m))).toList();
            boolean all = involved.size() >= MIN_TEAM && involved.stream().allMatch(m -> events.stream()
                    .filter(e -> team.counts(e, m)).allMatch(e -> team.onTime(e, m.person())));
            if (all) {
                involved.forEach(m -> earned.add(new Earned(m.person(), Achievement.ALL_ANSWERED, Periods.week(monday))));
            }
        });
        return earned;
    }
}
