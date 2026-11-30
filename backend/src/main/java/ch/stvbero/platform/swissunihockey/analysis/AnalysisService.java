package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.team.Team;
import ch.stvbero.platform.core.team.TeamMembership;
import ch.stvbero.platform.swissunihockey.SuEncounter;
import ch.stvbero.platform.swissunihockey.SuLeague;
import ch.stvbero.platform.swissunihockey.SuLineup;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SuSeasonRecord;
import ch.stvbero.platform.swissunihockey.SuStanding;
import ch.stvbero.platform.swissunihockey.SwissUnihockeySource;
import ch.stvbero.platform.swissunihockey.SyncRules;
import ch.stvbero.platform.swissunihockey.analysis.TimeSpan.Span;
import ch.stvbero.platform.swissunihockey.analysis.AnalysisRules.TeamMatch;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.CommonOpponent;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Fixture;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.HeadToHead;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Range;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.RangeKind;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Side;
import ch.stvbero.platform.swissunihockey.league.LeagueRules;
import ch.stvbero.platform.swissunihockey.league.LeagueService;
import ch.stvbero.platform.swissunihockey.league.LeagueSnapshot;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * The team analysis (SUH-17): any team of swiss unihockey over a time span, on request side by side with the own
 * team.
 * <p>
 * Table and matches of the analysed team, the match lists of earlier seasons, the reports of the played matches of
 * the time span, the line-ups of the matches with goals (for the jersey numbers of the scorers), the earlier matches
 * between two teams and the earlier seasons are asked from swiss unihockey when the analysis is opened and kept in
 * {@link SuStore}: the first view of a team takes a moment, the next ones do not. The current season of the own
 * team comes from the league data last loaded (F-17). If swiss unihockey is not reachable, the analysis shows what
 * is known and says that a part is missing (SUH-09).
 */
@ApplicationScoped
public class AnalysisService {

    /** Table and results arrive during a match day: asked again after three hours. */
    static final Duration MATCHES_FRESH = Duration.ofHours(3);

    /** The match list of a season that is over does not change any more. */
    static final Duration EARLIER_SEASON_FRESH = Duration.ofDays(30);

    /** A report with its goals does not change any more: kept for the season. */
    static final Duration REPORT_FRESH = Duration.ofDays(400);

    /** A report without goals may still be filled in. */
    static final Duration EMPTY_REPORT_FRESH = Duration.ofHours(12);

    static final Duration ENCOUNTERS_FRESH = Duration.ofHours(12);

    static final Duration HISTORY_FRESH = Duration.ofDays(7);

    private static final String UNKNOWN_TEAM = "swiss unihockey kennt kein Team mit der ID %d.";

    private static final TypeReference<List<SuStanding>> STANDINGS = new TypeReference<>() {
    };
    private static final TypeReference<List<SuMatch>> MATCHES = new TypeReference<>() {
    };
    private static final TypeReference<SuLeague> LEAGUE = new TypeReference<>() {
    };
    private static final TypeReference<SuMatchReport> REPORT = new TypeReference<>() {
    };
    private static final TypeReference<SuLineup> LINEUP = new TypeReference<>() {
    };
    private static final TypeReference<List<SuEncounter>> ENCOUNTERS = new TypeReference<>() {
    };
    private static final TypeReference<List<SuSeasonRecord>> HISTORY = new TypeReference<>() {
    };

    @Inject
    SwissUnihockeySource source;

    @Inject
    SuStore store;

    @Inject
    LeagueService league;

    @Inject
    BackendClock clock;

    @Inject
    ObjectMapper json;

    /**
     * What the league data last loaded says about the own team: only for a team that is linked and has league data.
     *
     * @param name the team as swiss unihockey writes it
     * @param row  its row of the table, or {@code null}
     */
    private record Own(int suTeamId, String name, String league, String group, SuStanding row,
                       List<SuStanding> table, List<SuMatch> matches, Map<Integer, UUID> events) {
    }

    /** @param season start year of the current season */
    private record Context(UUID teamId, String teamName, int season, Own own) {
    }

    /** The matches of a team over the loaded seasons. */
    private record Matches(List<TeamMatch> all, boolean complete) {
    }

