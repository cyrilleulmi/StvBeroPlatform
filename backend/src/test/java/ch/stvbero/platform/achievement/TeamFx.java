package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.Facts.Answer;
import ch.stvbero.platform.achievement.Facts.Ev;
import ch.stvbero.platform.attendance.absence.AbsenceReason;
import ch.stvbero.platform.attendance.event.AttendanceStatus;
import ch.stvbero.platform.attendance.event.EventType;
import ch.stvbero.platform.attendance.event.ResponseStatus;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.team.TeamRole;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.UnaryOperator;

/** Builds the facts of a team for the tests of the rules: people and events by number, times in Europe/Zurich. */
final class TeamFx {

    static final Facts.Season SEASON = new Facts.Season(id(900), LocalDate.of(2026, 7, 1), LocalDate.of(2027, 6, 30));

    final List<Ev> events = new ArrayList<>();
    final List<Facts.Member> members = new ArrayList<>();
    final Map<UUID, Map<UUID, Answer>> answers = new HashMap<>();
    final List<Facts.Absence> absences = new ArrayList<>();
    final List<Facts.Match> matches = new ArrayList<>();
    final Map<UUID, Set<UUID>> grants = new HashMap<>();
    Facts.Season season = SEASON;
    private static int next = 1;

    static UUID id(int n) {
        return new UUID(0, n);
    }

    /** «2026-11-03T19:00» in Europe/Zurich. */
    static Instant at(String local) {
        return LocalDateTime.parse(local).atZone(BackendClock.ZONE).toInstant();
    }

    TeamFx players(int... numbers) {
        for (int n : numbers) {
            members.add(new Facts.Member(id(n), TeamRole.PLAYER, season.start(), false));
        }
        return this;
    }

    TeamFx coaches(int... numbers) {
        for (int n : numbers) {
            members.add(new Facts.Member(id(n), TeamRole.COACH, season.start(), false));
        }
        return this;
    }

    /** A special permission for the event (RR-09). */
    TeamFx grant(Ev event, int... people) {
        for (int person : people) {
            grants.computeIfAbsent(event.id(), k -> new java.util.HashSet<>()).add(id(person));
        }
        return this;
    }

    TeamFx member(int n, TeamRole role, String joinedOn, boolean goalie) {
        members.add(new Facts.Member(id(n), role, LocalDate.parse(joinedOn), goalie));
        return this;
    }

    /** An event of 90 minutes with the deadline 24 hours before the start. */
    Ev event(EventType type, String start) {
        return event(type, start, false, false, false);
    }

    Ev practice(String start) {
        return event(EventType.PRACTICE, start);
    }

    Ev event(EventType type, String start, boolean voluntary, boolean preTraining, boolean checked) {
        Instant from = at(start);
        Ev event = new Ev(id(1000 + next++), type, from, from.plus(Duration.ofMinutes(90)),
                from.minus(Duration.ofHours(24)), voluntary, preTraining, checked);
        events.add(event);
        return event;
    }

    /** An event created on its own at this moment («Blitzmerker», ERR-23). */
    Ev created(EventType type, String start, String createdAt) {
        Instant from = at(start);
        Ev event = new Ev(id(1000 + next++), type, from, from.plus(Duration.ofMinutes(90)),
                from.minus(Duration.ofHours(24)), false, false, false, at(createdAt));
        events.add(event);
        return event;
    }

    /** An answer given three days before the start. */
    TeamFx answer(Ev event, ResponseStatus status, int... people) {
        for (int person : people) {
            put(event, person, new Answer(status, event.start().minus(Duration.ofDays(3)), false, null, null, false,
                    null, null));
        }
        return this;
    }

    TeamFx attending(Ev event, int... people) {
        return answer(event, ResponseStatus.ATTENDING, people);
    }

    /** An answer given at this moment. */
    TeamFx answerAt(Ev event, int person, ResponseStatus status, Instant when) {
        return put(event, person, new Answer(status, when, false, null, null, false, null, null));
    }

