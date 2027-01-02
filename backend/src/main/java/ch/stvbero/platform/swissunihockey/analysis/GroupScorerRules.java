package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SuNotFound;
import ch.stvbero.platform.swissunihockey.league.LeagueDto;
import ch.stvbero.platform.swissunihockey.league.LeagueRules;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.Supplier;

/** Who scores in a group (SUH-18). Without a database, so that unit tests can check it. */
final class GroupScorerRules {

    private GroupScorerRules() {
    }

    /** The played matches between two teams of the table, each one once, by match ID. */
    static List<SuMatch> played(List<LeagueDto.Row> table, Collection<List<SuMatch>> matchLists) {
        Set<String> teams = new HashSet<>();
        table.forEach(row -> teams.add(LeagueRules.norm(row.team())));
        Map<Integer, SuMatch> matches = new TreeMap<>();
        for (List<SuMatch> list : matchLists) {
            for (SuMatch match : list) {
                String home = LeagueRules.norm(match.homeTeam());
                if (teams.contains(home) && teams.contains(LeagueRules.norm(match.awayTeam()))
                        && goals(match, home) >= 0) {
                    matches.putIfAbsent(match.suMatchId(), match);
                }
            }
        }
        return new ArrayList<>(matches.values());
    }

    /**
     * The matches that may be cup matches: the match list does not name the competition, but a team with more played
     * matches than the table counts has one that is not of the championship. Only these are asked for it.
     */
    static List<SuMatch> maybeCup(List<LeagueDto.Row> table, List<SuMatch> played) {
        Map<String, Integer> counts = new HashMap<>();
        for (SuMatch match : played) {
            counts.merge(LeagueRules.norm(match.homeTeam()), 1, Integer::sum);
            counts.merge(LeagueRules.norm(match.awayTeam()), 1, Integer::sum);
        }
        Set<String> tooMany = new HashSet<>();
        for (LeagueDto.Row row : table) {
            String team = LeagueRules.norm(row.team());
            if (counts.getOrDefault(team, 0) > row.matches()) {
                tooMany.add(team);
            }
        }
        // A cup match between two teams of the group is one too many for both
        return played.stream()
                .filter(m -> tooMany.contains(LeagueRules.norm(m.homeTeam()))
                        && tooMany.contains(LeagueRules.norm(m.awayTeam())))
                .toList();
    }

    /**
     * The report of a match, an empty one if swiss unihockey has none (a forfeit). {@link SuStore} keeps an empty
     * report for a while but not a «not found»: otherwise every opening of the list would ask for it again.
     */
    static SuMatchReport reportOrEmpty(int suMatchId, Supplier<SuMatchReport> report) {
        try {
            return report.get();
        } catch (SuNotFound e) {
            return new SuMatchReport(suMatchId, null, List.of(), List.of(), List.of());
        }
    }

    /** Goals of a match from its result, or -1 without one. */
    static int goals(SuMatch match) {
        return goals(match, LeagueRules.norm(match.homeTeam()));
    }

    private static int goals(SuMatch match, String home) {
        TeamAnalysisDto.PlayedMatch played = AnalysisRules.played(match.suMatchId(), match.startTime(),
                match.homeTeam(), match.awayTeam(), match.result(), home);
        return played == null ? -1 : played.goalsFor() + played.goalsAgainst();
    }

    /** A player: two teams can each have an «A. Muster». */
    private record Player(String team, String name) {
    }

    /**
     * Goals and assists of everyone over the matches, most points first, then most goals, then the name. Who has the
     * same points and goals has the same rank. A goal without a name in the report counts for nobody.
     */
    static List<LeagueScorersDto.Row> scorers(List<LeagueDto.Row> table, List<SuMatch> matches,
                                              Map<Integer, SuMatchReport> reports) {
        // goals, assists
        Map<Player, int[]> tallies = new LinkedHashMap<>();
        for (SuMatch match : matches) {
            SuMatchReport report = reports.get(match.suMatchId());
            if (report == null) {
                continue;
            }
            for (SuMatchReport.Goal goal : report.goals()) {
                String team = LeagueRules.norm(goal.homeScored() ? match.homeTeam() : match.awayTeam());
                if (goal.scorer() != null) {
                    tallies.computeIfAbsent(new Player(team, goal.scorer()), p -> new int[2])[0]++;
                }
                if (goal.assist() != null) {
                    tallies.computeIfAbsent(new Player(team, goal.assist()), p -> new int[2])[1]++;
                }
            }
        }
        Map<String, LeagueDto.Row> teams = new HashMap<>();
        table.forEach(row -> teams.putIfAbsent(LeagueRules.norm(row.team()), row));
        List<LeagueScorersDto.Row> sorted = tallies.entrySet().stream()
                .map(e -> {
                    LeagueDto.Row team = teams.get(e.getKey().team());
                    int[] tally = e.getValue();
                    return new LeagueScorersDto.Row(0, e.getKey().name(), team.team(), team.suTeamId(), team.own(),
                            tally[0], tally[1], tally[0] + tally[1]);
                })
                .sorted(Comparator.comparingInt(LeagueScorersDto.Row::points).reversed()
                        .thenComparing(Comparator.comparingInt(LeagueScorersDto.Row::goals).reversed())
                        .thenComparing(LeagueScorersDto.Row::name)
                        .thenComparing(LeagueScorersDto.Row::team))
                .toList();
        List<LeagueScorersDto.Row> ranked = new ArrayList<>();
        for (int i = 0; i < sorted.size(); i++) {
            LeagueScorersDto.Row row = sorted.get(i);
            LeagueScorersDto.Row before = i == 0 ? null : ranked.get(i - 1);
            boolean same = before != null && before.points() == row.points() && before.goals() == row.goals();
            ranked.add(new LeagueScorersDto.Row(same ? before.rank() : i + 1, row.name(), row.team(), row.suTeamId(),
                    row.own(), row.goals(), row.assists(), row.points()));
        }
        return ranked;
    }
}
