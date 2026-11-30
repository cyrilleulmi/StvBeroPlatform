package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.swissunihockey.SuLineup;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.analysis.AnalysisRules.TeamMatch;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.FirstGoal;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Outcome;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Penalties;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Period;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.PlayedMatch;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Scorer;
import ch.stvbero.platform.swissunihockey.league.LeagueRules;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What the team analysis works out from the match reports and line-ups of swiss unihockey (SUH-17): who scores,
 * with which jersey number, goals per period, who scores first, penalties. Without a database, so that unit tests
 * can check it.
 */
final class ReportRules {

    /** At most ten scorers per team. */
    static final int SCORERS = 10;

    private static final Pattern RESULT = Pattern.compile("^(\\d+):(\\d+)$");

    private ReportRules() {
    }

    private static final class Tally {
        int goals;
        int assists;
        /** The matches with a point, by match ID. */
        final Set<Integer> matches = new LinkedHashSet<>();
    }

    /**
     * Goals and assists per player over the matches with a report, most points first, then most goals, then the
     * name. A goal without a name in the report counts for nobody.
     *
     * @param withReport the matches with goals in the report, the earliest first
     * @param lineups    the line-ups of the team, the earliest first: full name and jersey numbers ({@link #jersey})
     */
    static List<Scorer> scorers(List<TeamMatch> withReport, Map<Integer, SuMatchReport> reports,
                                List<SuLineup> lineups) {
        Map<String, Tally> tallies = new LinkedHashMap<>();
        for (TeamMatch match : withReport) {
            boolean home = match.home();
            int id = match.match().suMatchId();
            for (SuMatchReport.Goal goal : reports.get(id).goals()) {
                if (goal.homeScored() != home) {
                    continue;
                }
                if (goal.scorer() != null) {
                    Tally tally = tallies.computeIfAbsent(goal.scorer(), n -> new Tally());
                    tally.goals++;
                    tally.matches.add(id);
                }
                if (goal.assist() != null) {
                    Tally tally = tallies.computeIfAbsent(goal.assist(), n -> new Tally());
                    tally.assists++;
                    tally.matches.add(id);
                }
            }
        }
        return tallies.entrySet().stream()
                .map(e -> {
                    Jersey jersey = jersey(e.getKey(), lineups);
                    // She played where a line-up names her, and where she has a point although none does
                    Set<Integer> played = new LinkedHashSet<>(jersey.matches());
                    played.addAll(e.getValue().matches);
                    return new Scorer(e.getKey(), jersey.fullName(), jersey.number(), jersey.earlierNumbers(),
                            e.getValue().goals, e.getValue().assists, e.getValue().goals + e.getValue().assists,
                            e.getValue().matches.size(), jersey.fullName() == null ? null : played.size());
                })
                .sorted(Comparator.comparingInt(Scorer::points).reversed()
                        .thenComparing(Comparator.comparingInt(Scorer::goals).reversed())
                        .thenComparing(Scorer::name))
                .limit(SCORERS)
                .toList();
    }

    /**
     * What the line-ups say about a player of the reports.
     *
     * @param number         the number of her latest match, or {@code null}
     * @param earlierNumbers the other numbers she wore, the latest first
     * @param matches        the matches whose line-up names her, by match ID
     */
    record Jersey(String fullName, Integer number, List<Integer> earlierNumbers, Set<Integer> matches) {

        static final Jersey UNKNOWN = new Jersey(null, null, List.of(), Set.of());
    }

    /** «A. Muster» of a report: the first letter of the first name and the surname. */
    private static final Pattern REPORT_NAME = Pattern.compile("^(\\p{L})\\.\\s+(.+)$");

    /**
     * Full name and jersey numbers of a player of the reports. A report names her «A. Muster», a line-up «Anna
     * Muster» with the number of that match: she is the player whose first name begins with the letter and whose
     * name ends with the surname. If no line-up has her, or if two different players of the team fit (sisters
     * «Anna» and «Alina Muster»), nothing is known: better no number than a wrong one.
     *
     * @param lineups the line-ups of the team, the earliest first
     */
    static Jersey jersey(String reportName, List<SuLineup> lineups) {
        Matcher name = REPORT_NAME.matcher(reportName.strip());
        if (!name.matches()) {
            return Jersey.UNKNOWN;
        }
        String initial = name.group(1).toLowerCase(Locale.ROOT);
        String surname = " " + LeagueRules.norm(name.group(2));
        Set<String> people = new LinkedHashSet<>();
        String fullName = null;
        List<Integer> numbers = new ArrayList<>();
        Set<Integer> matches = new LinkedHashSet<>();
        for (SuLineup lineup : lineups) {
            for (SuLineup.Player player : lineup.players()) {
                String full = LeagueRules.norm(player.name());
                if (!full.startsWith(initial) || !full.endsWith(surname)) {
                    continue;
                }
                people.add(full);
                matches.add(lineup.suMatchId());
                fullName = player.name();
                if (player.number() != null) {
                    numbers.add(player.number());
                }
            }
        }
        if (people.size() != 1) {
            return Jersey.UNKNOWN;
        }
        if (numbers.isEmpty()) {
            return new Jersey(fullName, null, List.of(), matches);
        }
        Integer current = numbers.get(numbers.size() - 1);
        List<Integer> earlier = new ArrayList<>();
        for (int i = numbers.size() - 1; i >= 0; i--) {
            if (!numbers.get(i).equals(current) && !earlier.contains(numbers.get(i))) {
                earlier.add(numbers.get(i));
            }
        }
        return new Jersey(fullName, current, earlier, matches);
    }

