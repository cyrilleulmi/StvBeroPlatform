package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.analysis.AnalysisMatches.Competitions;
import ch.stvbero.platform.swissunihockey.analysis.GroupMatches.Group;
import ch.stvbero.platform.swissunihockey.analysis.GroupRules.GroupTeam;
import ch.stvbero.platform.swissunihockey.analysis.GroupRules.Seen;
import ch.stvbero.platform.swissunihockey.league.LeagueDto;
import ch.stvbero.platform.swissunihockey.league.LeagueService;
import ch.stvbero.platform.swissunihockey.store.FreshnessRules;
import ch.stvbero.platform.swissunihockey.store.Reports;
import ch.stvbero.platform.swissunihockey.store.SuStore.Visit;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * The scorers of the whole group (SUH-18). The free interface has no list of them, so they are counted from the
 * reports of all played matches of the group. The teams come from the league data last loaded (F-17). Match lists and
 * reports are kept and shared with the team analysis and the achievements; on a match day the background keeps them
 * current, so opening the page mostly asks swiss unihockey nothing (SUH-19).
 */
@ApplicationScoped
public class GroupScorerService {

    @Inject
    LeagueService league;

    @Inject
    GroupMatches group;

    @Inject
    AnalysisMatches competitions;

    @Inject
    Reports reports;

    @Inject
    BackendClock clock;

    private record Context(LeagueDto league, int season) {
    }

    /** Everyone who may see the league of the team, otherwise 403 ({@link LeagueService#get}). */
    public LeagueScorersDto get(CurrentUser user, UUID teamId) {
        Context c = QuarkusTransaction.requiringNew().call(() ->
                new Context(league.get(user, teamId), Season.currentOrFail().startDate.getYear()));
        List<LeagueDto.Row> table = c.league().table();
        Instant now = clock.now();
        Visit visit = Visit.page();

        Group matches = group.load(visit, table.stream().map(row -> new GroupTeam(row.suTeamId(), row.team())).toList(),
                c.season());
        List<SuMatch> played = matches.played();
        Set<Integer> knownCup = competitions.knownCup(played);
        List<SuMatch> maybe = played.stream().filter(match -> !knownCup.contains(match.suMatchId())).toList();
        Competitions asked = competitions.competitions(visit, GroupScorerRules.maybeCup(table, maybe,
                c.league().loadedAt() == null ? null : c.league().loadedAt().toInstant()));
        List<SuMatch> championship = maybe.stream().filter(match -> !asked.cup().contains(match.suMatchId())).toList();

        Reports.Found found = reports.load(visit, championship);
        Map<Integer, SuMatchReport> withGoals = new HashMap<>();
        found.reports().values().stream().filter(report -> !report.goals().isEmpty())
                .forEach(report -> withGoals.put(report.suMatchId(), report));

        List<LeagueScorersDto.Row> scorers = GroupScorerRules.scorers(table, championship, withGoals);
        boolean loading = matches.loading() || asked.loading() || found.loading();
        return new LeagueScorersDto(c.league().teamId(), c.league().teamName(), c.league().linked(),
                c.league().league(), c.league().group(),
                matches.loadedAt() == null ? null : AnalysisRules.time(matches.loadedAt()),
                matches.complete() && asked.complete() && found.complete(), loading,
                FreshnessRules.reloadAfter(loading, missing(matches, withGoals, now),
                        matches.matches().stream().map(seen -> seen.match().startTime()).toList(), now),
                championship.size(), withGoals.size(), championship.stream().mapToInt(GroupScorerRules::goals).sum(),
                scorers.stream().mapToInt(LeagueScorersDto.Row::goals).sum(), scorers);
    }

    /** Whether the result or the report of a match of today can still arrive. */
    private static boolean missing(Group matches, Map<Integer, SuMatchReport> withGoals, Instant now) {
        return matches.matches().stream().map(Seen::match).anyMatch(match -> match.result() == null
                ? FreshnessRules.live(match.startTime(), now)
                : !withGoals.containsKey(match.suMatchId())
                && match.startTime().plus(FreshnessRules.AGAIN_AFTER).isAfter(now));
    }
}