    /**
     * Everyone who may see the team (its members, coaches and admins), otherwise 403. 404 if the team does not
     * exist or swiss unihockey knows no team with this ID (it says so for table and matches, or has nothing at
     * all for it), 400 for a count out of range.
     *
     * @param kind    how the time span is given, or {@code null} for the last matches
     * @param count   how many matches or seasons, or {@code null} for the default
     * @param compare whether the own team is put next to the analysed one
     */
    public TeamAnalysisDto get(CurrentUser user, UUID teamId, int suTeamId, RangeKind kind, Integer count,
                               boolean compare) {
        Span span = TimeSpan.span(kind, count);
        Context c = QuarkusTransaction.requiringNew().call(() -> context(user, teamId));
        Instant now = clock.now();
        Own own = c.own();
        boolean comparable = own != null && own.suTeamId() != suTeamId;

        // The analysed team: its table and its matches of the current season
        String leagueKey = "league:" + suTeamId + ":" + c.season();
        SuStore.Loaded<SuLeague> loadedLeague = store.load(Map.of(leagueKey, () -> source.league(suTeamId, c.season())),
                LEAGUE, value -> MATCHES_FRESH);
        boolean complete = loadedLeague.complete();
        SuLeague current = loadedLeague.value();
        List<SuMatch> currentMatches = current == null ? List.of() : current.matches();
        Instant loadedAt = loadedLeague.loadedAt().get(leagueKey);
        boolean unknown = false;
        if (current == null) {
            // No table for this team, or swiss unihockey is not reachable: its matches alone
            String matchesKey = "matches:" + suTeamId + ":" + c.season();
            SuStore.Loaded<List<SuMatch>> only = store.load(
                    Map.of(matchesKey, () -> source.matches(suTeamId, c.season())), MATCHES, value -> MATCHES_FRESH);
            complete &= only.complete();
            currentMatches = only.value() == null ? List.of() : only.value();
            loadedAt = only.loadedAt().get(matchesKey);
            unknown = loadedLeague.notFound().contains(leagueKey) && only.notFound().contains(matchesKey);
        }
        SuStanding row = current == null ? null : row(current.table(), suTeamId);
        String leagueName = current == null ? null : current.league();
        String group = current == null ? null : current.group();
        if (row == null && own != null && row(own.table(), suTeamId) != null) {
            // A team of the own table is known from the league data last loaded (SUH-09)
            row = row(own.table(), suTeamId);
            leagueName = own.league();
            group = own.group();
        }
        String knownName = row == null ? null : row.team();
        if (unknown && row == null) {
            throw DomainError.notFound(UNKNOWN_TEAM.formatted(suTeamId));
        }
        Matches matches = matches(suTeamId, knownName, currentMatches, span, c.season());
        complete &= matches.complete();
        List<TeamMatch> played = TimeSpan.inSpan(matches.all(), span, c.season());

        // The own team over the same time span
        Matches ownMatches = null;
        List<TeamMatch> ownPlayed = List.of();
        if (compare && comparable) {
            ownMatches = matches(own.suTeamId(), own.name(), own.matches(), span, c.season());
            complete &= ownMatches.complete();
            ownPlayed = TimeSpan.inSpan(ownMatches.all(), span, c.season());
        }

        Map<String, Supplier<SuMatchReport>> reportRequests = new LinkedHashMap<>();
        for (List<TeamMatch> list : List.of(played, ownPlayed)) {
            for (TeamMatch m : list) {
                int id = m.match().suMatchId();
                reportRequests.putIfAbsent("report:" + id, () -> source.report(id));
            }
        }
        SuStore.Loaded<SuMatchReport> loadedReports = store.load(reportRequests, REPORT,
                report -> report.goals().isEmpty() ? EMPTY_REPORT_FRESH : REPORT_FRESH);
        Map<Integer, SuMatchReport> reports = new HashMap<>();
        loadedReports.values().values().forEach(report -> reports.put(report.suMatchId(), report));

        // Jersey numbers and full names of the scorers: the line-up of each team in its matches with goals
        Map<String, Supplier<SuLineup>> lineupRequests = new LinkedHashMap<>();
        Map<Integer, String> lineupKeys = lineupKeys(played, reports, lineupRequests);
        Map<Integer, String> ownLineupKeys = lineupKeys(ownPlayed, reports, lineupRequests);
        SuStore.Loaded<SuLineup> loadedLineups = store.load(lineupRequests, LINEUP,
                lineup -> lineup.players().isEmpty() ? EMPTY_REPORT_FRESH : REPORT_FRESH);

        Map<String, Supplier<List<SuSeasonRecord>>> historyRequests = new LinkedHashMap<>();
        historyRequests.put("history:" + suTeamId, () -> source.history(suTeamId));
        if (ownMatches != null) {
            historyRequests.put("history:" + own.suTeamId(), () -> source.history(own.suTeamId()));
        }
        SuStore.Loaded<List<SuSeasonRecord>> history = store.load(historyRequests, HISTORY, value -> HISTORY_FRESH);
        List<SuSeasonRecord> teamHistory = history.values().getOrDefault("history:" + suTeamId, List.of());
        complete &= loadedReports.complete() && loadedLineups.complete() && history.complete();

        if (complete && row == null && matches.all().isEmpty() && teamHistory.isEmpty()) {
            throw DomainError.notFound(UNKNOWN_TEAM.formatted(suTeamId));
        }
        String name = knownName != null ? knownName
                : matches.all().isEmpty() ? "Team " + suTeamId : matches.all().get(0).name();
        Side team = AnalysisRules.side(suTeamId, name, leagueName, group, row, played, matches.all(), reports,
                lineups(lineupKeys, loadedLineups), teamHistory, Map.of(), now);

        Side ownSide = null;
        Fixture nextMeeting = null;
        HeadToHead headToHead = null;
        List<CommonOpponent> commonOpponents = List.of();
        if (ownMatches != null) {
            Set<String> names = AnalysisRules.names(name, matches.all());
            Set<String> ownNames = AnalysisRules.names(own.name(), ownMatches.all());
            // swiss unihockey lists the matches between two teams only for a match of the two
            Integer meeting = meeting(ownMatches.all(), names, matches.all(), ownNames);
            SuStore.Loaded<List<SuEncounter>> loadedEncounters = meeting == null
                    ? new SuStore.Loaded<>(Map.of(), Map.of(), Set.of(), true)
                    : store.load(Map.of("encounters:" + meeting, () -> source.encounters(meeting)), ENCOUNTERS,
                    value -> ENCOUNTERS_FRESH);
            complete &= loadedEncounters.complete();
            List<SuEncounter> encounters = loadedEncounters.value() == null ? List.of() : loadedEncounters.value();

            ownSide = AnalysisRules.side(own.suTeamId(), own.name(), own.league(), own.group(), own.row(), ownPlayed,
                    ownMatches.all(), reports, lineups(ownLineupKeys, loadedLineups),
                    history.values().getOrDefault("history:" + own.suTeamId(), List.of()), own.events(), now);
            nextMeeting = AnalysisRules.upcoming(ownMatches.all(), own.events(), now).stream()
                    .filter(f -> names.contains(LeagueRules.norm(f.opponent())))
                    .findFirst().orElse(null);
            headToHead = AnalysisRules.headToHead(encounters, ownMatches.all(), names);
            Map<String, Integer> ranks = new HashMap<>();
            own.table().forEach(r -> ranks.putIfAbsent(LeagueRules.norm(r.team()), r.rank()));
            Set<String> both = new HashSet<>(names);
            both.addAll(ownNames);
            commonOpponents = AnalysisRules.commonOpponents(team.results(), ownSide.results(), both, ranks);
        }
        return new TeamAnalysisDto(c.teamId(), c.teamName(),
                new Range(span.kind(), span.kind() == RangeKind.SEASON ? null : span.count(),
                        TimeSpan.seasonName(c.season())),
                loadedAt == null ? null : AnalysisRules.time(loadedAt), complete, comparable, team, ownSide,
                nextMeeting, headToHead, commonOpponents);
    }

