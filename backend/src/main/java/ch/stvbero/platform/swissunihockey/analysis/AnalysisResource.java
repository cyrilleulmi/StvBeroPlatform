package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.auth.AuthContext;
import ch.stvbero.platform.core.error.Problem;
import ch.stvbero.platform.swissunihockey.analysis.TeamAnalysisDto.RangeKind;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.QueryParam;
import org.eclipse.microprofile.openapi.annotations.parameters.Parameter;
import jakarta.ws.rs.core.MediaType;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

import java.util.UUID;

/** The analysis of a team of swiss unihockey, on request compared with the own team (SUH-17). */
@Path("/api/teams/{teamId}/analysis/{suTeamId}")
@Tag(name = "SwissUnihockey")
public class AnalysisResource {

    @Inject
    AuthContext auth;

    @Inject
    AnalysisService analysis;

    @GET
    @Produces(MediaType.APPLICATION_JSON)
    @Operation(operationId = "getTeamAnalysis",
            summary = "A team of swiss unihockey over a time span, on request next to the own team (SUH-17)")
    @APIResponse(responseCode = "200", description = "Team analysis",
            content = @Content(mediaType = MediaType.APPLICATION_JSON,
                    schema = @Schema(implementation = TeamAnalysisDto.class)))
    @APIResponse(responseCode = "400", description = "Count out of range",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Not a member of the team, not a coach or admin",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Team not found, or swiss unihockey knows no team with this ID",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public TeamAnalysisDto get(@PathParam("teamId") UUID teamId, @PathParam("suTeamId") int suTeamId,
                               @QueryParam("range") RangeKind range, @QueryParam("count") Integer count,
                               @QueryParam("compare") boolean compare,
                               @Parameter(description = "false: without the cup matches (E-201)")
                               @QueryParam("cup") @DefaultValue("true") boolean cup) {
        return analysis.get(auth.person(), teamId, suTeamId, range, count, compare, cup);
    }
}
