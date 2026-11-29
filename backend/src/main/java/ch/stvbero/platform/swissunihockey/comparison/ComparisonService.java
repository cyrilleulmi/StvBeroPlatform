package ch.stvbero.platform.swissunihockey.comparison;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.team.Team;
import ch.stvbero.platform.core.team.TeamMembership;
import ch.stvbero.platform.swissunihockey.SuEncounter;
import ch.stvbero.platform.swissunihockey.SuLineup;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SuSeasonRecord;
import ch.stvbero.platform.swissunihockey.SuStanding;
import ch.stvbero.platform.swissunihockey.SwissUnihockeySource;
import ch.stvbero.platform.swissunihockey.SyncRules;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Fixture;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Side;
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
import java.time.LocalDate;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * The team comparison (SUH-17): the own team and one opponent of its league table side by side.
 * <p>
 * The table and the own matches come from the league data last loaded (F-17). The matches of the opponent, the
 * reports of the played matches of both, the line-ups of the matches with goals (for the jersey numbers of the
 * scorers), the earlier matches between the two and the earlier seasons are asked
 * from swiss unihockey when the comparison is opened and kept in {@link SuStore}: the first view of an opponent
 * takes a moment, the next ones do not. If swiss unihockey is not reachable, the comparison shows what is known
 * and says that a part is missing (SUH-09).
 */
@ApplicationScoped
public class ComparisonService {

    /** Results of the opponent arrive during a match day: asked again after three hours. */
    static final Duration MATCHES_FRESH = Duration.ofHours(3);

    /** A report with its goals does not change any more: kept for the season. */
    static final Duration REPORT_FRESH = Duration.ofDays(400);

    /** A report without goals may still be filled in. */
    static final Duration EMPTY_REPORT_FRESH = Duration.ofHours(12);

    static final Duration ENCOUNTERS_FRESH = Duration.ofHours(12);

    static final Duration HISTORY_FRESH = Duration.ofDays(7);