    /** Changes the answer of the person; without one she starts from «offen». */
    TeamFx change(Ev event, int person, UnaryOperator<Answer> change) {
        Answer known = answers.getOrDefault(event.id(), Map.of()).get(id(person));
        return put(event, person, change.apply(known != null ? known
                : new Answer(ResponseStatus.PENDING, null, false, null, null, false, null, null)));
    }

    TeamFx reminded(Ev event, int person) {
        return change(event, person, a -> new Answer(a.status(), a.firstAnsweredAt(), a.late(), a.preTraining(),
                a.absence(), a.byOther(), event.deadline().minus(Duration.ofHours(12)), a.attendance()));
    }

    TeamFx late(Ev event, int person) {
        return change(event, person, a -> new Answer(ResponseStatus.DECLINED, a.firstAnsweredAt(), true,
                a.preTraining(), a.absence(), a.byOther(), a.remindedAt(), a.attendance()));
    }

    TeamFx away(Ev event, int person, AbsenceReason reason) {
        return put(event, person, new Answer(ResponseStatus.DECLINED, event.start().minus(Duration.ofDays(20)), false,
                null, reason, false, null, null));
    }

    TeamFx attendance(Ev event, int person, AttendanceStatus status) {
        return change(event, person, a -> new Answer(a.status(), a.firstAnsweredAt(), a.late(), a.preTraining(),
                a.absence(), a.byOther(), a.remindedAt(), status));
    }

    TeamFx preTraining(Ev event, int person, ResponseStatus status) {
        return change(event, person, a -> new Answer(a.status(), a.firstAnsweredAt(), a.late(), status, a.absence(),
                a.byOther(), a.remindedAt(), a.attendance()));
    }

    TeamFx byCoach(Ev event, int person) {
        return change(event, person, a -> new Answer(a.status(), a.firstAnsweredAt(), a.late(), a.preTraining(),
                a.absence(), true, a.remindedAt(), a.attendance()));
    }

    TeamFx absence(int person, AbsenceReason reason, String first, String last, String enteredOn) {
        absences.add(new Facts.Absence(id(2000 + next++), id(person), reason, LocalDate.parse(first),
                LocalDate.parse(last), LocalDate.parse(enteredOn)));
        return this;
    }

    Facts.Match match(Ev event, String opponent, Integer own, Integer other, Facts.Goal... goals) {
        return match(event, opponent, own, other, 0, goals);
    }

    Facts.Match match(Ev event, String opponent, Integer own, Integer other, int penaltyMinutes, Facts.Goal... goals) {
        Facts.Match match = new Facts.Match(id(3000 + next++), event.id(), opponent, event.start(), own, other,
                List.of(goals), penaltyMinutes);
        matches.add(match);
        return match;
    }

    /** A goal of the own team by this member, with the score after it. */
    static Facts.Goal own(int minute, Integer scorer, Integer assist, int ownAfter, int otherAfter) {
        return new Facts.Goal(minute, scorer == null ? null : id(scorer), assist == null ? null : id(assist), true,
                ownAfter, otherAfter);
    }

    static Facts.Goal other(int minute, int ownAfter, int otherAfter) {
        return new Facts.Goal(minute, null, null, false, ownAfter, otherAfter);
    }

    private TeamFx put(Ev event, int person, Answer answer) {
        answers.computeIfAbsent(event.id(), k -> new HashMap<>()).put(id(person), answer);
        return this;
    }

    Facts.Team team() {
        return new Facts.Team(id(500), season, List.copyOf(events), List.copyOf(members), answers, List.copyOf(absences),
                List.copyOf(matches), grants);
    }

    /** Who earned this achievement, as numbers of people, with the period: «3 2026-W45». */
    static List<String> who(List<Earned> earned, Achievement achievement) {
        return earned.stream().filter(e -> e.achievement() == achievement)
                .map(e -> e.person().getLeastSignificantBits() + " " + e.period()).sorted().toList();
    }

    /** The numbers of the people who earned this achievement, each once. */
    static List<Long> people(List<Earned> earned, Achievement achievement) {
        return earned.stream().filter(e -> e.achievement() == achievement)
                .map(e -> e.person().getLeastSignificantBits()).distinct().sorted().toList();
    }
}
