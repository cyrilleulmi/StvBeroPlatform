package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.Facts.Ev;
import ch.stvbero.platform.achievement.Facts.Match;
import ch.stvbero.platform.achievement.Facts.Member;
import ch.stvbero.platform.attendance.event.ResponseStatus;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * What leading a team gives (ERR-30): the coaches of a team count the practices they led and the matches they won,
 * and a player who leads a practice in their place is rewarded for it. Only events that are over count.
 */
public final class CoachRules {

    private CoachRules() {
    }

    /**
     * A coach was there: the answer «dabei» that stands once the event is over. The attendance check lists the
     * players only (PRS-05), so it says nothing about a coach.
     */
    static boolean coached(Facts.Team team, Ev event, Member member) {
        Facts.Answer answer = team.answer(event, member.person());
        return member.coach() && team.counts(event, member) && answer != null
                && answer.status() == ResponseStatus.ATTENDING;
    }

    /**
     * «Chefin vom Dienst»: a player led a practice. She has the special permission for it (RR-09, RR-10), she was
     * there (ERR-05), and no coach of the team was. With a coach in the hall the permission is a help, not the lead.
     */
    static List<Earned> earned(Facts.Team team, Instant now) {
        List<Earned> earned = new ArrayList<>();
        for (Ev event : team.events()) {
            Set<UUID> granted = team.grants().getOrDefault(event.id(), Set.of());
            if (granted.isEmpty() || !event.practice() || event.end().isAfter(now)
                    || team.members().stream().anyMatch(m -> coached(team, event, m))) {
                continue;
            }
            for (Member member : team.members()) {
                if (member.player() && granted.contains(member.person()) && team.counts(event, member)
                        && team.present(event, member.person())) {
                    earned.add(new Earned(member.person(), Achievement.LEAD, Periods.event(event.id())));
                }
            }
        }
        return earned;
    }

    /** The counts behind the stars of a coach: the practices she led and the matches won with her at the match day. */
    static List<Counted> counted(Facts.Team team, Instant now) {
        List<Counted> counted = new ArrayList<>();
        for (Member member : team.members()) {
            if (!member.coach()) {
                continue;
            }
            long practices = team.events().stream()
                    .filter(e -> e.practice() && !e.end().isAfter(now) && coached(team, e, member)).count();
            long wins = 0;
            for (Match match : team.matches()) {
                Ev event = team.event(match.event());
                if (event != null && !event.end().isAfter(now) && match.won() && coached(team, event, member)) {
                    wins++;
                }
            }
            counted.add(new Counted(member.person(), Achievement.COACH_PRACTICES, (int) practices));
            counted.add(new Counted(member.person(), Achievement.COACH_WINS, (int) wins));
        }
        return counted;
    }
}
