package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.auth.AuthContext;
import ch.stvbero.platform.core.error.Problem;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

import java.util.UUID;

/** Who takes part in the achievements (ERR-78, ERR-79), and the «Teamfoto» of those who do (ERR-80). */
@Path("/api/achievements")
@Tag(name = "Achievements")
@Produces(MediaType.APPLICATION_JSON)
public class ParticipationResource {

    @Inject
    AuthContext auth;

    @Inject
    Participation participation;

    @Inject
    MascotService mascot;

    @GET
    @Path("/participation")
    @Operation(operationId = "getAchievementParticipation",
            summary = "Whether the logged-in person takes part in the achievements, and which of her teams do (ERR-79)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = AchievementDto.Participation.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public AchievementDto.Participation get() {
        return participation.mine(auth.person());
    }

    @PUT
    @Path("/participation")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "setAchievementParticipation",
            summary = "The logged-in person switches the achievements on or off for herself (ERR-79)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = AchievementDto.Participation.class)))
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public AchievementDto.Participation set(@Valid @NotNull AchievementDto.EnabledInput input) {
        return participation.setMine(auth.person(), input.enabled());
    }

    @PUT
    @Path("/settings/teams/{teamId}/enabled")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "setTeamAchievementsEnabled",
            summary = "A team takes part in the achievements or not (ERR-78, coach or admin)")
    @APIResponse(responseCode = "204", description = "Saved")
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-03)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public Response setTeam(@PathParam("teamId") UUID teamId, @Valid @NotNull AchievementDto.EnabledInput input) {
        participation.setTeam(auth.person(), teamId, input.enabled());
        return Response.noContent().build();
    }

    @GET
    @Path("/teams/{teamId}/photo")
    @Operation(operationId = "getTeamPhoto",
            summary = "The «Teamfoto»: the mascot of every member of the team who takes part (ERR-80)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = MascotDto.TeamPhoto.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Neither a member of the team nor a coach or admin",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found, or the team or the person takes no part "
            + "(ERR-01, ERR-78, ERR-79)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public MascotDto.TeamPhoto photo(@PathParam("teamId") UUID teamId) {
        return mascot.photo(auth.person(), teamId);
    }
}
