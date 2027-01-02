package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SwissUnihockeySource;
import ch.stvbero.platform.swissunihockey.league.LeagueDto;
import ch.stvbero.platform.swissunihockey.league.LeagueService;
import com.fasterxml.jackson.core.type.TypeReference;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Instant;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * The scorers of the whole group (SUH-18). The free interface has no list of them, so they are counted from the
 * reports of all played matches of the group. The teams come from the league data last loaded (F-17); match lists
 * and reports are asked from swiss unihockey when the list is opened and kept in {@link SuStore}, under the same
 * keys as for the team analysis, so that a report is asked for once per season.
 */
@ApplicationScoped
public class GroupScorerService {

    private static final TypeReference<List<SuMatch>> MATCHES = new TypeReference<>() {
    };
    private static final TypeReference<SuMatchReport> REPORT = new TypeReference<>() {
    };
    private static final TypeReference<String> COMPETITION = new TypeReference<>() {
    };

    @Inject
    SwissUnihockeySource source;

    @Inject
    SuStore store;

    @Inject
    LeagueService league;

    private record Context(LeagueDto league, int season) {
    }

    /** Everyone who may see the league of the team, otherwise 403 ({@link LeagueService#get}). */
    public LeagueScorersDto get(CurrentUser user, UUID teamId) {
        Context c = QuarkusTransaction.requiringNew().call(() ->
                new Context(league.get(user, teamId), Season.currentOrFail().startDate.getYear()));
        List<LeagueDto.Row> table = c.league().table();

        Map<String, Supplier<List<SuMatch>>> lists = new LinkedHashMap<>();
        for (LeagueDto.Row row : table) {
            if (row.suTeamId() != null) {
                int id = row.suTeamId();
                lists.put("matches:" + id + ":" + c.season(), () -> source.matches(id, c.season()));
            }
        }
        SuStore.Loaded<List<SuMatch>> loadedLists = store.load(lists, MATCHES, v -> AnalysisService.MATCHES_FRESH);
        List<SuMatch> played = GroupScorerRules.played(table, loadedLists.values().values());

        Map<String, Supplier<String>> competitions = new LinkedHashMap<>();
        for (SuMatch match : GroupScorerRules.maybeCup(table, played)) {
            int id = match.suMatchId();
            competitions.put("competition:" + id, () -> source.competition(id));
        }
        SuStore.Loaded<String> loadedCompetitions = store.load(competitions, COMPETITION,
                name -> name.isBlank() ? AnalysisMatches.NO_COMPETITION_FRESH : AnalysisMatches.COMPETITION_FRESH);
        List<SuMatch> matches = played.stream()
                .filter(m -> !AnalysisRules.cup(loadedCompetitions.values().get("competition:" + m.suMatchId())))
                .toList();

        Map<String, Supplier<SuMatchReport>> requests = new LinkedHashMap<>();
        for (SuMatch match : matches) {
            int id = match.suMatchId();
            requests.put("report:" + id, () -> GroupScorerRules.reportOrEmpty(id, () -> source.report(id)));
        }
        SuStore.Loaded<SuMatchReport> loadedReports = store.load(requests, REPORT, report ->
                report.goals().isEmpty() ? AnalysisService.EMPTY_REPORT_FRESH : AnalysisService.REPORT_FRESH);
        Map<Integer, SuMatchReport> reports = new HashMap<>();
        loadedReports.values().values().stream().filter(r -> !r.goals().isEmpty())
                .forEach(r -> reports.put(r.suMatchId(), r));

        List<LeagueScorersDto.Row> scorers = GroupScorerRules.scorers(table, matches, reports);
        Instant loadedAt = loadedLists.loadedAt().values().stream().min(Instant::compareTo).orElse(null);
        return new LeagueScorersDto(c.league().teamId(), c.league().teamName(), c.league().linked(),
                c.league().league(), c.league().group(), loadedAt == null ? null : AnalysisRules.time(loadedAt),
                loadedLists.complete() && loadedCompetitions.complete() && loadedReports.complete(),
                matches.size(), reports.size(), matches.stream().mapToInt(GroupScorerRules::goals).sum(),
                scorers.stream().mapToInt(LeagueScorersDto.Row::goals).sum(), scorers);
    }
}
