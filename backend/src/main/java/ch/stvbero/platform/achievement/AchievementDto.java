package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.person.PersonSummary;
import ch.stvbero.platform.core.team.TeamRole;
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
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Entry(Achievement achievement, AchievementScope scope, AchievementKind kind, Rarity rarity,
                        @Schema(description = "How many looks (name and icon) can be picked; the first is the default "
                                + "of active teams, the last the one of junior teams") int looks,
                        @Schema(description = "What it takes for each star, ascending; empty unless the kind is STARS")
                        List<Integer> stars,
                        @Schema(description = "The rarity of each star, like `stars`: all stars is always legendary "
                                + "(E-235). `rarity` is the one of the first star")
                        List<Rarity> starRarities,
                        @Schema(description = "The points each star gives, like `stars` (ERR-36)")
                        List<Integer> starPoints,
                        @Schema(description = "Shown only once it is earned") boolean secret,
                        @Schema(description = "Switched on unless a team or the club says otherwise") boolean enabledByDefault,
                        @Schema(description = "false: in the catalogue, but the platform cannot award it yet (ERR-23)")
                        boolean computed,
                        @Schema(description = "The points every award of it gives; below zero for a «Löli» (ERR-36). "
                                + "With stars: see `starPoints`")
                        int points,
                        @Schema(description = "The gadgets of the mascot it gives, at least one (ERR-61); the rare "
                                + "ones also a friend or an animation, one that counts one per star, a beaten "
                                + "opponent one at its first and another at its second win of a season") List<Gadget> items,
                        @Schema(description = "It wanders and stands on the shelf of trophies while it is held: the "
                                + "challenge trophies and the MVP (ERR-64)") boolean trophy,
                        @Schema(description = "The role in the team that can earn it; missing: every member "
                                + "(ERR-30)") TeamRole earnedBy) {

        static Entry of(Achievement a, List<MascotItem> items) {
            return new Entry(a, a.scope, a.kind, a.rarity, a.looks, a.stars(), a.starRarities(),
                    a.starRarities().stream().map(r -> r.points).toList(), a.secret(), a.enabledByDefault(),
                    a.computed(), a.points(), items.stream().map(Gadget::of).toList(), a.trophy(), a.earnedBy());
        }
    }

    /** A gadget an achievement gives, with what of the achievement it takes (ERR-61, ERR-35). */
    @Schema(name = "AchievementGadget")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Gadget(MascotItem item,
                         @Schema(description = "The star that gives it; missing: the first time it is earned")
                         Integer star,
                         @Schema(description = "The opponent whose beating gives it (BEATEN only)") String subject,
                         @Schema(description = "The season it can be won in, as the year the season begins in "
                                 + "(with `subject`)") Integer season,
                         @Schema(description = "The win of that season against the opponent that gives it: 1 or 2 "
                                 + "(with `subject`)") Integer win) {

        static Gadget of(MascotItem item) {
            OpponentRewards.Reward reward = item.opponent();
            return new Gadget(item, item.star, reward == null ? null : reward.opponent(),
                    reward == null ? null : reward.season(), reward == null ? null : reward.win());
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
     * @param season       the season of the wins against a beaten opponent, as the year it begins in: an opponent
     *                     has a banner per season (ERR-35); {@code null} for every other achievement
     * @param count        how often it was earned; for stars the number of stars, for a token the tokens she got;
     *                     for a beaten opponent the wins of that season
     * @param value        what counts towards the stars; for a token the tokens of the current season, which
     *                     decide who holds its trophy (ERR-46); {@code null} for other kinds
     * @param holding      holds it right now (a challenge trophy, or the title of the MVP), {@code null} for
     *                     what does not wander
     * @param held         how often the trophy came to her, {@code null} for what does not wander
     * @param days         the days she has had a challenge trophy in the current season, a day that has begun
     *                     counted (ERR-64); {@code null} for what is none
     * @param lastEarnedAt {@code null} if never
     * @param fresh        how many of these awards she has not looked at yet (ERR-54)
     */
    @Schema(name = "AchievementEarned")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Earned(Achievement achievement,
                         @Schema(description = "The beaten opponent (BEATEN only)") String subject,
                         @Schema(description = "The season of these wins, as the year it begins in: 2026 for "
                                 + "2026/27 (BEATEN only)") Integer season,
                         int count, Integer value, Boolean holding, Integer held, Integer days,
                         OffsetDateTime lastEarnedAt, int fresh) {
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
    public record TeamBoard(TeamRef team, boolean junior,
                            @Schema(description = "What the person is in the team: she sees the banners her "
                                    + "role can earn (ERR-30)") TeamRole role,
                            List<Setting> settings, List<Earned> earned,
                            List<OpponentTitle> opponents) {
    }

    @Schema(name = "MyAchievements")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Mine(@Schema(description = "Whose they are: the logged-in person, or somebody a coach or admin "
                               + "looks at (ERR-55)") PersonSummary person,
                       Series series,
                       @Schema(description = "Which looks and switches of the club apply to her") Audience audience,
                       @Schema(description = "What her achievements give in points (ERR-36)") int points,
                       @Schema(description = "What she dressed the mascot in; without it the mascot wears what "
                               + "belongs to her level (ERR-60)") MascotDto.Outfit outfit,
                       @Schema(description = "What the mascot wears by itself over that right now: the design of "
                               + "the MVP while she is one (ERR-66)") MascotDto.Outfit forced,
                       @Schema(description = "How her shelf of trophies is arranged (ERR-65)") MascotDto.Shelf shelf,
                       Board club, List<TeamBoard> teams) {
    }

    @Schema(name = "AchievementNewsKind")
    public enum NewsKind {
        ACHIEVEMENT, STAR, TROPHY, LEVEL_UP, LEVEL_DOWN,
        /** A missed week cost weeks of the way to the next level, not the level (ERR-12). */
        WEEKS_LOST,
        /** A coach gave or took points by hand (ERR-86). */
        POINTS
    }

    /** Something new to tell the person, until she has seen it (ERR-50). */
    @Schema(name = "AchievementNews")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record News(UUID id, NewsKind kind, Achievement achievement, UUID teamId, String subject,
                       @Schema(description = "The season of the win, as the year it begins in (BEATEN only)")
                       Integer season,
                       @Schema(description = "The star reached (STAR) or the level of the series (LEVEL_UP, LEVEL_DOWN, WEEKS_LOST)")
                       Integer level,
                       @Schema(description = "Look and own name that apply (ACHIEVEMENT, STAR, TROPHY)") Integer look,
                       @Schema(description = "The own name of the achievement; for POINTS what the coach wrote") String name,
                       OffsetDateTime earnedAt,
                       @Schema(description = "POINTS: given above zero, taken below zero") Integer points) {
    }

    @Schema(name = "AchievementNewsList")
    public record NewsList(@Schema(description = "false: the club has switched achievements off (ERR-01), or "
                                   + "she does not take part (ERR-78, ERR-79)")
                           boolean enabled,
                           @Schema(description = "How many achievements she earned and has not looked at yet: the "
                                   + "bubble on the tile (ERR-54)") int fresh,
                           List<News> news) {
    }

    @Schema(name = "AchievementSeenInput")
    public record SeenInput(@NotNull @Size(max = 200) @Schema(required = true) List<UUID> ids) {
    }

    @Schema(name = "TeamAchievementSettings")
    public record TeamSettings(TeamRef team,
                               @Schema(description = "false: the team takes no part in the achievements (ERR-78)")
                               boolean enabled,
                               boolean junior, List<Setting> settings, List<OpponentTitle> opponents) {
    }

    /** A team of the person and whether it takes part (ERR-78). */
    @Schema(name = "TeamParticipation")
    public record TeamParticipation(TeamRef team, boolean enabled) {
    }

    /** Whether the logged-in person takes part in the achievements (ERR-78, ERR-79). */
    @Schema(name = "AchievementParticipation")
    public record Participation(@Schema(description = "Whether the club uses achievements (ERR-01)") boolean club,
                                @Schema(description = "false: she has switched them off for herself (ERR-79)")
                                boolean mine,
                                @Schema(description = "The club uses them, she has not switched them off, and one "
                                        + "of her teams takes part (or she is in no team)") boolean takesPart,
                                List<TeamParticipation> teams) {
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
