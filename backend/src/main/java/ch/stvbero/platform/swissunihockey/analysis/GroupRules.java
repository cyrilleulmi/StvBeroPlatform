package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.league.LeagueRules;
import ch.stvbero.platform.swissunihockey.store.FreshnessRules;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * The matches of a whole group from the match lists of its teams (SUH-19). Every match is in the lists of both teams,
 * so one list brings the news for both.
 */
final class GroupRules {

    private GroupRules() {
    }

    /** A row of the table: the team as swiss unihockey writes it, with its ID if the table names it. */
    record GroupTeam(Integer suTeamId, String name) {
    }

    /**
     * The stored match list of a team of the group.
     *
     * @param team     the team as the table writes it
     * @param matches  {@code null}: nothing stored, or swiss unihockey has none
     * @param loadedAt {@code null}: nothing stored
     */
    record TeamList(int suTeamId, String team, List<SuMatch> matches, Instant loadedAt) {
    }

    /** A match of the group as the list loaded last says it. */
    record Seen(SuMatch match, Instant loadedAt) {
    }

    /**
     * The matches between two teams of the table, each one once, by match ID. A match without a result that a newer
     * list of one of its teams no longer has was cancelled.
     */
    static List<Seen> matches(Collection<String> table, Collection<TeamList> lists) {
        Set<String> teams = new LinkedHashSet<>();
        table.forEach(team -> teams.add(LeagueRules.norm(team)));
        Map<String, TeamList> byTeam = new HashMap<>();
        Map<Integer, Seen> latest = new TreeMap<>();
        for (TeamList list : lists) {
            if (list.matches() == null) {
                continue;
            }
            byTeam.put(LeagueRules.norm(list.team()), list);
            for (SuMatch match : list.matches()) {
                if (sides(match).allMatch(teams::contains)) {
                    latest.merge(match.suMatchId(), new Seen(match, list.loadedAt()),
                            (a, b) -> b.loadedAt().isAfter(a.loadedAt()) ? b : a);
                }
            }
        }
        return latest.values().stream().filter(seen -> seen.match().result() != null
                || sides(seen.match()).map(byTeam::get).filter(Objects::nonNull)
                .noneMatch(list -> list.loadedAt().isAfter(seen.loadedAt()))).toList();
    }

    /**
     * Whose match lists have to be asked for: of every team without one, and as few others as bring the news of all
     * matches that are due. The list of a team without a match since yesterday or ahead, although the group still plays, is looked at once a week:
     * it may have been loaded before the matches were fixed.
     */
    static Set<Integer> toAsk(Collection<String> table, Collection<TeamList> lists, Instant now) {
        Set<Integer> ask = new LinkedHashSet<>();
        Map<String, Integer> ids = new HashMap<>();
        List<Seen> matches = matches(table, lists);
        Instant yesterday = now.minus(Duration.ofDays(1));
        Set<String> ahead = matches.stream().map(Seen::match).filter(m -> m.startTime().isAfter(yesterday))
                .flatMap(GroupRules::sides).collect(Collectors.toSet());
        for (TeamList list : lists) {
            ids.put(LeagueRules.norm(list.team()), list.suTeamId());
            if (list.loadedAt() == null || list.matches() == null
                    ? list.loadedAt() == null || !FreshnessRules.listCurrent(null, list.loadedAt(), now)
                    : !ahead.isEmpty() && !ahead.contains(LeagueRules.norm(list.team()))
                    && !FreshnessRules.listCurrent(List.of(), list.loadedAt(), now)) {
                ask.add(list.suTeamId());
            }
        }
        List<Set<Integer>> due = new ArrayList<>();
        for (Seen seen : matches) {
            if (!FreshnessRules.matchCurrent(seen.match(), seen.loadedAt(), now)) {
                Set<Integer> sides = new LinkedHashSet<>(sides(seen.match()).map(ids::get).filter(Objects::nonNull).toList());
                if (!sides.isEmpty() && sides.stream().noneMatch(ask::contains)) {
                    due.add(sides);
                }
            }
        }
        while (!due.isEmpty()) {
            Map<Integer, Integer> brings = new TreeMap<>();
            due.forEach(sides -> sides.forEach(id -> brings.merge(id, 1, Integer::sum)));
            int best = brings.entrySet().stream().max(Map.Entry.comparingByValue()).orElseThrow().getKey();
            ask.add(best);
            due.removeIf(sides -> sides.contains(best));
        }
        return ask;
    }

    private static Stream<String> sides(SuMatch match) {
        return Stream.of(LeagueRules.norm(match.homeTeam()), LeagueRules.norm(match.awayTeam()));
    }
}
