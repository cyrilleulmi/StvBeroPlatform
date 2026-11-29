package ch.stvbero.platform.swissunihockey.comparison;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuEncounter;
import ch.stvbero.platform.swissunihockey.SuLineup;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SuSeasonRecord;
import ch.stvbero.platform.swissunihockey.SuStanding;
import ch.stvbero.platform.swissunihockey.SyncRules;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.CommonOpponent;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Fixture;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.HeadToHead;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Outcome;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.PlayedMatch;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Balance;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Reports;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.SeasonRecord;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Side;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Standing;
import ch.stvbero.platform.swissunihockey.comparison.TeamComparisonDto.Streak;
import ch.stvbero.platform.swissunihockey.league.LeagueRules;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What the team comparison works out from the matches of swiss unihockey (SUH-17): balance, form, the matches
 * between the two and their common opponents; what comes from the match reports is in {@link ReportRules}. Without
 * a database, so that unit tests can check it.
 * <p>
 * A team is found in a match by its name, as swiss unihockey writes it in the match list and the table
 * ({@link LeagueRules#norm}); the match list has no team IDs.
 */
public final class ComparisonRules {

    /** «Form»: the last five played matches. */
    public static final int FORM = 5;

    /** The next five matches of a team. */
    public static final int UPCOMING = 5;

    /** The latest five seasons of a team; swiss unihockey goes back more than twenty years. */
    public static final int SEASONS = 5;

    private static final Pattern RESULT = Pattern.compile("^(\\d+):(\\d+)$");

    private ComparisonRules() {
    }

    // ------------------------------------------------------------------ One team

    /**
     * @param name    the team as in its matches
     * @param matches the matches of the team in the season
     * @param reports the reports of the played matches, by match ID
     * @param lineups the line-ups of this team in its matches, by match ID
     * @param events  match days in the app by match ID (only the own team has them)
     */
    public static Side side(int suTeamId, String name, SuStanding standing, List<SuMatch> matches,
                            Map<Integer, SuMatchReport> reports, Map<Integer, SuLineup> lineups,
                            List<SuSeasonRecord> history, Map<Integer, UUID> events, Instant now) {
        String team = LeagueRules.norm(name);
        List<PlayedMatch> results = played(matches, team);
        List<PlayedMatch> wins = results.stream().filter(m -> m.outcome() == Outcome.WIN).toList();
        List<PlayedMatch> losses = results.stream().filter(m -> m.outcome() == Outcome.LOSS).toList();
        Comparator<PlayedMatch> margin = Comparator.<PlayedMatch>comparingInt(
                m -> Math.abs(m.goalsFor() - m.goalsAgainst())).thenComparing(PlayedMatch::startTime);
        List<SuMatch> withReport = matches.stream()
                .filter(m -> reports.containsKey(m.suMatchId()) && !reports.get(m.suMatchId()).goals().isEmpty()
                        && plays(m, team))
                .sorted(Comparator.comparing(SuMatch::startTime).thenComparing(SuMatch::suMatchId))
                .toList();
        // The line-ups of the team, the earliest first; one of another team is none of its own
        List<SuLineup> ownLineups = matches.stream()
                .sorted(Comparator.comparing(SuMatch::startTime).thenComparing(SuMatch::suMatchId))
                .map(m -> lineups.get(m.suMatchId()))
                .filter(l -> l != null && (l.team() == null || LeagueRules.norm(l.team()).equals(team)))
                .toList();
        return new Side(suTeamId, name,
                standing == null ? null : new Standing(standing.rank(), standing.matches(), standing.wins(),
                        standing.draws(), standing.losses(), standing.goalsFor(), standing.goalsAgainst(),
                        standing.points()),
                balance(results),
                balance(results.stream().filter(PlayedMatch::home).toList()),
                balance(results.stream().filter(m -> !m.home()).toList()),
                results.stream().limit(FORM).toList(),
                streak(results),
                wins.stream().max(margin).orElse(null),
                losses.stream().max(margin).orElse(null),
                results,
                upcoming(matches, team, events, now).stream().limit(UPCOMING).toList(),
                new Reports(results.size(), withReport.size()),
                ReportRules.scorers(withReport, reports, team, ownLineups),
                ReportRules.periods(withReport, reports, team),
                ReportRules.firstGoal(withReport, reports, team),
                ReportRules.penalties(matches, reports, team),
                history.stream().limit(SEASONS)
                        .map(h -> new SeasonRecord(h.season(), h.league(), h.rank(), h.playoff(), h.cup())).toList());
    }

    static boolean plays(SuMatch match, String team) {
        return LeagueRules.norm(match.homeTeam()).equals(team) || LeagueRules.norm(match.awayTeam()).equals(team);
    }

    /** The played matches of a team, the latest first. */
    static List<PlayedMatch> played(List<SuMatch> matches, String team) {
        List<PlayedMatch> played = new ArrayList<>();
        for (SuMatch m : matches) {
            PlayedMatch match = played(m.suMatchId(), m.startTime(), m.homeTeam(), m.awayTeam(), m.result(), team);
            if (match != null) {
                played.add(match);
            }
        }
        played.sort(Comparator.comparing(PlayedMatch::startTime).reversed()
                .thenComparing(Comparator.comparing(PlayedMatch::suMatchId).reversed()));
        return played;
    }

    /** A match from the view of {@code team}; {@code null} without a result or if the team did not play in it. */
    static PlayedMatch played(int suMatchId, Instant startTime, String homeTeam, String awayTeam, String result,
                              String team) {
        Matcher goals = RESULT.matcher(result == null ? "" : result);
        boolean home = LeagueRules.norm(homeTeam).equals(team);
        if (!goals.matches() || (!home && !LeagueRules.norm(awayTeam).equals(team))) {
            return null;
        }
        int goalsFor = Integer.parseInt(goals.group(home ? 1 : 2));
        int goalsAgainst = Integer.parseInt(goals.group(home ? 2 : 1));
        return new PlayedMatch(suMatchId, time(startTime), home ? awayTeam : homeTeam, home, goalsFor, goalsAgainst,
                goalsFor > goalsAgainst ? Outcome.WIN : goalsFor < goalsAgainst ? Outcome.LOSS : Outcome.DRAW);
    }

    static Balance balance(List<PlayedMatch> matches) {
        int wins = 0;
        int draws = 0;
        int losses = 0;
        int goalsFor = 0;
        int goalsAgainst = 0;
        for (PlayedMatch m : matches) {
            switch (m.outcome()) {
                case WIN -> wins++;
                case DRAW -> draws++;
                case LOSS -> losses++;
            }
            goalsFor += m.goalsFor();
            goalsAgainst += m.goalsAgainst();
        }
        return new Balance(matches.size(), wins, draws, losses, goalsFor, goalsAgainst);
    }

    /** How many of the latest matches in a row ended the same way. */
    static Streak streak(List<PlayedMatch> latestFirst) {
        if (latestFirst.isEmpty()) {
            return null;
        }
        Outcome outcome = latestFirst.get(0).outcome();
        int length = 0;
        for (PlayedMatch m : latestFirst) {
            if (m.outcome() != outcome) {
                break;
            }
            length++;
        }
        return new Streak(outcome, length);
    }

    /** Matches without a result that have not ended yet, the earliest first. */
    public static List<Fixture> upcoming(List<SuMatch> matches, String team, Map<Integer, UUID> events, Instant now) {
        return matches.stream()
                .filter(m -> m.result() == null && m.startTime().plus(SyncRules.MATCH_DURATION).isAfter(now)
                        && plays(m, team))
                .sorted(Comparator.comparing(SuMatch::startTime).thenComparing(SuMatch::suMatchId))
                .map(m -> {
                    boolean home = LeagueRules.norm(m.homeTeam()).equals(team);
                    return new Fixture(m.suMatchId(), time(m.startTime()), home ? m.awayTeam() : m.homeTeam(), home,
                            m.hall(), m.location(), events.get(m.suMatchId()));
                })
                .toList();
    }

    // ------------------------------------------------------------------ The two teams

    /**
     * The matches between the two from the view of the own team, the latest first: the «Direktbegegnungen» over the
     * seasons and the played matches of this season, each match once. The own team is the one that is not the
     * opponent: its name can have changed over the seasons.
     */
    public static HeadToHead headToHead(List<SuEncounter> encounters, List<SuMatch> ownMatches, String ownName,
                                        String opponentName) {
        String own = LeagueRules.norm(ownName);
        String opponent = LeagueRules.norm(opponentName);
        Map<Integer, PlayedMatch> matches = new LinkedHashMap<>();
        for (SuMatch m : ownMatches) {
            if (plays(m, opponent)) {
                PlayedMatch played = played(m.suMatchId(), m.startTime(), m.homeTeam(), m.awayTeam(), m.result(), own);
                if (played != null) {
                    matches.put(m.suMatchId(), played);
                }
            }
        }
        for (SuEncounter e : encounters) {
            boolean opponentHome = LeagueRules.norm(e.homeTeam()).equals(opponent);
            if (!opponentHome && !LeagueRules.norm(e.awayTeam()).equals(opponent)) {
                continue;
            }
            PlayedMatch played = played(e.suMatchId(), e.startTime(), e.homeTeam(), e.awayTeam(), e.result(),
                    LeagueRules.norm(opponentHome ? e.awayTeam() : e.homeTeam()));
            if (played != null) {
                matches.putIfAbsent(e.suMatchId(), played);
            }
        }
        List<PlayedMatch> latestFirst = matches.values().stream()
                .sorted(Comparator.comparing(PlayedMatch::startTime).reversed()
                        .thenComparing(Comparator.comparing(PlayedMatch::suMatchId).reversed()))
                .toList();
        return new HeadToHead(balance(latestFirst), latestFirst);
    }

    /**
     * Teams both have played in this season, in the order of the table, teams outside of the table (cup) after
     * them by name.
     *
     * @param ranks rank by normalised team name
     */
    public static List<CommonOpponent> commonOpponents(List<PlayedMatch> own, List<PlayedMatch> opponent,
                                                       String ownName, String opponentName,
                                                       Map<String, Integer> ranks) {
        Map<String, List<PlayedMatch>> ownBy = byOpponent(own);
        Map<String, List<PlayedMatch>> opponentBy = byOpponent(opponent);
        List<CommonOpponent> common = new ArrayList<>();
        for (Map.Entry<String, List<PlayedMatch>> entry : ownBy.entrySet()) {
            String team = entry.getKey();
            if (!opponentBy.containsKey(team) || team.equals(LeagueRules.norm(ownName))
                    || team.equals(LeagueRules.norm(opponentName))) {
                continue;
            }
            common.add(new CommonOpponent(entry.getValue().get(0).opponent(), ranks.get(team), entry.getValue(),
                    opponentBy.get(team)));
        }
        common.sort(Comparator.comparing((CommonOpponent c) -> c.rank() == null ? Integer.MAX_VALUE : c.rank())
                .thenComparing(CommonOpponent::team));
        return common;
    }

    private static Map<String, List<PlayedMatch>> byOpponent(List<PlayedMatch> matches) {
        Map<String, List<PlayedMatch>> by = new LinkedHashMap<>();
        matches.forEach(m -> by.computeIfAbsent(LeagueRules.norm(m.opponent()), t -> new ArrayList<>()).add(m));
        return by;
    }

    static OffsetDateTime time(Instant instant) {
        return OffsetDateTime.ofInstant(instant, BackendClock.ZONE);
    }
}
