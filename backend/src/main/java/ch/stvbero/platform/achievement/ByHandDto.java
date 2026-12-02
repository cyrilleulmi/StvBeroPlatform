package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.person.PersonSummary;
import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** Request and response types of what coaches do by hand (ERR-73 to ERR-75). */
public final class ByHandDto {

    private ByHandDto() {
    }

    /** An award a member has, as the coach sees it. */
    @Schema(name = "GivenAward")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Given(UUID id, Achievement achievement,
                        @Schema(description = "The team it was earned in; missing for what belongs to the club")
                        UUID teamId,
                        String subject, OffsetDateTime earnedAt,
                        @Schema(description = "A coach or admin gave it by hand") boolean byHand,
                        @Schema(description = "What the coach wrote when giving it") String note,
                        @Schema(description = "It can be taken back: not a star and not a challenge trophy")
                        boolean revocable) {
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
     * @param recent the newest of them
     * @param miss   the missed week that can be excused, {@code null} without one
     */
    @Schema(name = "TeamMemberAwards")
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Member(PersonSummary person,
                         @Schema(description = "false: she has switched the achievements off for herself, or the "
                                 + "team takes no part: nothing can be given to her (ERR-78, ERR-79)")
                         boolean takesPart,
                         int level, int points, int awards, OffsetDateTime lastEarnedAt,
                         List<Given> recent, Miss miss) {
    }

    @Schema(name = "GiveAwardInput")
    public record GiveInput(@NotNull @Schema(required = true) UUID personId,
                            @NotNull @Schema(required = true) Achievement achievement,
                            @Size(max = 200) String note) {
    }
}
