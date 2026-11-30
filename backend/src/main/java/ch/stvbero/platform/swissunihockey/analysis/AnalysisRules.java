package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuEncounter;
import ch.stvbero.platform.swissunihockey.SuLineup;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SuSeasonRecord;
import ch.stvbero.platform.swissunihockey.SuStanding;
import ch.stvbero.platform.swissunihockey.SyncRules;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Balance;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.CommonOpponent;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Fixture;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.HeadToHead;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Outcome;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.PlayedMatch;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Reports;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.SeasonRecord;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Side;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Standing;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.Streak;
import ch.stvbero.platform.swissunihockey.league.LeagueRules;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What the team analysis works out from the matches of swiss unihockey (SUH-17): balance, form, the matches between
 * two teams and their common opponents; the time span is in {@link TimeSpan}, what comes from the match reports in
 * {@link ReportRules}. Without a database, so that unit tests can check it.
 * <p>
 * A team is found in a match by its name, as swiss unihockey writes it in the match list and the table
 * ({@link LeagueRules#norm}); the match list has no team IDs. The name is settled once per match list
 * ({@link #teamMatches}), because a team can have another name in an earlier season.
 */
public final class AnalysisRules {

    /** «Form»: the last five played matches. */
    public static final int FORM = 5;

    /** The next five matches of a team. */
    public static final int UPCOMING = 5;

    /** The latest five seasons of a team; swiss unihockey goes back more than twenty years. */
    public static final int SEASONS = 5;

    private static final Pattern RESULT = Pattern.compile("^(\\d+):(\\d+)$");

    private static final Pattern CUP = Pattern.compile("cup", Pattern.CASE_INSENSITIVE);

    private AnalysisRules() {
    }

    /**
     * Whether the competition of a match is a cup (E-201): «Mobiliar Ligacup Männer 1/64-Final 2026/27», «Mobiliar
     * Unihockey Cup …»; not «Herren KF 3. Liga Gruppe 6 Runde 1 2026/27». Unknown is no cup.
     */
    static boolean cup(String competition) {
        return competition != null && CUP.matcher(competition).find();
    }

    // ------------------------------------------------------------------ One team

    /**
     * A match of a team.
     *
     * @param home whether the team is the home team
     */
    public record TeamMatch(SuMatch match, boolean home) {

        /** The team as written in this match. */
        public String name() {
            return home ? match.homeTeam() : match.awayTeam();
        }

        public String opponent() {
            return home ? match.awayTeam() : match.homeTeam();
        }
    }

    /**
     * The matches of one match list of a team, with the side the team plays on. The team is the name that is in
     * every match of the list ({@link SyncRules#ownTeam}); {@code knownName} decides where that is not clear.
     * Matches without the team are left out.
     *
     * @param knownName the team as written in the table, or {@code null}
     */
    public static List<TeamMatch> teamMatches(List<SuMatch> matches, String knownName) {
        String team = SyncRules.ownTeam(matches, knownName);
        List<TeamMatch> own = new ArrayList<>();
        for (SuMatch m : matches) {
            boolean home = LeagueRules.norm(m.homeTeam()).equals(team);
            if (home || LeagueRules.norm(m.awayTeam()).equals(team)) {
                own.add(new TeamMatch(m, home));
            }
        }
        return own;
    }

    /**
     * @param played  the played matches of the time span, the latest first ({@link #inSpan})
     * @param all     every loaded match of the team, for the next matches
     * @param reports the reports of the played matches, by match ID
     * @param lineups the line-ups of this team in its matches, by match ID
     * @param events  match days in the app by match ID (only the own team has them)
     */
    public static Side side(int suTeamId, String name, String league, String group, SuStanding standing,
                            List<TeamMatch> played, List<TeamMatch> all, Map<Integer, SuMatchReport> reports,
                            Map<Integer, SuLineup> lineups, List<SuSeasonRecord> history, Map<Integer, UUID> events,
                            Instant now) {
        List<PlayedMatch> results = played.stream().map(AnalysisRules::played).toList();
        List<PlayedMatch> wins = results.stream().filter(m -> m.outcome() == Outcome.WIN).toList();
        List<PlayedMatch> losses = results.stream().filter(m -> m.outcome() == Outcome.LOSS).toList();
        Comparator<PlayedMatch> margin = Comparator.<PlayedMatch>comparingInt(
                m -> Math.abs(m.goalsFor() - m.goalsAgainst())).thenComparing(PlayedMatch::startTime);
        List<TeamMatch> earliestFirst = played.stream()
                .sorted(Comparator.comparing((TeamMatch m) -> m.match().startTime())
                        .thenComparing(m -> m.match().suMatchId()))
                .toList();
        List<TeamMatch> withReport = earliestFirst.stream()
                .filter(m -> reports.containsKey(m.match().suMatchId())
                        && !reports.get(m.match().suMatchId()).goals().isEmpty())
                .toList();
        // The line-ups of the team, the earliest first; one of another team is none of its own
        List<SuLineup> ownLineups = new ArrayList<>();
        for (TeamMatch m : earliestFirst) {
            SuLineup lineup = lineups.get(m.match().suMatchId());
            if (lineup != null && (lineup.team() == null
                    || LeagueRules.norm(lineup.team()).equals(LeagueRules.norm(m.name())))) {
                ownLineups.add(lineup);
            }
        }
        return new Side(suTeamId, name, league, group,
                standing == null ? null : new Standing(standing.rank(), standing.matches(), standing.wins(),
                        standing.draws(), standing.losses(), standing.goalsFor(), standing.goalsAgainst(),
                        standing.points()),
                balance(results),
                ofDay(played, all, 0),
                ofDay(played, all, 1),
                results.stream().limit(FORM).toList(),
                streak(results),
                wins.stream().max(margin).orElse(null),
                losses.stream().max(margin).orElse(null),
                results,
                upcoming(all, events, now).stream().limit(UPCOMING).toList(),
                new Reports(results.size(), withReport.size()),
                ReportRules.scorers(withReport, reports, ownLineups),
                ReportRules.periods(withReport, reports),
                ReportRules.firstGoal(withReport, reports),
                ReportRules.penalties(earliestFirst, reports),
                history.stream().limit(SEASONS)
                        .map(h -> new SeasonRecord(h.season(), h.league(), h.rank(), h.playoff(), h.cup())).toList());
    }

    /** A match from the view of its team; {@code null} without a result. */
    static PlayedMatch played(TeamMatch m) {
        return played(m.match().suMatchId(), m.match().startTime(), m.match().homeTeam(), m.match().awayTeam(),
                m.match().result(), LeagueRules.norm(m.name()));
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

    /**
     * The played matches that were the first ({@code index} 0) or the second (1) match of their team on a day with
     * more than one (E-201): the lower leagues play two matches on a match day. The order of a day comes from every
     * loaded match, so a time span that ends in the middle of a day still knows which one it has.
     */
    static Balance ofDay(List<TeamMatch> played, List<TeamMatch> all, int index) {
        Map<LocalDate, List<TeamMatch>> days = new HashMap<>();
        for (TeamMatch m : all) {
            days.computeIfAbsent(day(m), d -> new ArrayList<>()).add(m);
        }
        days.values().forEach(day -> day.sort(Comparator.comparing((TeamMatch m) -> m.match().startTime())
                .thenComparing(m -> m.match().suMatchId())));
        List<PlayedMatch> matches = new ArrayList<>();
        for (TeamMatch m : played) {
            List<TeamMatch> day = days.getOrDefault(day(m), List.of());
            if (day.size() > 1 && day.indexOf(m) == index) {
                matches.add(played(m));
            }
        }
        return balance(matches);
    }

    private static LocalDate day(TeamMatch m) {
        return LocalDate.ofInstant(m.match().startTime(), BackendClock.ZONE);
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
    public static List<Fixture> upcoming(List<TeamMatch> matches, Map<Integer, UUID> events, Instant now) {
        return matches.stream()
                .filter(m -> m.match().result() == null
                        && m.match().startTime().plus(SyncRules.MATCH_DURATION).isAfter(now))
                .sorted(Comparator.comparing((TeamMatch m) -> m.match().startTime())
                        .thenComparing(m -> m.match().suMatchId()))
                .map(m -> new Fixture(m.match().suMatchId(), time(m.match().startTime()), m.opponent(), m.home(),
                        m.match().hall(), m.match().location(), events.get(m.match().suMatchId())))
                .toList();
    }

    // ------------------------------------------------------------------ Two teams

    /** Every name a team has in its matches, normalised, with the name of the table. */
    public static Set<String> names(String name, List<TeamMatch> matches) {
        Set<String> names = new HashSet<>();
        if (name != null) {
            names.add(LeagueRules.norm(name));
        }
        matches.forEach(m -> names.add(LeagueRules.norm(m.name())));
        return names;
    }

    /**
     * The matches between the two from the view of the own team, the latest first: the «Direktbegegnungen» over the
     * seasons and the played matches of the own team against the other one, each match once. In a
     * «Direktbegegnung» the own team is the one that is not the other team.
     *
     * @param otherNames every name of the other team, normalised ({@link #names})
     */
    public static HeadToHead headToHead(List<SuEncounter> encounters, List<TeamMatch> ownMatches,
                                        Set<String> otherNames) {
        Map<Integer, PlayedMatch> matches = new LinkedHashMap<>();
        for (TeamMatch m : ownMatches) {
            PlayedMatch played = otherNames.contains(LeagueRules.norm(m.opponent())) ? played(m) : null;
            if (played != null) {
                matches.putIfAbsent(m.match().suMatchId(), played);
            }
        }
        for (SuEncounter e : encounters) {
            boolean otherHome = otherNames.contains(LeagueRules.norm(e.homeTeam()));
            if (!otherHome && !otherNames.contains(LeagueRules.norm(e.awayTeam()))) {
                continue;
            }
            PlayedMatch played = played(e.suMatchId(), e.startTime(), e.homeTeam(), e.awayTeam(), e.result(),
                    LeagueRules.norm(otherHome ? e.awayTeam() : e.homeTeam()));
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
     * Teams both have played in the time span, in the order of the table, teams outside of the table after them by
     * name.
     *
     * @param team    the played matches of the analysed team
     * @param own     the played matches of the own team
     * @param exclude every name of the two teams, normalised
     * @param ranks   rank by normalised team name
     */
    public static List<CommonOpponent> commonOpponents(List<PlayedMatch> team, List<PlayedMatch> own,
                                                       Set<String> exclude, Map<String, Integer> ranks) {
        Map<String, List<PlayedMatch>> teamBy = byOpponent(team);
        Map<String, List<PlayedMatch>> ownBy = byOpponent(own);
        List<CommonOpponent> common = new ArrayList<>();
        for (Map.Entry<String, List<PlayedMatch>> entry : ownBy.entrySet()) {
            String name = entry.getKey();
            if (!teamBy.containsKey(name) || exclude.contains(name)) {
                continue;
            }
            common.add(new CommonOpponent(entry.getValue().get(0).opponent(), ranks.get(name), teamBy.get(name),
                    entry.getValue()));
        }
        common.sort(Comparator.comparing((CommonOpponent c) -> c.rank() == null ? Integer.MAX_VALUE : c.rank())
                .thenComparing(CommonOpponent::name));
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
