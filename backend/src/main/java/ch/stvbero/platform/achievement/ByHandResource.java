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
import jakarta.ws.rs.QueryParam;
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

/** What coaches and admins see of a team and do with achievements by hand (ERR-73 to ERR-75, ERR-82 to ERR-84). */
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
            summary = "The members of a team with their level, points, what they have and their newest awards "
                    + "(ERR-73, ERR-82, coach or admin)")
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
            summary = "Give an achievement to a member of the team by hand (ERR-73, ERR-83, coach or admin)",
            description = """
                    Any achievement the team (or the club, for her kind of team) has switched on. Earned again and
                    again: one more. One that counts: its next star. A challenge trophy: she holds it until a coach
                    removes it; the trophy of a token follows the tokens. A beaten opponent needs `subject`: 422
                    without. An achievement that is switched off, one there is only once and that she has, all
                    stars, or a trophy she holds: 409.""")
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
    @APIResponse(responseCode = "409", description = "Switched off, or she has it already (ERR-73, ERR-83)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "422", description = "The opponent is missing, or the person is not in the team (ERR-73, ERR-83)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public ByHandDto.Member give(@PathParam("teamId") UUID teamId, @Valid @NotNull ByHandDto.GiveInput input) {
        return byHand.give(auth.person(), teamId, input);
    }

    @POST
    @Path("/teams/{teamId}/points")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "givePoints",
            summary = "Give or take points by hand, to a member or the whole team (ERR-86, coach or admin)",
            description = """
                    Above zero gives, below zero takes, 0 is 422. With `personId` to that member; without it to
                    every member of the team in the current season who takes part. They count for her points like
                    an award and are told by the banner. A member who does not take part, or a team that takes no
                    part: 409.""")
    @APIResponse(responseCode = "200", description = "Given; the members of the team with what they have now",
            content = @Content(mediaType = MediaType.APPLICATION_JSON,
                    schema = @Schema(type = SchemaType.ARRAY, implementation = ByHandDto.Member.class)))
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found, or achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "409", description = "She or the team takes no part (ERR-78, ERR-79)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "422", description = "No points, or the person is not in the team (ERR-86)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public List<ByHandDto.Member> givePoints(@PathParam("teamId") UUID teamId,
                                             @Valid @NotNull ByHandDto.PointsInput input) {
        return byHand.givePoints(auth.person(), teamId, input);
    }

    @DELETE
    @Path("/awards/{awardId}")
    @Operation(operationId = "revokeAward",
            summary = "Take an award back, given by hand or by the rules (ERR-74, coach or admin)",
            description = "It no longer counts for anything and is not given again for the same period. With a star "
                    + "go the stars above it; with the award of a challenge trophy she gives the trophy back. "
                    + "Taking back what was taken back changes nothing.")
    @APIResponse(responseCode = "204", description = "Taken back")
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found, or achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public Response revoke(@PathParam("awardId") UUID awardId) {
        byHand.revoke(auth.person(), awardId);
        return Response.noContent().build();
    }

    @DELETE
    @Path("/teams/{teamId}/persons/{personId}/achievements/{achievement}")
    @Operation(operationId = "removeNewestAward",
            summary = "Remove the newest award a member has of an achievement (ERR-84, coach or admin)",
            description = """
                    Of what is earned again and again one award, of one that counts the highest star, of a token a
                    token, of a challenge trophy the trophy she holds. `subject` picks the banner of one beaten
                    opponent. What is removed is not given again for the same period.""")
    @APIResponse(responseCode = "200", description = "Removed; the member with what she has now",
            content = @Content(mediaType = MediaType.APPLICATION_JSON,
                    schema = @Schema(implementation = ByHandDto.Member.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found, or achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "409", description = "She has nothing of it (ERR-84)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "422", description = "The person is not in the team (ERR-73)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public ByHandDto.Member remove(@PathParam("teamId") UUID teamId, @PathParam("personId") UUID personId,
                                   @PathParam("achievement") Achievement achievement,
                                   @QueryParam("subject") String subject) {
        return byHand.remove(auth.person(), teamId, personId, achievement, subject);
    }

    @POST
    @Path("/teams/{teamId}/persons/{personId}/achievements/{achievement}/reset")
    @Operation(operationId = "resetAchievement",
            summary = "Set an achievement of a member back to the start (ERR-84, coach or admin)",
            description = """
                    Everything she has of it is taken back. One that counts loses its stars and counts from zero:
                    what was counted until now no longer counts, and the stars can be earned again. Resetting what
                    she has nothing of changes nothing.""")
    @APIResponse(responseCode = "200", description = "Reset; the member with what she has now",
            content = @Content(mediaType = MediaType.APPLICATION_JSON,
                    schema = @Schema(implementation = ByHandDto.Member.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found, or achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "422", description = "The person is not in the team (ERR-73)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public ByHandDto.Member reset(@PathParam("teamId") UUID teamId, @PathParam("personId") UUID personId,
                                  @PathParam("achievement") Achievement achievement) {
        return byHand.reset(auth.person(), teamId, personId, achievement);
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
