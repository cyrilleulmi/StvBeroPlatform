package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.Facts.Ev;
import ch.stvbero.platform.achievement.Facts.Goal;
import ch.stvbero.platform.achievement.Facts.Match;
import ch.stvbero.platform.achievement.Facts.Member;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * What happens on the field (ERR-28, ERR-29): what the result of a match gives everybody who was at the match
 * day, and what the goals of the match report give the scorers. Many reports of lower leagues and of juniors have
 * no goals: there only the result counts.
 */
public final class FieldRules {

    static final int MANY_GOALS = 10;
    static final int PENALTY_MINUTES = 10;
    static final int HATTRICK = 3;

    private FieldRules() {
    }

    static List<Earned> earned(Facts.Team team, Instant now) {
        List<Earned> earned = new ArrayList<>();
        Set<UUID> firstGoal = new java.util.HashSet<>();
        Map<UUID, List<Match>> days = new LinkedHashMap<>();
        for (Match match : team.matches()) {
            Ev event = team.event(match.event());
            if (event == null || event.end().isAfter(now) || !match.played()) {
                continue;
            }
            days.computeIfAbsent(event.id(), k -> new ArrayList<>()).add(match);
            List<Member> there = team.members().stream()
                    .filter(m -> team.counts(event, m) && team.present(event, m.person())).toList();
            String period = Periods.match(match.id());
            for (Achievement achievement : result(match)) {
                there.forEach(m -> earned.add(new Earned(m.person(), achievement, period)));
            }
            if (match.other() == 0) {
                there.stream().filter(Member::goalie)
                        .forEach(m -> earned.add(new Earned(m.person(), Achievement.BLIND_SAVE, period)));
            }
            scorers(match).forEach((person, achievements) -> achievements
                    .forEach(a -> earned.add(new Earned(person, a, period))));
            for (Goal goal : match.goals()) {
                if (goal.own() && goal.scorer() != null && firstGoal.add(goal.scorer())) {
                    earned.add(new Earned(goal.scorer(), Achievement.FIRST_GOAL, Periods.season(team.season().id())));
                }
            }
        }
        // «Perfekter Sonntag»: a match day with at least two matches, all of them won
        days.forEach((eventId, matches) -> {
            Ev event = team.event(eventId);
            long planned = team.matches().stream().filter(m -> m.event().equals(eventId)).count();
            if (matches.size() >= 2 && matches.size() == planned && matches.stream().allMatch(Match::won)) {
                team.members().stream().filter(m -> team.counts(event, m) && team.present(event, m.person()))
                        .forEach(m -> earned.add(new Earned(m.person(), Achievement.DOUBLE, Periods.event(eventId))));
            }
        });
        return earned;
    }

    /**
     * The banner of the beaten opponent for every win of the season (ERR-35), whenever the match was: also before
     * achievements were first used. Who was in the team on the day of the match gets it if she was there (ERR-05).
     * Who joined the team later gets it too: the platform knows nothing of her before that day, and a win of her
     * team in this season is hers (E-254). The award names the opponent and the season.
     */
    static List<Earned> beaten(Facts.Team team, List<Facts.Win> wins, Instant now) {
        int season = OpponentRewards.season(team.season().start());
        List<Earned> earned = new ArrayList<>();
        for (Facts.Win win : wins) {
            if (win.end().isAfter(now) || win.opponent() == null || win.opponent().isBlank()) {
                continue;
            }
            team.members().stream().filter(m -> win.day().isBefore(m.joinedOn()) || win.there().contains(m.person()))
                    .forEach(m -> earned.add(new Earned(m.person(), Achievement.BEATEN, Periods.match(win.match()),
                            win.opponent().strip(), season)));
        }
        return earned;
    }

    /** What the result and the report of a match give the whole team; the banner of the opponent: {@link #beaten}. */
    static List<Achievement> result(Match match) {
        List<Achievement> achievements = new ArrayList<>();
        if (match.won()) {
            if (match.other() == 0) {
                achievements.add(Achievement.CLEAN_SHEET);
            }
            if (match.goals().stream().anyMatch(g -> g.otherAfter() > g.ownAfter())) {
                achievements.add(Achievement.TURNAROUND);
            }
        }
        if (match.own() >= MANY_GOALS) {
            achievements.add(Achievement.TEN_GOALS);
        }
        if (match.penaltyMinutes() >= PENALTY_MINUTES) {
            achievements.add(Achievement.PENALTY_BOX);
        }
        return achievements;
    }

    /** What the goals of a match give its scorers. */
    static Map<UUID, List<Achievement>> scorers(Match match) {
        Map<UUID, List<Achievement>> earned = new LinkedHashMap<>();
        Map<UUID, Integer> goals = new HashMap<>();
        Goal before = null;
        for (Goal goal : match.goals()) {
            if (goal.own() && goal.scorer() != null) {
                List<Achievement> mine = earned.computeIfAbsent(goal.scorer(), k -> new ArrayList<>());
                if (before == null) {
                    mine.add(Achievement.PARTY_STARTED);
                }
                if (goal.minute() <= 1 && !mine.contains(Achievement.MEEP)) {
                    mine.add(Achievement.MEEP);
                }
                // The other team took the lead with the goal before, and she levels in the same or the next minute
                if (before != null && !before.own() && before.otherAfter() == before.ownAfter() + 1
                        && goal.minute() - before.minute() <= 1 && !mine.contains(Achievement.NO_YOU_DONT)) {
                    mine.add(Achievement.NO_YOU_DONT);
                }
                if (goal.ownAfter() == MANY_GOALS) {
                    mine.add(Achievement.TENTH_GOAL);
                }
                if (goals.merge(goal.scorer(), 1, Integer::sum) == HATTRICK) {
                    mine.add(Achievement.HATTRICK);
                }
            }
            before = goal;
        }
        earned.values().removeIf(List::isEmpty);
        return earned;
    }