    private Context context(CurrentUser user, UUID teamId) {
        Team team = Team.<Team>findByIdOptional(teamId)
                .orElseThrow(() -> DomainError.notFound("Dieses Team gibt es nicht."));
        Season season = Season.currentOrFail();
        boolean member = TeamMembership.count("person.id = ?1 and team.id = ?2 and season.id = ?3",
                user.personId(), team.id, season.id) > 0;
        if (!user.allTeams() && !member) {
            throw DomainError.forbidden();
        }
        String name = team.nameIn(season);
        int year = season.startDate.getYear();
        Integer suTeamId = team.suTeamIdIn(season);
        LeagueSnapshot snapshot = LeagueSnapshot.findById(team.id);
        if (suTeamId == null || snapshot == null || !season.id.equals(snapshot.seasonId)
                || snapshot.loadedAt == null) {
            return new Context(team.id, name, year, null);
        }
        List<SuStanding> table = read(snapshot.standings, STANDINGS);
        List<SuMatch> matches = read(snapshot.matches, MATCHES);
        int ownIndex = LeagueRules.ownRow(table, suTeamId, matches, name);
        SuStanding ownRow = ownIndex < 0 ? null : table.get(ownIndex);
        return new Context(team.id, name, year, new Own(suTeamId, ownRow != null ? ownRow.team()
                : ownName(matches, name), snapshot.league, snapshot.group, ownRow, table, matches,
                league.matchDays(team, matches)));
    }

