package ch.stvbero.platform.swissunihockey.comparison;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * The own team and one opponent of its league table side by side, for preparing a match (SUH-17). Everything
 * comes from swiss unihockey: the table from the league data last loaded, the rest loaded when the comparison is
 * opened and kept for a while.
 *
 * @param loadedAt        «Stand» of the league table the comparison is based on
 * @param complete        {@code false} if swiss unihockey was not reachable for a part of the data (SUH-09)
 * @param nextMeeting     the next match between the two, or {@code null}
 * @param commonOpponents teams both have played in this season, in the order of the table
 */
@Schema(name = "TeamComparison")
public record TeamComparisonDto(UUID teamId, String teamName, String league, String group, OffsetDateTime loadedAt,
                                boolean complete, Side own, Side opponent,
                                @Schema(nullable = true) Fixture nextMeeting, HeadToHead headToHead,
                                List<CommonOpponent> commonOpponents) {

    /** Win, draw or loss from the view of the team the entry belongs to. */
    @Schema(name = "MatchOutcome")
    public enum Outcome {
        WIN, DRAW, LOSS
    }

    /**
     * One of the two teams.
     *
     * @param standing    its row of the league table, or {@code null}
     * @param total       all played matches of the season at swiss unihockey, cup included
     * @param form        the last five played matches, the latest first
     * @param streak      how many of the latest matches in a row ended the same way, or {@code null}
     * @param highestWin  the win with the largest margin, or {@code null}
     * @param highestLoss the loss with the largest margin, or {@code null}
     * @param results     all played matches of the season, the latest first
     * @param upcoming    the next five matches, the earliest first
     * @param reports     how many of the played matches have a report with goals; scorers, periods and first goals
     *                    only count these
     * @param scorers     who scored, most points first, at most ten
     * @param periods     goals per period, over all reports
     * @param history     the latest five seasons at swiss unihockey, the latest first
     */
    @Schema(name = "ComparisonSide")
    public record Side(int suTeamId, String name, @Schema(nullable = true) Standing standing, Balance total,
                       Balance home, Balance away, List<PlayedMatch> form, @Schema(nullable = true) Streak streak,
                       @Schema(nullable = true) PlayedMatch highestWin,
                       @Schema(nullable = true) PlayedMatch highestLoss, List<PlayedMatch> results,
                       List<Fixture> upcoming, Reports reports, List<Scorer> scorers, List<Period> periods,
                       FirstGoal firstGoal, Penalties penalties, List<SeasonRecord> history) {
    }

    @Schema(name = "ComparisonStanding")
    public record Standing(int rank, int matches, int wins, int draws, int losses, int goalsFor, int goalsAgainst,
                           int points) {
    }

    /** Matches, outcomes and goals of a set of played matches. */
    @Schema(name = "ComparisonBalance")
    public record Balance(int matches, int wins, int draws, int losses, int goalsFor, int goalsAgainst) {
    }

    /**
     * A played match from the view of one team.
     *
     * @param home whether that team was the home team
     */
    @Schema(name = "ComparisonMatch")
    public record PlayedMatch(int suMatchId, OffsetDateTime startTime, String opponent, boolean home, int goalsFor,
                              int goalsAgainst, Outcome outcome) {
    }

    /**
     * A match still to be played, from the view of one team.
     *
     * @param eventId the match day in the app, if the match belongs to one of the own team
     */
    @Schema(name = "ComparisonFixture")
    public record Fixture(int suMatchId, OffsetDateTime startTime, String opponent, boolean home, String hall,
                          @Schema(nullable = true) String location, @Schema(nullable = true) UUID eventId) {
    }

    @Schema(name = "ComparisonStreak")
    public record Streak(Outcome outcome, int length) {
    }

    /**
     * @param matches    played matches of the season
     * @param withReport of them with goals in the report
     */
    @Schema(name = "ComparisonReports")
    public record Reports(int matches, int withReport) {
    }

    /**
     * A scorer, named as in the reports («A. Muster»). Full name and jersey numbers come from the line-ups of the
     * matches and are missing if no line-up names her, or if two players of the team fit the name.
     *
     * @param fullName       first name and surname as in the line-ups, or {@code null}
     * @param number         the jersey number of her latest match, or {@code null}
     * @param earlierNumbers other numbers she wore in this season, the latest first; not empty means she changed
     * @param points         goals and assists
     * @param matches        matches with at least one point
     * @param recentGoals    goals in the last three matches with a report
     */
    @Schema(name = "ComparisonScorer")
    public record Scorer(String name, @Schema(nullable = true) String fullName,
                         @Schema(nullable = true) Integer number, List<Integer> earlierNumbers, int goals,
                         int assists, int points, int matches, int recentGoals) {
    }

    /** Goals scored and conceded in a period (1 = the first). */
    @Schema(name = "ComparisonPeriod")
    public record Period(int period, int goalsFor, int goalsAgainst) {
    }

    /**
     * Who scores first, over the matches with a report.
     *
     * @param scoredFirst       matches in which the team scored the first goal
     * @param wonScoringFirst   of them won
     * @param concededFirst     matches in which the opponent scored the first goal
     * @param wonConcedingFirst of them won
     */
    @Schema(name = "ComparisonFirstGoal")
    public record FirstGoal(int matches, int scoredFirst, int wonScoringFirst, int concededFirst,
                            int wonConcedingFirst) {
    }

    /**
     * Penalties, over the matches with a report.
     *
     * @param count          penalties against the team
     * @param minutes        their minutes
     * @param opponentCount  penalties against its opponents
     * @param opponentMinutes their minutes
     */
    @Schema(name = "ComparisonPenalties")
    public record Penalties(int matches, int count, int minutes, int opponentCount, int opponentMinutes) {
    }

    /** A season of a team at swiss unihockey; all texts as delivered. */
    @Schema(name = "ComparisonSeason")
    public record SeasonRecord(String season, @Schema(nullable = true) String league,
                               @Schema(nullable = true) String rank, @Schema(nullable = true) String playoff,
                               @Schema(nullable = true) String cup) {
    }

    /**
     * The matches between the two, over the seasons, from the view of the own team.
     *
     * @param matches the latest first
     */
    @Schema(name = "ComparisonHeadToHead")
    public record HeadToHead(Balance total, List<PlayedMatch> matches) {
    }

    /**
     * A team both have played in this season.
     *
     * @param rank     its rank in the league table, or {@code null} (cup)
     * @param own      the matches of the own team against it, the latest first
     * @param opponent the matches of the opponent against it, the latest first
     */
    @Schema(name = "ComparisonCommonOpponent")
    public record CommonOpponent(String team, @Schema(nullable = true) Integer rank, List<PlayedMatch> own,
                                 List<PlayedMatch> opponent) {
    }
}
