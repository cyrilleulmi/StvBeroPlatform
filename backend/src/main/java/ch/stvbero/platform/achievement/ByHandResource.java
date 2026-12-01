package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.auth.AuthContext;
import ch.stvbero.platform.core.error.Problem;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.enums.SchemaType;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

import java.util.List;
import java.util.UUID;

/** What coaches and admins do with achievements by hand (ERR-73 to ERR-75). */
@Path("/api/achievements/by-hand")
@Tag(name = "Achievements")
@Produces(MediaType.APPLICATION_JSON)
public class ByHandResource {

    @Inject
    AuthContext auth;

    @Inject
    ByHandService byHand;

    @GET
    @Path("/teams/{teamId}")
    @Operation(operationId = "listTeamMemberAwards",
            summary = "The members of a team with their level, points and newest awards (ERR-73, coach or admin)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(type = SchemaType.ARRAY, implementation = ByHandDto.Member.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found, or achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public List<ByHandDto.Member> members(@PathParam("teamId") UUID teamId) {
        byHand.refresh(auth.person(), teamId);
        return byHand.members(auth.person(), teamId);
    }

    @POST
    @Path("/teams/{teamId}")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "giveAchievement",
            summary = "Give an achievement to a member of the team by hand (ERR-73, coach or admin)",
            description = """
                    Only what is earned once or again and again, and what the team (or the club, for her kind of
                    team) has switched on. Stars, challenge trophies and beaten opponents are counted: 422. An
                    achievement that is switched off, or one there is only once and that she has: 409.""")
    @APIResponse(responseCode = "200", description = "Given; the member with what she has now",
            content = @Content(mediaType = MediaType.APPLICATION_JSON,
                    schema = @Schema(implementation = ByHandDto.Member.class)))
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found, or achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "409", description = "Switched off, or she has it already (ERR-73)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "422", description = "Cannot be given by hand, or the person is not in the team (ERR-73)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public ByHandDto.Member give(@PathParam("teamId") UUID teamId, @Valid @NotNull ByHandDto.GiveInput input) {
        return byHand.give(auth.person(), teamId, input);
    }

    @DELETE
    @Path("/awards/{awardId}")
    @Operation(operationId = "revokeAward",
            summary = "Take an award back, given by hand or by the rules (ERR-74, coach or admin)",
            description = "It no longer counts for anything and is not given again for the same period. "
                    + "Taking back what was taken back changes nothing.")
    @APIResponse(responseCode = "204", description = "Taken back")
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found, or achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "409", description = "A star or a challenge trophy: counted, not taken back (ERR-74)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public Response revoke(@PathParam("awardId") UUID awardId) {
        byHand.revoke(auth.person(), awardId);
        return Response.noContent().build();
    }

    @POST
    @Path("/persons/{personId}/excuse")
    @Operation(operationId = "excuseMissedWeek",
            summary = "Excuse the last week with a missed deadline of a person (ERR-75, coach or admin)",
            description = "Her series is what it was before that week, plus the weeks on time since.")
    @APIResponse(responseCode = "204", description = "Excused")
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found, or achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "409", description = "No missed week that can be excused (ERR-75)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public Response excuse(@PathParam("personId") UUID personId) {
        byHand.excuse(auth.person(), personId);
        return Response.noContent().build();
    }
}