    private static SuStanding row(List<SuStanding> table, int suTeamId) {
        return table.stream().filter(r -> Integer.valueOf(suTeamId).equals(r.suTeamId())).findFirst().orElse(null);
    }

    /**
     * The matches of a team: the ones of the current season and, as far as the time span needs them, the match
     * lists of the seasons before, the latest first. A season without matches ends the search.
     *
     * @param current the matches of the current season
     */
    private Matches matches(int suTeamId, String knownName, List<SuMatch> current, Span span, int season) {
        List<TeamMatch> all = new ArrayList<>(AnalysisRules.teamMatches(current, knownName));
        boolean complete = true;
        int loaded = 1;
        while (TimeSpan.earlierNeeded(span, TimeSpan.playedCount(all), loaded)) {
            int earlier = season - loaded;
            SuStore.Loaded<List<SuMatch>> list = store.load(
                    Map.of("matches:" + suTeamId + ":" + earlier, () -> source.matches(suTeamId, earlier)), MATCHES,
                    value -> EARLIER_SEASON_FRESH);
            complete &= list.complete();
            if (list.value() == null || list.value().isEmpty()) {
                break;
            }
            all.addAll(AnalysisRules.teamMatches(list.value(), knownName));
            loaded++;
        }
        return new Matches(all, complete);
    }

    /**
     * The own team as swiss unihockey writes it, if the table does not have it: the name that is in every match
     * ({@link SyncRules#ownTeam}), otherwise the name in the app.
     */
    private static String ownName(List<SuMatch> matches, String teamName) {
        String own = SyncRules.ownTeam(matches, teamName);
        for (SuMatch match : matches) {
            for (String written : List.of(match.homeTeam(), match.awayTeam())) {
                if (LeagueRules.norm(written).equals(own)) {
                    return written;
                }
            }
        }
        return teamName;
    }

    /**
     * Asks for the line-up of the team in each of the matches that has goals in the report, and says under which
     * key each one is kept: by match ID.
     */
    private Map<Integer, String> lineupKeys(List<TeamMatch> matches, Map<Integer, SuMatchReport> reports,
                                            Map<String, Supplier<SuLineup>> requests) {
        Map<Integer, String> keys = new HashMap<>();
        for (TeamMatch match : matches) {
            int id = match.match().suMatchId();
            SuMatchReport report = reports.get(id);
            if (report == null || report.goals().isEmpty()) {
                continue;
            }
            boolean home = match.home();
            String key = "lineup:" + id + ":" + (home ? "home" : "away");
            requests.putIfAbsent(key, () -> source.lineup(id, home));
            keys.put(id, key);
        }
        return keys;
    }

    private static Map<Integer, SuLineup> lineups(Map<Integer, String> keys, SuStore.Loaded<SuLineup> loaded) {
        Map<Integer, SuLineup> lineups = new HashMap<>();
        keys.forEach((id, key) -> {
            SuLineup lineup = loaded.values().get(key);
            if (lineup != null) {
                lineups.put(id, lineup);
            }
        });
        return lineups;
    }

    /**
     * A match of the two teams, played or not: the smallest match ID, so that the stored «Direktbegegnungen» are
     * found again. {@code null} if the two have no match in the loaded seasons.
     */
    private static Integer meeting(List<TeamMatch> ownMatches, Set<String> names, List<TeamMatch> matches,
                                   Set<String> ownNames) {
        TreeSet<Integer> ids = new TreeSet<>();
        ownMatches.stream().filter(m -> names.contains(LeagueRules.norm(m.opponent())))
                .forEach(m -> ids.add(m.match().suMatchId()));
        matches.stream().filter(m -> ownNames.contains(LeagueRules.norm(m.opponent())))
                .forEach(m -> ids.add(m.match().suMatchId()));
        return ids.isEmpty() ? null : ids.first();
    }

    private <T> List<T> read(String text, TypeReference<List<T>> type) {
        try {
            return json.readValue(text, type);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Stored league data not readable", e);
        }
    }
}