    /** A match has at least two periods; what swiss unihockey adds after them without a goal is filling. */
    static final int LEAST_PERIODS = 2;

    /** A period lasts twenty minutes. */
    static final int PERIOD_MINUTES = 20;

    /** Goals up to this many minutes after the end of a period are stoppage time of it, not a period of their own. */
    static final int STOPPAGE_MINUTES = 5;

    /**
     * Goals scored and conceded per period, and how many matches had it (E-201). swiss unihockey fills a match of
     * two periods up to three with «0:0»: a period at the end of a match without a goal, after the second, is not
     * counted as played. And it books a goal of the stoppage time of a match of two periods («41.») into the
     * third field (seen live on 30.11.2026: «4:6 (1:4, 3:1, 0:1)» in a league of two periods): such a last period
     * whose goals all fall right after the one before belongs to that one. So a third period is one of the few
     * matches that have it, mostly cup matches.
     */
    static List<Period> periods(List<TeamMatch> withReport, Map<Integer, SuMatchReport> reports) {
        // goals for, goals against, matches
        List<int[]> totals = new ArrayList<>();
        for (TeamMatch match : withReport) {
            boolean home = match.home();
            SuMatchReport report = reports.get(match.match().suMatchId());
            List<String> periods = new ArrayList<>(report.periods());
            while (periods.size() > LEAST_PERIODS && periods.get(periods.size() - 1).equals("0:0")) {
                periods.remove(periods.size() - 1);
            }
            if (periods.size() > LEAST_PERIODS && stoppageOnly(report, periods.size() - 1)) {
                String last = periods.remove(periods.size() - 1);
                periods.set(periods.size() - 1, sum(periods.get(periods.size() - 1), last));
            }
            for (int i = 0; i < periods.size(); i++) {
                Matcher goals = RESULT.matcher(periods.get(i));
                if (!goals.matches()) {
                    continue;
                }
                while (totals.size() <= i) {
                    totals.add(new int[3]);
                }
                totals.get(i)[0] += Integer.parseInt(goals.group(home ? 1 : 2));
                totals.get(i)[1] += Integer.parseInt(goals.group(home ? 2 : 1));
                totals.get(i)[2]++;
            }
        }
        List<Period> periods = new ArrayList<>();
        for (int i = 0; i < totals.size(); i++) {
            periods.add(new Period(i + 1, totals.get(i)[0], totals.get(i)[1], totals.get(i)[2]));
        }
        return periods;
    }

    /**
     * Whether the goals after {@code before} periods all fall into the first minutes after them: stoppage time of the
     * period before, not a period that was played.
     */
    private static boolean stoppageOnly(SuMatchReport report, int before) {
        int end = before * PERIOD_MINUTES;
        List<SuMatchReport.Goal> late = report.goals().stream().filter(g -> g.minute() > end).toList();
        return !late.isEmpty() && late.stream().allMatch(g -> g.minute() <= end + STOPPAGE_MINUTES);
    }

    /** «3:1» and «0:1» are «3:2»; what is no score stays as it is. */
    private static String sum(String score, String added) {
        Matcher a = RESULT.matcher(score);
        Matcher b = RESULT.matcher(added);
        if (!a.matches() || !b.matches()) {
            return score;
        }
        return (Integer.parseInt(a.group(1)) + Integer.parseInt(b.group(1))) + ":"
                + (Integer.parseInt(a.group(2)) + Integer.parseInt(b.group(2)));
    }

    static FirstGoal firstGoal(List<TeamMatch> withReport, Map<Integer, SuMatchReport> reports) {
        int scoredFirst = 0;
        int wonScoringFirst = 0;
        int concededFirst = 0;
        int wonConcedingFirst = 0;
        int trailed = 0;
        int wonTrailing = 0;
        for (TeamMatch match : withReport) {
            PlayedMatch played = AnalysisRules.played(match);
            boolean won = played != null && played.outcome() == Outcome.WIN;
            List<SuMatchReport.Goal> goals =reports.get(match.match().suMatchId()).goals();
            // Behind at any time: after some goal, the opponent had more
            if (goals.stream().anyMatch(g -> match.home() ? g.away() > g.home() : g.home() > g.away())) {
                trailed++;
                wonTrailing += won ? 1 : 0;
            }
            if (goals.get(0).homeScored() == match.home()) {
                scoredFirst++;
                wonScoringFirst += won ? 1 : 0;
            } else {
                concededFirst++;
                wonConcedingFirst += won ? 1 : 0;
            }
        }
        return new FirstGoal(withReport.size(), scoredFirst, wonScoringFirst, concededFirst, wonConcedingFirst,
                trailed, wonTrailing);
    }

    /** Penalties over the played matches that have a report, with or without goals in it. */
    static Penalties penalties(List<TeamMatch> matches, Map<Integer, SuMatchReport> reports) {
        int with = 0;
        int count = 0;
        int minutes = 0;
        int opponentCount = 0;
        int opponentMinutes = 0;
        for (TeamMatch match : matches) {
            SuMatchReport report = reports.get(match.match().suMatchId());
            if (report == null || (report.goals().isEmpty() && report.penalties().isEmpty())) {
                continue;
            }
            String team = LeagueRules.norm(match.name());
            with++;
            for (SuMatchReport.Penalty penalty : report.penalties()) {
                if (LeagueRules.norm(penalty.team()).equals(team)) {
                    count += penalty.count();
                    minutes += penalty.count() * penalty.minutes();
                } else {
                    opponentCount += penalty.count();
                    opponentMinutes += penalty.count() * penalty.minutes();
                }
            }
        }
        return new Penalties(with, count, minutes, opponentCount, opponentMinutes);
    }
}
