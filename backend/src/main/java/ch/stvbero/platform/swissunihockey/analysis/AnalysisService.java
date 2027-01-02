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
import ch.stvbero.platform.swissunihockey.analysis.AnalysisMatches.Matches;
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
import ch.stvbero.platform.swissunihockey.store.FreshnessRules;
import ch.stvbero.platform.swissunihockey.store.MatchLists;
import ch.stvbero.platform.swissunihockey.store.Reports;
import ch.stvbero.platform.swissunihockey.store.SuStore;
import ch.stvbero.platform.swissunihockey.store.SuStore.Ask;
import ch.stvbero.platform.swissunihockey.store.SuStore.Loaded;
import ch.stvbero.platform.swissunihockey.store.SuStore.Visit;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * The team analysis (SUH-17): any team of swiss unihockey over a time span, on request side by side with the own
 * team.
 * <p>
 * The matches of the analysed team, the match lists of earlier seasons, the reports of the played matches of the time
 * span, the line-ups of the matches with goals (for the jersey numbers of the scorers), the earlier matches between two
 * teams and the earlier seasons are asked from swiss unihockey when the analysis is opened and kept in {@link SuStore}
 * until a match can have changed them ({@link FreshnessRules}). The own team and the table of its group come from the
 * league data last loaded (F-17); the table of another group is asked for. If swiss unihockey is not
 * reachable, the analysis shows what
 * is known and says that a part is missing (SUH-09).
 */
@ApplicationScoped
public class AnalysisService {

    private static final String UNKNOWN_TEAM = "swiss unihockey kennt kein Team mit der ID %d.";

    private static final TypeReference<List<SuStanding>> STANDINGS = new TypeReference<>() {
    };
    private static final TypeReference<List<SuMatch>> MATCHES = new TypeReference<>() {
    };
    private static final TypeReference<SuLeague> LEAGUE = new TypeReference<>() {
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
    MatchLists lists;

    @Inject
    Reports reportStore;

    @Inject
    LeagueService league;

    @Inject
    AnalysisMatches matchLists;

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
                       List<SuStanding> table, List<SuMatch> matches, Map<Integer, UUID> events, Instant loadedAt) {
    }

    /** @param season start year of the current season */
    private record Context(UUID teamId, String teamName, int season, Own own) {
    }

