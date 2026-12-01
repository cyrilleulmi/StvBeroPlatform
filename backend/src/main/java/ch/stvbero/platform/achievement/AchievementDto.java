package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.person.PersonSummary;
import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** Request and response types of the achievements (ERR). */
public final class AchievementDto {

    private AchievementDto() {
    }

    /** What decides about an achievement; names, icons and descriptions are texts of the user interface. */
    @Schema(name = "AchievementCatalogueEntry")
    public record Entry(Achievement achievement, AchievementScope scope, AchievementKind kind, Rarity rarity,
                        @Schema(description = "How many looks (name and icon) can be picked; the first is the default "
                                + "of active teams, the last the one of junior teams") int looks,
                        @Schema(description = "What it takes for each star, ascending; empty unless the kind is STARS")
                        List<Integer> stars,
                        @Schema(description = "Shown only once it is earned") boolean secret,
                        @Schema(description = "Switched on unless a team or the club says otherwise") boolean enabledByDefault,
                        @Schema(description = "false: in the catalogue, but the platform cannot award it yet (ERR-23)")
                        boolean computed) {

        static Entry of(Achievement a) {
            return new Entry(a, a.scope, a.kind, a.rarity, a.looks, a.stars(), a.secret(), a.enabledByDefault(),
                    a.computed());
        }
    }

    /** What applies to an achievement in a team, or in the club for a kind of team (ERR-02, ERR-03). */
    @Schema(name = "AchievementSetting")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Setting(Achievement achievement, boolean enabled,
                          @Schema(description = "Index of the look that was picked") int look,
                          @Schema(description = "Own name instead of the one of the look; two forms as "
                                  + "«weiblich / männlich»") String name) {
    }

    @Schema(name = "AchievementSettingInput")
    public record SettingInput(@NotNull @Schema(required = true) Boolean enabled,
                               @NotNull @Min(0) @Schema(required = true) Integer look,
                               @Size(max = 60) @Schema(maxLength = 60) String name) {
    }

    /**
     * What a person has of an achievement.
     *
     * @param count        how often it was earned; for stars the number of stars
     * @param value        what counts towards the stars, {@code null} for other kinds
     * @param holding      holds the challenge trophy right now, {@code null} for other kinds
     * @param held         how often she got the trophy, {@code null} for other kinds
     * @param lastEarnedAt {@code null} if never
     */
    @Schema(name = "AchievementEarned")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Earned(Achievement achievement,
                         @Schema(description = "The beaten opponent (BEATEN only)") String subject,
                         int count, Integer value, Boolean holding, Integer held, OffsetDateTime lastEarnedAt) {
    }

    @Schema(name = "OpponentTitle")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OpponentTitle(String opponent,
                                @Schema(description = "Own name; without one the achievement is «<Gegner> besiegt»")
                                String title) {
    }

    @Schema(name = "OpponentTitleInput")
    public record OpponentTitleInput(@NotBlank @Size(max = 120) @Schema(required = true, maxLength = 120) String opponent,
                                     @Size(max = 60) @Schema(maxLength = 60) String title) {
    }

    @Schema(name = "AchievementTeam")
    public record TeamRef(UUID id, String name) {
    }

    /** The series of answering on time (ERR-10 to ERR-13). */
    @Schema(name = "AnswerSeries")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Series(int level,
                         @Schema(description = "On-time weeks since the level was reached") int weeks,
                         @Schema(description = "Weeks the next level takes; missing at the top") Integer weeksToNext,
                         @Schema(description = "Highest level ever reached; what lies above is secret") int best,
                         @Schema(description = "On-time weeks in total") int total) {
    }

    /** The achievements of a team (or of the club) as a person sees them. */
    @Schema(name = "AchievementBoard")
    public record Board(List<Setting> settings, List<Earned> earned) {
    }

    @Schema(name = "TeamAchievements")
    public record TeamBoard(TeamRef team, boolean junior, List<Setting> settings, List<Earned> earned,
                            List<OpponentTitle> opponents) {
    }

    @Schema(name = "MyAchievements")
    public record Mine(Series series,
                       @Schema(description = "Which looks and switches of the club apply to her") Audience audience,
                       Board club, List<TeamBoard> teams) {
    }

    @Schema(name = "AchievementNewsKind")
    public enum NewsKind {
        ACHIEVEMENT, STAR, TROPHY, LEVEL_UP, LEVEL_DOWN
    }

    /** Something new to tell the person, until she has seen it (ERR-50). */
    @Schema(name = "AchievementNews")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record News(UUID id, NewsKind kind, Achievement achievement, UUID teamId, String subject,
                       @Schema(description = "The star reached (STAR) or the level of the series (LEVEL_UP, LEVEL_DOWN)")
                       Integer level,
                       @Schema(description = "Look and own name that apply (ACHIEVEMENT, STAR, TROPHY)") Integer look,
                       String name, OffsetDateTime earnedAt) {
    }

    @Schema(name = "AchievementNewsList")
    public record NewsList(@Schema(description = "false: the club has switched achievements off (ERR-01)")
                           boolean enabled, List<News> news) {
    }

    @Schema(name = "AchievementSeenInput")
    public record SeenInput(@NotNull @Size(max = 200) @Schema(required = true) List<UUID> ids) {
    }

    @Schema(name = "TeamAchievementSettings")
    public record TeamSettings(TeamRef team, boolean junior, List<Setting> settings, List<OpponentTitle> opponents) {
    }

    @Schema(name = "ClubAchievementSettings")
    public record ClubSettings(Audience audience, List<Setting> settings) {
    }

    /** Everything coaches and admins can set (ERR-02 to ERR-04, ERR-35). */
    @Schema(name = "AchievementSettings")
    public record Settings(@Schema(description = "Whether the club uses achievements (ERR-01)") boolean enabled,
                           List<TeamSettings> teams, List<ClubSettings> club) {
    }

    @Schema(name = "AchievementsEnabledInput")
    public record EnabledInput(@NotNull @Schema(required = true) Boolean enabled) {
    }

    @Schema(name = "JuniorInput")
    public record JuniorInput(@NotNull @Schema(required = true) Boolean junior) {
    }

    @Schema(name = "VoteState")
    public enum VoteState {
        /** The match day is not over. */
        NOT_YET,
        OPEN,
        CLOSED
    }

    @Schema(name = "TokenGiven")
    public record TokenGiven(@NotNull @Schema(required = true) UUID personId,
                             @NotNull @Schema(required = true) Token token) {
    }

    @Schema(name = "VoteInput")
    public record VoteInput(@Schema(description = "The MVP, or nobody") UUID mvp,
                            @NotNull @Size(max = 3) @Schema(required = true) List<@Valid TokenGiven> tokens) {
    }

    @Schema(name = "VoteMine")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record VoteMine(UUID mvp, List<TokenGiven> tokens) {
    }

    /**
     * The vote after a match day (ERR-40 to ERR-45).
     *
     * @param mayVote    the person was at the match day and the vote is open
     * @param candidates the players who were there, without the person herself
     * @param mine       what she voted, {@code null} if nothing
     * @param voters     how many have voted
     * @param mvps       the MVP once the vote is closed; several with the same number of votes
     */
    @Schema(name = "MatchDayVote")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Vote(VoteState state, OffsetDateTime closesAt, boolean mayVote, List<PersonSummary> candidates,
                       VoteMine mine, int voters, List<PersonSummary> mvps) {
    }

    /** The MVP of the last match day of a team, to mark her in its lists (ERR-44). */
    @Schema(name = "TeamMvp")
    public record Mvp(UUID teamId, UUID eventId, PersonSummary person) {
    }
}