    private static final TypeReference<List<SuStanding>> STANDINGS = new TypeReference<>() {
    };
    private static final TypeReference<List<SuMatch>> MATCHES = new TypeReference<>() {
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

    /** What the league data last loaded says about the team and the opponent. */
    private record Context(UUID teamId, String teamName, int seasonYear, LocalDate seasonStart, LocalDate seasonEnd,
                           String league, String group, Instant loadedAt, int ownSuTeamId, SuStanding ownRow,
                           SuStanding opponentRow, String ownName, List<SuStanding> table, List<SuMatch> ownMatches,
                           Map<Integer, UUID> events) {
    }

    /**
     * Everyone who may see the team (its members, coaches and admins), otherwise 403. 409 if the team is not linked
     * or has no league data yet, 404 if the opponent is not another team of its league table.
     */
    public TeamComparisonDto get(CurrentUser user, UUID teamId, int opponentSuTeamId) {
        Context c = QuarkusTransaction.requiringNew().call(() -> context(user, teamId, opponentSuTeamId));
        Instant now = clock.now();
        int opponentId = opponentSuTeamId;
        String opponentName = c.opponentRow().team();

        SuStore.Loaded<List<SuMatch>> loadedMatches = store.load(
                Map.of("matches:" + opponentId + ":" + c.seasonYear(), () -> source.matches(opponentId, c.seasonYear())),
                MATCHES, value -> MATCHES_FRESH);
        List<SuMatch> opponentMatches = loadedMatches.values().values().stream().findFirst().orElse(List.of())
                .stream().filter(m -> SyncRules.inSeason(m.startTime(), c.seasonStart(), c.seasonEnd())).toList();

        Map<String, Supplier<SuMatchReport>> reportRequests = new LinkedHashMap<>();
        for (List<SuMatch> matches : List.of(c.ownMatches(), opponentMatches)) {
            for (SuMatch match : matches) {
                if (match.result() != null) {
                    int id = match.suMatchId();
                    reportRequests.putIfAbsent("report:" + id, () -> source.report(id));
                }
            }
        }
        SuStore.Loaded<SuMatchReport> loadedReports = store.load(reportRequests, REPORT,
                report -> report.goals().isEmpty() ? EMPTY_REPORT_FRESH : REPORT_FRESH);
        Map<Integer, SuMatchReport> reports = new HashMap<>();
        loadedReports.values().values().forEach(report -> reports.put(report.suMatchId(), report));

        // Jersey numbers and full names of the scorers: the line-up of each team in its matches with goals
        Map<String, Supplier<SuLineup>> lineupRequests = new LinkedHashMap<>();
        Map<Integer, String> ownLineupKeys = lineupKeys(c.ownMatches(), c.ownName(), reports, lineupRequests);
        Map<Integer, String> opponentLineupKeys = lineupKeys(opponentMatches, opponentName, reports, lineupRequests);
        SuStore.Loaded<SuLineup> loadedLineups = store.load(lineupRequests, LINEUP,
                lineup -> lineup.players().isEmpty() ? EMPTY_REPORT_FRESH : REPORT_FRESH);

        // swiss unihockey lists the matches between two teams only for a match of the two
        Integer meeting = meeting(c.ownMatches(), opponentMatches, c.ownName(), opponentName);
        SuStore.Loaded<List<SuEncounter>> loadedEncounters = meeting == null
                ? new SuStore.Loaded<>(Map.of(), true)
                : store.load(Map.of("encounters:" + meeting, () -> source.encounters(meeting)), ENCOUNTERS,
                value -> ENCOUNTERS_FRESH);
        List<SuEncounter> encounters = loadedEncounters.values().values().stream().findFirst().orElse(List.of());

        Map<String, Supplier<List<SuSeasonRecord>>> historyRequests = new LinkedHashMap<>();
        historyRequests.put("history:" + c.ownSuTeamId(), () -> source.history(c.ownSuTeamId()));
        historyRequests.put("history:" + opponentId, () -> source.history(opponentId));
        SuStore.Loaded<List<SuSeasonRecord>> history = store.load(historyRequests, HISTORY, value -> HISTORY_FRESH);

        Side own = ComparisonRules.side(c.ownSuTeamId(), c.ownName(), c.ownRow(), c.ownMatches(), reports,
                lineups(ownLineupKeys, loadedLineups),
                history.values().getOrDefault("history:" + c.ownSuTeamId(), List.of()), c.events(), now);
        Side opponent = ComparisonRules.side(opponentId, opponentName, c.opponentRow(), opponentMatches, reports,
                lineups(opponentLineupKeys, loadedLineups),
                history.values().getOrDefault("history:" + opponentId, List.of()), Map.of(), now);

        Map<String, Integer> ranks = new HashMap<>();
        c.table().forEach(row -> ranks.putIfAbsent(LeagueRules.norm(row.team()), row.rank()));
        Fixture nextMeeting = ComparisonRules.upcoming(c.ownMatches(), LeagueRules.norm(c.ownName()), c.events(),
                        now).stream()
                .filter(f -> LeagueRules.norm(f.opponent()).equals(LeagueRules.norm(opponentName)))
                .findFirst().orElse(null);
        return new TeamComparisonDto(c.teamId(), c.teamName(), c.league(), c.group(),
                ComparisonRules.time(c.loadedAt()),
                loadedMatches.complete() && loadedReports.complete() && loadedLineups.complete()
                        && loadedEncounters.complete() && history.complete(),
                own, opponent, nextMeeting,
                ComparisonRules.headToHead(encounters, c.ownMatches(), c.ownName(), opponentName),
                ComparisonRules.commonOpponents(own.results(), opponent.results(), c.ownName(), opponentName, ranks));
    }

    private Context context(CurrentUser user, UUID teamId, int opponentSuTeamId) {
        Team team = Team.<Team>findByIdOptional(teamId)
                .orElseThrow(() -> DomainError.notFound("Dieses Team gibt es nicht."));
        Season season = Season.currentOrFail();
        boolean member = TeamMembership.count("person.id = ?1 and team.id = ?2 and season.id = ?3",
                user.personId(), team.id, season.id) > 0;
        if (!user.allTeams() && !member) {
            throw DomainError.forbidden();
        }
        String name = team.nameIn(season);
        Integer suTeamId = team.suTeamIdIn(season);
        if (suTeamId == null) {
            throw DomainError.conflict("Nicht verknüpft",
                    "«" + name + "» ist nicht mit swiss unihockey verknüpft.", "SUH-02");
        }
        LeagueSnapshot snapshot = LeagueSnapshot.findById(team.id);
        if (snapshot == null || !season.id.equals(snapshot.seasonId) || snapshot.loadedAt == null) {
            throw DomainError.conflict("Noch keine Ligadaten",
                    "Für «" + name + "» sind noch keine Daten von swiss unihockey geladen.", "SUH-17");
        }
        List<SuStanding> table = read(snapshot.standings, STANDINGS);
        List<SuMatch> matches = read(snapshot.matches, MATCHES);
        int own = LeagueRules.ownRow(table, suTeamId, matches, name);
        SuStanding ownRow = own < 0 ? null : table.get(own);
        SuStanding opponentRow = table.stream()
                .filter(row -> Integer.valueOf(opponentSuTeamId).equals(row.suTeamId()) && row != ownRow
                        && opponentSuTeamId != suTeamId)
                .findFirst()
                .orElseThrow(() -> DomainError.notFound("Dieses Team ist nicht in der Tabelle von «" + name + "»."));
        return new Context(team.id, name, season.startDate.getYear(), season.startDate, season.endDate,
                snapshot.league, snapshot.group, snapshot.loadedAt, suTeamId, ownRow, opponentRow,
                ownRow != null ? ownRow.team() : ownName(matches, name), table, matches,
                league.matchDays(team, matches));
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
     * Asks for the line-up of {@code team} in each of its matches that has goals in the report, and says under
     * which key each one is kept: by match ID.
     */
    private Map<Integer, String> lineupKeys(List<SuMatch> matches, String team, Map<Integer, SuMatchReport> reports,
                                            Map<String, Supplier<SuLineup>> requests) {
        String name = LeagueRules.norm(team);
        Map<Integer, String> keys = new HashMap<>();
        for (SuMatch match : matches) {
            SuMatchReport report = reports.get(match.suMatchId());
            boolean home = LeagueRules.norm(match.homeTeam()).equals(name);
            if (report == null || report.goals().isEmpty()
                    || (!home && !LeagueRules.norm(match.awayTeam()).equals(name))) {
                continue;
            }
            int id = match.suMatchId();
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
     * found again. {@code null} if the two have no match in this season.
     */
    private static Integer meeting(List<SuMatch> ownMatches, List<SuMatch> opponentMatches, String ownName,
                                   String opponentName) {
        String own = LeagueRules.norm(ownName);
        String opponent = LeagueRules.norm(opponentName);
        TreeSet<Integer> ids = new TreeSet<>();
        for (List<SuMatch> matches : List.of(ownMatches, opponentMatches)) {
            for (SuMatch m : matches) {
                String home = LeagueRules.norm(m.homeTeam());
                String away = LeagueRules.norm(m.awayTeam());
                if ((home.equals(own) && away.equals(opponent)) || (home.equals(opponent) && away.equals(own))) {
                    ids.add(m.suMatchId());
                }
            }
        }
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