    /**
     * Everyone who may see the team (its members, coaches and admins), otherwise 403. 404 if the team does not
     * exist or swiss unihockey knows no team with this ID (it says so for table and matches, or has nothing at
     * all for it), 400 for a count out of range.
     *
     * @param kind    how the time span is given, or {@code null} for the last matches
     * @param count   how many matches or seasons, or {@code null} for the default
     * @param compare whether the own team is put next to the analysed one
     * @param cup     whether the cup matches count (E-201)
     */
    public TeamAnalysisDto get(CurrentUser user, UUID teamId, int suTeamId, RangeKind kind, Integer count,
                               boolean compare, boolean cup) {
        Span span = TimeSpan.span(kind, count);
        Context c = QuarkusTransaction.requiringNew().call(() -> context(user, teamId));
        Instant now = clock.now();
        Visit visit = Visit.page();
        Own own = c.own();
        boolean comparable = own != null && own.suTeamId() != suTeamId;

        // The analysed team: its matches of the current season and its row of the table. The own team and the teams
        // of its table are known from the league data, which the background keeps current (SUH-19)
        boolean itself = own != null && own.suTeamId() == suTeamId;
        Loaded<List<SuMatch>> list = itself ? Loaded.nothing() : lists.load(visit, List.of(suTeamId), c.season(),
                known -> FreshnessRules.listCurrent(known.value(), known.loadedAt(), now));
        boolean complete = list.complete();
        List<SuMatch> currentMatches = itself ? own.matches() : list.value() == null ? List.of() : list.value();
        Instant loadedAt = itself ? own.loadedAt() : list.loadedAt().get(MatchLists.key(suTeamId, c.season()));
        SuStanding row = own == null ? null : row(own.table(), suTeamId);
        String leagueName = row == null ? null : own.league();
        String group = row == null ? null : own.group();
        if (row == null) {
            // Nobody tells when the others of a foreign group play: its table once a day at most
            String key = "table:" + suTeamId + ":" + c.season();
            Loaded<SuLeague> table = store.load(visit, LEAGUE, Map.of(key, new Ask<>(
                    () -> source.league(suTeamId, c.season(), currentMatches),
                    known -> FreshnessRules.dailyCurrent(currentMatches, known.loadedAt(), now))));
            complete &= table.complete();
            if (table.value() != null) {
                row = row(table.value().table(), suTeamId);
                leagueName = table.value().league();
                group = table.value().group();
            } else if (!itself && !list.notFound().isEmpty() && !table.notFound().isEmpty()) {
                throw DomainError.notFound(UNKNOWN_TEAM.formatted(suTeamId));
            }
        }
        String knownName = row == null ? null : row.team();
        Matches matches = matchLists.load(visit, suTeamId, knownName, currentMatches, span, c.season(), cup);
        complete &= matches.complete();
        List<TeamMatch> played = TimeSpan.inSpan(matches.all(), span, c.season());

        // The own team over the same time span
        Matches ownMatches = compare && comparable
                ? matchLists.load(visit, own.suTeamId(), own.name(), own.matches(), span, c.season(), cup) : null;
        complete &= ownMatches == null || ownMatches.complete();
        List<TeamMatch> ownPlayed = ownMatches == null ? List.of()
                : TimeSpan.inSpan(ownMatches.all(), span, c.season());

        List<SuMatch> bothPlayed = Stream.of(played, ownPlayed).flatMap(List::stream).map(TeamMatch::match).toList();
        Reports.Found loadedReports = reportStore.load(visit, bothPlayed);
        Map<Integer, SuMatchReport> reports = loadedReports.reports();

        // Jersey numbers and full names of the scorers: the line-up of each team in its matches with goals
        Map<String, Ask<SuLineup>> lineupRequests = new LinkedHashMap<>();
        Map<Integer, String> lineupKeys = lineupKeys(played, reports, lineupRequests, now);
        Map<Integer, String> ownLineupKeys = lineupKeys(ownPlayed, reports, lineupRequests, now);
        SuStore.Loaded<SuLineup> loadedLineups = store.load(visit, LINEUP, lineupRequests);

        Map<String, Ask<List<SuSeasonRecord>>> historyRequests = new LinkedHashMap<>();
        historyRequests.put("history:" + suTeamId, historyOf(suTeamId, matches, now));
        if (ownMatches != null) {
            historyRequests.put("history:" + own.suTeamId(), historyOf(own.suTeamId(), ownMatches, now));
        }
        SuStore.Loaded<List<SuSeasonRecord>> history = store.load(visit, HISTORY, historyRequests);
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
                    ? Loaded.nothing()
                    : store.load(visit, ENCOUNTERS, Map.of("encounters:" + meeting, new Ask<>(
                    () -> source.encounters(meeting), known -> FreshnessRules.nothingPlayedSince(known.loadedAt(),
                    starts(ownMatches.all().stream().filter(m -> names.contains(LeagueRules.norm(m.opponent())))),
                    now))));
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
                        TimeSpan.seasonName(c.season()), cup),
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
                league.matchDays(team, matches), snapshot.loadedAt));
    }

    /** The seasons of a team: the rank of the current one only changes with its matches. */
    private Ask<List<SuSeasonRecord>> historyOf(int suTeamId, Matches matches, Instant now) {
        return new Ask<>(() -> source.history(suTeamId), known -> FreshnessRules.nothingPlayedSince(known.loadedAt(),
                starts(matches.all().stream()), now));
    }

    private static List<Instant> starts(Stream<TeamMatch> matches) {
        return matches.map(match -> match.match().startTime()).toList();
    }

    private static SuStanding row(List<SuStanding> table, int suTeamId) {
        return table.stream().filter(r -> Integer.valueOf(suTeamId).equals(r.suTeamId())).findFirst().orElse(null);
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
                                            Map<String, Ask<SuLineup>> requests, Instant now) {
        Map<Integer, String> keys = new HashMap<>();
        for (TeamMatch match : matches) {
            int id = match.match().suMatchId();
            SuMatchReport report = reports.get(id);
            if (report == null || report.goals().isEmpty()) {
                continue;
            }
            boolean home = match.home();
            String key = "lineup:" + id + ":" + (home ? "home" : "away");
            requests.putIfAbsent(key, new Ask<>(() -> source.lineup(id, home),
                    known -> known.value() != null && !known.value().players().isEmpty()
                            || FreshnessRules.emptyCurrent(known.loadedAt(), match.match().startTime(), now)));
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
