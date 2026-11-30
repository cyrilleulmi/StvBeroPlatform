package ch.stvbero.platform.swissunihockey.analysis;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * A team of swiss unihockey analysed for preparing a match (SUH-17), on request side by side with the own team.
 * Everything comes from swiss unihockey, loaded when the analysis is opened and kept for a while.
 *
 * @param teamId          the own team the analysis is opened from
 * @param range           the time span the figures are worked out from
 * @param loadedAt        when the matches of the analysed team were loaded from swiss unihockey, or {@code null}
 * @param complete        {@code false} if swiss unihockey was not reachable for a part of the data (SUH-09)
 * @param comparable      whether the own team can be put next to the analysed one: it is linked, has league data
 *                        and is another team
 * @param team            the analysed team
 * @param own             the own team over the same time span, only if the comparison was asked for
 * @param nextMeeting     the next match between the two, only with the comparison
 * @param headToHead      the matches between the two over the seasons, only with the comparison
 * @param commonOpponents teams both have played in the time span, in the order of the table of the own team; empty
 *                        without the comparison
 */
@Schema(name = "TeamAnalysis")
public record TeamAnalysisDto(UUID teamId, String teamName, Range range,
                              @Schema(nullable = true) OffsetDateTime loadedAt, boolean complete,
                              boolean comparable, Side team, @Schema(nullable = true) Side own,
                              @Schema(nullable = true) Fixture nextMeeting,
                              @Schema(nullable = true) HeadToHead headToHead,
                              List<CommonOpponent> commonOpponents) {

    /** How the time span of an analysis is given. */
    @Schema(name = "AnalysisRangeKind")
    public enum RangeKind {
        /** The last {@code count} played matches. */
        MATCHES,
        /** The last {@code count} seasons, the current one included. */
        SEASONS,
        /** Only the current season. */
        SEASON
    }

    /**
     * The time span of an analysis. A season runs from 1 September to 31 August: matches before the start of the
     * championship (cup matches in summer) count for the season before.
     *
     * @param count  how many matches or seasons; {@code null} for {@link RangeKind#SEASON}
     * @param season the current season, e.g. «2026/27»
     * @param cup    whether the cup matches count; {@code false}: only the matches of the championship (E-201)
     */
    @Schema(name = "AnalysisRange")
    public record Range(RangeKind kind, @Schema(nullable = true) Integer count, String season, boolean cup) {
    }

    /** Win, draw or loss from the view of the team the entry belongs to. */
    @Schema(name = "MatchOutcome")
    public enum Outcome {
        WIN, DRAW, LOSS
    }

    /**
     * A team with its figures over the time span.
     *
     * @param league      its league in the current season, e.g. «Herren Kleinfeld 3. Liga», or {@code null}
     * @param group       its group, e.g. «Gruppe 12», or {@code null}
     * @param standing    its row of its league table, or {@code null}
     * @param total       all played matches of the time span at swiss unihockey, with or without the cup
     *                    ({@link Range#cup})
     * @param firstOfDay  the first matches of the days on which the team played more than one match (E-201)
     * @param secondOfDay the second matches of those days
     * @param form        the last five played matches of the time span, the latest first
     * @param streak      how many of the latest matches in a row ended the same way, or {@code null}
     * @param highestWin  the win with the largest margin, or {@code null}
     * @param highestLoss the loss with the largest margin, or {@code null}
     * @param results     all played matches of the time span, the latest first
     * @param upcoming    the next five matches, the earliest first; not limited by the time span
     * @param reports     how many of the played matches have a report with goals; scorers, periods and first goals
     *                    only count these
     * @param scorers     who scored, most points first, at most ten
     * @param periods     goals per period, over all reports
     * @param history     the latest five seasons at swiss unihockey, the latest first
     */
    @Schema(name = "AnalysisSide")
    public record Side(int suTeamId, String name, @Schema(nullable = true) String league,
                       @Schema(nullable = true) String group, @Schema(nullable = true) Standing standing,
                       Balance total, Balance firstOfDay, Balance secondOfDay,
                       List<PlayedMatch> form, @Schema(nullable = true) Streak streak,
                       @Schema(nullable = true) PlayedMatch highestWin,
                       @Schema(nullable = true) PlayedMatch highestLoss, List<PlayedMatch> results,
                       List<Fixture> upcoming, Reports reports, List<Scorer> scorers, List<Period> periods,
                       FirstGoal firstGoal, Penalties penalties, List<SeasonRecord> history) {
    }

    @Schema(name = "AnalysisStanding")
    public record Standing(int rank, int matches, int wins, int draws, int losses, int goalsFor, int goalsAgainst,
                           int points) {
    }

    /** Matches, outcomes and goals of a set of played matches. */
    @Schema(name = "AnalysisBalance")
    public record Balance(int matches, int wins, int draws, int losses, int goalsFor, int goalsAgainst) {
    }

    /**
     * A played match from the view of one team.
     *
     * @param home whether that team was the home team
     */
    @Schema(name = "AnalysisMatch")
    public record PlayedMatch(int suMatchId, OffsetDateTime startTime, String opponent, boolean home, int goalsFor,
                              int goalsAgainst, Outcome outcome) {
    }

    /**
     * A match still to be played, from the view of one team.
     *
     * @param eventId the match day in the app, if the match belongs to one of the own team
     */
    @Schema(name = "AnalysisFixture")
    public record Fixture(int suMatchId, OffsetDateTime startTime, String opponent, boolean home, String hall,
                          @Schema(nullable = true) String location, @Schema(nullable = true) UUID eventId) {
    }

    @Schema(name = "AnalysisStreak")
    public record Streak(Outcome outcome, int length) {
    }

    /**
     * @param matches    played matches of the time span
     * @param withReport of them with goals in the report
     */
    @Schema(name = "AnalysisReports")
    public record Reports(int matches, int withReport) {
    }

    /**
     * A scorer, named as in the reports («A. Muster»). Full name and jersey numbers come from the line-ups of the
     * matches and are missing if no line-up names her, or if two players of the team fit the name.
     *
     * @param fullName       first name and surname as in the line-ups, or {@code null}
     * @param number         the jersey number of her latest match, or {@code null}
     * @param earlierNumbers other numbers she wore in the time span, the latest first; not empty means she changed
     * @param points         goals and assists
     * @param matches        matches with at least one point
     * @param played         in how many of the matches with a report she played: she was in the line-up or has a
     *                       point; {@code null} if the line-ups do not name her (E-201)
     */
    @Schema(name = "AnalysisScorer")
    public record Scorer(String name, @Schema(nullable = true) String fullName,
                         @Schema(nullable = true) Integer number, List<Integer> earlierNumbers, int goals,
                         int assists, int points, int matches, @Schema(nullable = true) Integer played) {
    }

    /**
     * Goals scored and conceded in a period (1 = the first).
     *
     * @param matches how many matches with a report had this period: a third one mostly only the cup matches (E-201)
     */
    @Schema(name = "AnalysisPeriod")
    public record Period(int period, int goalsFor, int goalsAgainst, int matches) {
    }

    /**
     * Who scores first and who comes back, over the matches with a report.
     *
     * @param scoredFirst       matches in which the team scored the first goal
     * @param wonScoringFirst   of them won
     * @param concededFirst     matches in which the opponent scored the first goal
     * @param wonConcedingFirst of them won
     * @param trailed           matches in which the team was behind at some time
     * @param wonTrailing       of them won
     */
    @Schema(name = "AnalysisFirstGoal")
    public record FirstGoal(int matches, int scoredFirst, int wonScoringFirst, int concededFirst,
                            int wonConcedingFirst, int trailed, int wonTrailing) {
    }

    /**
     * Penalties, over the matches with a report.
     *
     * @param count          penalties against the team
     * @param minutes        their minutes
     * @param opponentCount  penalties against its opponents
     * @param opponentMinutes their minutes
     */
    @Schema(name = "AnalysisPenalties")
    public record Penalties(int matches, int count, int minutes, int opponentCount, int opponentMinutes) {
    }

    /** A season of a team at swiss unihockey; all texts as delivered. */
    @Schema(name = "AnalysisSeason")
    public record SeasonRecord(String season, @Schema(nullable = true) String league,
                               @Schema(nullable = true) String rank, @Schema(nullable = true) String playoff,
                               @Schema(nullable = true) String cup) {
    }

    /**
     * The matches between the two, over the seasons, from the view of the own team.
     *
     * @param matches the latest first
     */
    @Schema(name = "AnalysisHeadToHead")
    public record HeadToHead(Balance total, List<PlayedMatch> matches) {
    }

    /**
     * A team both have played in the time span.
     *
     * @param rank its rank in the league table of the own team, or {@code null}
     * @param team the matches of the analysed team against it, the latest first
     * @param own  the matches of the own team against it, the latest first
     */
    @Schema(name = "AnalysisCommonOpponent")
    public record CommonOpponent(String name, @Schema(nullable = true) Integer rank, List<PlayedMatch> team,
                                 List<PlayedMatch> own) {
    }
}
