package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.person.PersonSummary;
import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** Request and response types of what coaches see and do by hand (ERR-73 to ERR-75, ERR-82 to ERR-85). */
public final class ByHandDto {

    private ByHandDto() {
    }

    /** An award a member has, as the coach sees it. */
    @Schema(name = "GivenAward")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Given(UUID id, Achievement achievement,
                        @Schema(description = "The team it was earned in; missing for what belongs to the club")
                        UUID teamId,
                        String subject,
                        @Schema(description = "The star it is, for an achievement that counts") Integer level,
                        @Schema(description = "It tells of a challenge trophy that came to her") boolean trophy,
                        OffsetDateTime earnedAt,
                        @Schema(description = "A coach or admin gave it by hand") boolean byHand,
                        @Schema(description = "What the coach wrote when giving it") String note) {
    }

    /** The last week with a missed deadline that changed the series of a person and is not excused. */
    @Schema(name = "SeriesMiss")
    public record Miss(LocalDate week,
                       @Schema(description = "The level she had before that week") int levelBefore) {
    }

    /**
     * A member of a team with what she has: for a coach who wants to see that nobody comes off badly.
     *
     * @param awards how many awards she has in this team and for the club, without what was taken back
     * @param series her series of answering on time, missing if she takes no part
     * @param earned what she has of every achievement in this team and for the club, with what counts towards
     *               the next star (ERR-82)
     * @param recent the newest of her awards
     * @param gifts  the newest points a coach gave or took by hand (ERR-86)
     * @param lately what she got in the last four weeks, missing if she takes no part (ERR-85)
     * @param miss   the missed week that can be excused, {@code null} without one
     */
    @Schema(name = "TeamMemberAwards")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Member(PersonSummary person,
                         @Schema(description = "false: she has switched the achievements off for herself, or the "
                                 + "team takes no part: nothing can be given to her (ERR-78, ERR-79)")
                         boolean takesPart,
                         int level, AchievementDto.Series series, int points, int awards,
                         OffsetDateTime lastEarnedAt, List<AchievementDto.Earned> earned, List<Given> recent,
                         List<Gift> gifts, Lately lately, Miss miss) {
    }

    /** The awards of the last four weeks of a member, by achievement with the most frequent first (ERR-85). */
    @Schema(name = "AwardsLately")
    public record Lately(int awards,
                         @Schema(description = "How many of them a coach or admin gave by hand") int byHand,
                         List<LatelyOf> by) {
    }

    @Schema(name = "AwardsLatelyOf")
    public record LatelyOf(Achievement achievement, int count) {
    }

    /** Points a coach gave or took by hand (ERR-86). */
    @Schema(name = "PointGift")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Gift(UUID id,
                       @Schema(description = "Given: above zero; taken: below zero") int points,
                       String note, OffsetDateTime givenAt,
                       @Schema(description = "It went to the whole team") boolean team) {
    }

    @Schema(name = "PointGiftInput")
    public record PointsInput(@Schema(description = "Who gets them; missing: every member of the team who takes part")
                              UUID personId,
                              @NotNull @Min(-1000) @Max(1000)
                              @Schema(required = true, minimum = "-1000", maximum = "1000",
                                      description = "Above zero: given; below zero: taken; never 0")
                              Integer points,
                              @Size(max = 200) @Schema(maxLength = 200) String note) {
    }

    @Schema(name = "GiveAwardInput")
    public record GiveInput(@NotNull @Schema(required = true) UUID personId,
                            @NotNull @Schema(required = true) Achievement achievement,
                            @Size(max = 120) @Schema(maxLength = 120,
                                    description = "The beaten opponent: required for BEATEN, ignored otherwise")
                            String subject,
                            @Size(max = 200) @Schema(maxLength = 200) String note) {
    }
}
