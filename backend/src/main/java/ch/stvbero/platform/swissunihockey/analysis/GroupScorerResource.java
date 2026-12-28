package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.auth.AuthContext;
import ch.stvbero.platform.core.error.Problem;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

import java.util.UUID;

/** The scorers of the group of a team (SUH-18). */
@Path("/api/teams/{teamId}/league/scorers")
@Tag(name = "SwissUnihockey")
public class GroupScorerResource {

    @Inject
    AuthContext auth;

    @Inject
    GroupScorerService scorers;

    @GET
    @Produces(MediaType.APPLICATION_JSON)
    @Operation(operationId = "getLeagueScorers",
            summary = "Goals and assists of everyone in the group of a team, from the match reports (SUH-18)")
    @APIResponse(responseCode = "200", description = "Scorers; `linked: false` if the team is not linked",
            content = @Content(mediaType = MediaType.APPLICATION_JSON,
                    schema = @Schema(implementation = LeagueScorersDto.class)))
    @APIResponse(responseCode = "403", description = "Not a member of the team, not a coach or admin",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public LeagueScorersDto get(@PathParam("teamId") UUID teamId) {
        return scorers.get(auth.person(), teamId);
    }
}
