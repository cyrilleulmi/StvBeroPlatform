package ch.stvbero.platform.core.team;

import ch.stvbero.platform.core.person.PersonSummary;
import com.fasterxml.jackson.annotation.JsonInclude;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.util.List;
import java.util.UUID;

/**
 * Team with coaches and players. Coaches are never listed among the players (PTF-07). The minimums for the
 * warnings, the match day settings and who has never signed in only for coaches and admins (F-16, TML-02, LGN-10).
 */
@Schema(name = "TeamDetail")
public record TeamDetailDto(UUID id, String name, Integer suTeamId, TeamRole myTeamRole,
                            List<PersonSummary> coaches, Lineup lineup,
                            @JsonInclude(JsonInclude.Include.NON_NULL) WarningMinimums warningMinimums,
                            @JsonInclude(JsonInclude.Include.NON_NULL) MatchDaySettings matchDaySettings,
                            @JsonInclude(JsonInclude.Include.NON_NULL)
                            @Schema(description = "Only for coaches and admins: members who have never signed in (LGN-10)")
                            List<UUID> neverSignedIn,
                            @JsonInclude(JsonInclude.Include.NON_NULL)
                            @Schema(description = "Only for coaches and admins: members without an e-mail address, who cannot sign in (LGN-10)")
                            List<UUID> withoutEmail) {

    @Schema(name = "Lineup")
    public record Lineup(List<GroupWithPlayers> groups, List<PersonSummary> noLine) {
    }

    public record GroupWithPlayers(UUID id, GroupType type, String name, Integer sortOrder,
                                        List<PersonSummary> players) {
    }
}