    /** «Krasses Pferd»: the longest run of matches in a row with a goal or an assist, per member. */
    static List<Counted> counted(Facts.Team team) {
        Map<UUID, Integer> run = new HashMap<>();
        Map<UUID, Integer> longest = new HashMap<>();
        for (Match match : team.matches()) {
            if (match.goals().isEmpty()) {
                continue;
            }
            Set<UUID> points = match.goals().stream().filter(Goal::own)
                    .flatMap(g -> java.util.stream.Stream.of(g.scorer(), g.assist()))
                    .filter(java.util.Objects::nonNull).collect(Collectors.toSet());
            for (Member member : team.members()) {
                int now = points.contains(member.person()) ? run.getOrDefault(member.person(), 0) + 1 : 0;
                run.put(member.person(), now);
                longest.merge(member.person(), now, Math::max);
            }
        }
        return longest.entrySet().stream().filter(e -> e.getValue() > 0)
                .map(e -> new Counted(e.getKey(), Achievement.HOT_STICK, e.getValue())).toList();
    }

    /**
     * «Not great, not terrible»: the matches of the season that ended in a draw, for every member who was at the
     * match day (ERR-05, ERR-28) and in the team on that day (ERR-06). A draw is no win: it gives no banner of the
     * opponent (ERR-35) and no win of a coach (ERR-30).
     */
    static List<Counted> draws(Facts.Team team, Instant now) {
        Map<UUID, Integer> draws = new HashMap<>();
        for (Match match : team.matches()) {
            Ev event = team.event(match.event());
            if (event == null || event.end().isAfter(now) || !match.drawn()) {
                continue;
            }
            team.members().stream().filter(m -> team.counts(event, m) && team.present(event, m.person()))
                    .forEach(m -> draws.merge(m.person(), 1, Integer::sum));
        }
        return team.members().stream()
                .map(m -> new Counted(m.person(), Achievement.DRAWS, draws.getOrDefault(m.person(), 0))).toList();
    }

    /**
     * Who leads a challenge trophy of the season (ERR-22): most goals, most assists, and the most goals in one
     * match. Several people with the same number share it; nobody holds a trophy for nothing.
     *
     * @return per trophy the leaders with their number
     */
    static Map<Achievement, Map<UUID, Integer>> leaders(Facts.Team team) {
        return leaders(team, person -> false);
    }

    /** The leaders among those who take part: who is {@code out} holds no trophy, the next one does (ERR-79). */
    static Map<Achievement, Map<UUID, Integer>> leaders(Facts.Team team, java.util.function.Predicate<UUID> out) {
        Map<UUID, Integer> goals = new HashMap<>();
        Map<UUID, Integer> assists = new HashMap<>();
        Map<UUID, Integer> inOneMatch = new HashMap<>();
        for (Match match : team.matches()) {
            Map<UUID, Integer> here = new HashMap<>();
            for (Goal goal : match.goals()) {
                if (goal.own() && goal.scorer() != null && !out.test(goal.scorer())) {
                    goals.merge(goal.scorer(), 1, Integer::sum);
                    here.merge(goal.scorer(), 1, Integer::sum);
                }
                if (goal.own() && goal.assist() != null && !out.test(goal.assist())) {
                    assists.merge(goal.assist(), 1, Integer::sum);
                }
            }
            here.forEach((person, n) -> inOneMatch.merge(person, n, Math::max));
        }
        Map<Achievement, Map<UUID, Integer>> leaders = new LinkedHashMap<>();
        leaders.put(Achievement.TOP_SCORER, top(goals, 1));
        leaders.put(Achievement.ASSISTS, top(assists, 1));
        leaders.put(Achievement.GOAL_RECORD, top(inOneMatch, 2));
        return leaders;
    }

    private static Map<UUID, Integer> top(Map<UUID, Integer> numbers, int atLeast) {
        int best = numbers.values().stream().mapToInt(Integer::intValue).max().orElse(0);
        if (best < atLeast) {
            return Map.of();
        }
        return numbers.entrySet().stream().filter(e -> e.getValue() == best)
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    /**
     * The member a name of the match report stands for («A. Muster»): the first letter of the first name and the
     * last name. {@code null} if nobody or more than one fits, so that nobody gets a goal she did not score.
     */
    static UUID member(String reportName, Map<UUID, String[]> names) {
        if (reportName == null) {
            return null;
        }
        String wanted = normal(reportName);
        List<UUID> fits = names.entrySet().stream().filter(e -> {
            String first = e.getValue()[0].strip();
            String last = e.getValue()[1].strip();
            return !first.isEmpty() && (normal(first.charAt(0) + ". " + last).equals(wanted)
                    || normal(first + " " + last).equals(wanted));
        }).map(Map.Entry::getKey).toList();
        return fits.size() == 1 ? fits.get(0) : null;
    }

    private static String normal(String text) {
        return text.strip().toLowerCase(java.util.Locale.ROOT).replaceAll("\\s+", " ");
    }

    /** Own and other goals of «5:3» for the home or the away team, or {@code null} for anything else. */
    static int[] goals(String result, boolean home) {
        if (result == null || !result.matches("\\s*\\d{1,2}\\s*:\\s*\\d{1,2}\\s*")) {
            return null;
        }
        String[] parts = result.split(":");
        int first = Integer.parseInt(parts[0].strip());
        int second = Integer.parseInt(parts[1].strip());
        return home ? new int[] {first, second} : new int[] {second, first};
    }
}
