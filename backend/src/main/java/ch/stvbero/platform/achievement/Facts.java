package ch.stvbero.platform.achievement;

import ch.stvbero.platform.attendance.absence.AbsenceReason;
import ch.stvbero.platform.attendance.event.AttendanceStatus;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.attendance.event.ResponseStatus;
import ch.stvbero.platform.core.team.TeamRole;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * What the rules decide on: the events of a team in a season with the answers of its members, its matches and
 * the absences of its members. Loaded by {@link FactsLoader}; cancelled events and everything before the day
 * achievements were switched on are not in it (ERR-06).
 */
public final class Facts {

    private Facts() {
    }

    /** The first answer came before the deadline; an absence or an entry by a coach is an answer too (ERR-10). */
    static boolean onTime(Ev event, Answer answer) {
        return answer != null && answer.answered() && !answer.firstAnsweredAt().isAfter(event.deadline());
    }

    /**
     * Was there (ERR-05): «anwesend» where the attendance check was recorded, otherwise the answer «dabei» that
     * stands once the event is over.
     */
    static boolean present(Ev event, Answer answer) {
        if (answer == null) {
            return false;
        }
        return event.checked() ? answer.attendance() == AttendanceStatus.PRESENT
                : answer.status() == ResponseStatus.ATTENDING;
    }

    /**
     * @param deadline    the response deadline (TER-09)
     * @param voluntary   the team is invited without obligation (TER-15)
     * @param preTraining the practice has a pre-training (TER-29)
     * @param checked     the attendance check was recorded (PRS)
     * @param createdAt   when it was created on its own, or {@code null} (series, swiss unihockey, before V47)
     */
    public record Ev(UUID id, EventType type, Instant start, Instant end, Instant deadline, boolean voluntary,
                     boolean preTraining, boolean checked, Instant createdAt) {

        public Ev(UUID id, EventType type, Instant start, Instant end, Instant deadline, boolean voluntary,
                  boolean preTraining, boolean checked) {
            this(id, type, start, end, deadline, voluntary, preTraining, checked, null);
        }

        LocalDate day() {
            return Periods.day(start);
        }

        boolean practice() {
            return type == EventType.PRACTICE;
        }
    }

    /**
     * @param firstAnsweredAt when the first answer came, by whomever; {@code null} only without an answer
     * @param late            a late cancellation (ANM-10)
     * @param absence         the answer comes from an absence entered in advance (ABS-03)
     * @param byOther         a coach entered it on behalf (ANM-11)
     * @param remindedAt      when the reminder went out (BEN-01), or {@code null}
     * @param attendance      what the attendance check says, or {@code null}
     */
    public record Answer(ResponseStatus status, Instant firstAnsweredAt, boolean late, ResponseStatus preTraining,
                         AbsenceReason absence, boolean byOther, Instant remindedAt, AttendanceStatus attendance) {

        boolean answered() {
            return status != ResponseStatus.PENDING && firstAnsweredAt != null;
        }

        /** Away with notice: an absence entered in advance, or excused in the attendance check. */
        boolean excused() {
            return absence != null || attendance == AttendanceStatus.EXCUSED;
        }
    }

    public record Member(UUID person, TeamRole role, LocalDate joinedOn, boolean goalie) {

        boolean player() {
            return role == TeamRole.PLAYER;
        }

        boolean coach() {
            return role == TeamRole.COACH;
        }
    }

    /** @param enteredOn the day the absence was entered */
    public record Absence(UUID id, UUID person, AbsenceReason reason, LocalDate first, LocalDate last,
                          LocalDate enteredOn) {
    }

    /**
     * A goal as the match report tells it (SUH-17), seen from the own team.
     *
     * @param scorer the member who scored, or {@code null}: the other team, a name that fits nobody or several, or
     *               a member who joined the team after the day of the match (ERR-06)
     * @param own    the own team scored
     */
    public record Goal(int minute, UUID scorer, UUID assist, boolean own, int ownAfter, int otherAfter) {
    }

    /**
     * @param own            goals of the own team, or {@code null} without a result
     * @param goals          empty if the report has none (lower leagues, juniors)
     * @param penaltyMinutes penalty minutes of the own team according to the report
     */
    public record Match(UUID id, UUID event, String opponent, Instant start, Integer own, Integer other,
                        List<Goal> goals, int penaltyMinutes) {

        boolean played() {
            return own != null && other != null;
        }

        boolean won() {
            return played() && own > other;
        }

        /** Nobody won: it counts for «Not great, not terrible» and never as a win (ERR-28, ERR-35). */
        boolean drawn() {
            return played() && own.intValue() == other.intValue();
        }
    }

    /**
     * A match of the season that the team won, whenever it was: also before achievements were first used (ERR-35).
     *
     * @param day   the day of its match day
     * @param end   when its match day was over
     * @param there who was at the match day (ERR-05)
     */
    public record Win(UUID match, String opponent, LocalDate day, Instant end, Set<UUID> there) {
    }

    public record Season(UUID id, LocalDate start, LocalDate end) {

        boolean over(LocalDate today) {
            return end.isBefore(today);
        }
    }

    /**
     * @param events  by start
     * @param answers by event and person; a person without an entry has not answered
     * @param matches by start
     * @param grants  by event: who has a special permission for it, directly or through its series (RR-09, RR-10)
     */
    public record Team(UUID id, Season season, List<Ev> events, List<Member> members,
                       Map<UUID, Map<UUID, Answer>> answers, List<Absence> absences, List<Match> matches,
                       Map<UUID, Set<UUID>> grants) {

        Answer answer(Ev event, UUID person) {
            return answers.getOrDefault(event.id(), Map.of()).get(person);
        }

        /** The member was in the team on the day of the event (STA-07): only then it counts for her (ERR-06). */
        boolean counts(Ev event, Member member) {
            return !event.day().isBefore(member.joinedOn());
        }

        /** The person is a member and was in the team on the day of the event; nothing counts without the event. */
        boolean counts(UUID eventId, UUID person) {
            Ev event = event(eventId);
            Member member = member(person);
            return event != null && member != null && counts(event, member);
        }

        boolean onTime(Ev event, UUID person) {
            return Facts.onTime(event, answer(event, person));
        }

        boolean present(Ev event, UUID person) {
            return Facts.present(event, answer(event, person));
        }

        Ev event(UUID id) {
            return events.stream().filter(e -> e.id().equals(id)).findFirst().orElse(null);
        }

        Member member(UUID person) {
            return members.stream().filter(m -> m.person().equals(person)).findFirst().orElse(null);
        }
    }
}
