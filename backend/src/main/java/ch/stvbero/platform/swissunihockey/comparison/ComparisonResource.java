package ch.stvbero.platform.swissunihockey.comparison;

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

/** The team comparison with an opponent of the league table (SUH-17). */
@Path("/api/teams/{teamId}/league/comparison/{suTeamId}")
@Tag(name = "SwissUnihockey")
public class ComparisonResource {

    @Inject
    AuthContext auth;

    @Inject
    ComparisonService comparison;

    @GET
    @Produces(MediaType.APPLICATION_JSON)
    @Operation(operationId = "getTeamComparison",
            summary = "The own team and an opponent of its league table side by side, for preparing a match (SUH-17)")
    @APIResponse(responseCode = "200", description = "Team comparison",
            content = @Content(mediaType = MediaType.APPLICATION_JSON,
                    schema = @Schema(implementation = TeamComparisonDto.class)))
    @APIResponse(responseCode = "403", description = "Not a member of the team, not a coach or admin",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Team not found, or the opponent is not in its league table",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "409", description = "Not linked, or no league data loaded yet",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public TeamComparisonDto get(@PathParam("teamId") UUID teamId, @PathParam("suTeamId") int suTeamId) {
        return comparison.get(auth.person(), teamId, suTeamId);
    }
}
