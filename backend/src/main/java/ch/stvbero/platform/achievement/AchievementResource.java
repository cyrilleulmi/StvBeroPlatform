package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.auth.AuthContext;
import ch.stvbero.platform.core.error.Problem;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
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

/** Achievements (ERR): what a person has, what is new, and what teams and the club set. */
@Path("/api/achievements")
@Tag(name = "Achievements")
@Produces(MediaType.APPLICATION_JSON)
public class AchievementResource {

    @Inject
    AuthContext auth;

    @Inject
    AchievementService achievements;

    @Inject
    AchievementSettings settings;

    @Inject
    AchievementClub club;

    @Inject
    VoteService votes;

    @Inject
    MascotService mascot;

    @GET
    @Path("/catalogue")
    @Operation(operationId = "getAchievementCatalogue",
            summary = "Every achievement with what decides about it (ERR-20); names and icons are texts of the frontend")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(type = SchemaType.ARRAY, implementation = AchievementDto.Entry.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public List<AchievementDto.Entry> catalogue() {
        auth.person();
        return achievements.catalogue();
    }

    @GET
    @Path("/me")
    @Operation(operationId = "getMyAchievements",
            summary = "The series and the achievements of the logged-in person, brought up to date (ERR-07, ERR-50)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = AchievementDto.Mine.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public AchievementDto.Mine mine() {
        return achievements.mine(auth.person());
    }

    @GET
    @Path("/persons/{personId}")
    @Operation(operationId = "getPersonAchievements",
            summary = "The series and the achievements of a person, brought up to date: for coaches and admins, and for the person herself (ERR-55)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = AchievementDto.Mine.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found, or achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public AchievementDto.Mine person(@PathParam("personId") UUID personId) {
        return achievements.of(auth.person(), personId);
    }

    @POST
    @Path("/viewed")
    @Operation(operationId = "markAchievementsViewed",
            summary = "The person has opened her achievements: nothing is marked as new any more (ERR-54)")
    @APIResponse(responseCode = "204", description = "Marked")
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public Response viewed() {
        achievements.viewed(auth.person());
        return Response.noContent().build();
    }

    @GET
    @Path("/mascots")
    @Operation(operationId = "listMascots",
            summary = "The mascot of everybody in a team of the current season, to show it in the lists (ERR-67); empty while achievements are off")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(type = SchemaType.ARRAY, implementation = MascotDto.PersonMascot.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public List<MascotDto.PersonMascot> mascots() {
        auth.person();
        return mascot.all();
    }

    @GET
    @Path("/news")
    @Operation(operationId = "getAchievementNews",
            summary = "What the logged-in person earned and has not seen yet, oldest first (ERR-51)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = AchievementDto.NewsList.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public AchievementDto.NewsList news() {
        return achievements.news(auth.person());
    }

    @POST
    @Path("/news/seen")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "markAchievementNewsSeen", summary = "The person has seen these news (ERR-51)")
    @APIResponse(responseCode = "204", description = "Marked")
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public Response seen(@Valid @NotNull AchievementDto.SeenInput input) {
        achievements.seen(auth.person(), input.ids());
        return Response.noContent().build();
    }

    @GET
    @Path("/mvps")
    @Operation(operationId = "listTeamMvps",
            summary = "The MVP of the last match day of each team the person sees, to mark her in its lists (ERR-44)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(type = SchemaType.ARRAY, implementation = AchievementDto.Mvp.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public List<AchievementDto.Mvp> mvps() {
        return votes.mvps(auth.person(), settings.view());
    }

    @GET
    @Path("/settings")
    @Operation(operationId = "getAchievementSettings",
            summary = "What every team and the club set for the achievements (ERR-02 to ERR-04, coach or admin)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = AchievementDto.Settings.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public AchievementDto.Settings settings() {
        return settings.all(auth.person());
    }

    @PUT
    @Path("/settings/enabled")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "setAchievementsEnabled",
            summary = "Switch achievements on or off for the club (ERR-01, admin)")
    @APIResponse(responseCode = "204", description = "Set")
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public Response enable(@Valid @NotNull AchievementDto.EnabledInput input) {
        club.set(auth.person(), input.enabled());
        return Response.noContent().build();
    }

    @PUT
    @Path("/settings/teams/{teamId}/achievements/{achievement}")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "setTeamAchievement",
            summary = "Switch an achievement of a team on or off, pick its look, give it an own name (ERR-02, ERR-03, coach or admin)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = AchievementDto.Setting.class)))
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "422", description = "The achievement belongs to the club (ERR-02)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public AchievementDto.Setting setTeam(@PathParam("teamId") UUID teamId,
                                          @PathParam("achievement") Achievement achievement,
                                          @Valid @NotNull AchievementDto.SettingInput input) {
        return settings.setTeam(auth.person(), teamId, achievement, input);
    }

    @PUT
    @Path("/settings/club/{audience}/achievements/{achievement}")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "setClubAchievement",
            summary = "Switch an achievement of the club on or off for a kind of team, pick its look, give it an own name (ERR-02, ERR-03, admin)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = AchievementDto.Setting.class)))
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "422", description = "The achievement belongs to the teams (ERR-02)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public AchievementDto.Setting setClub(@PathParam("audience") Audience audience,
                                          @PathParam("achievement") Achievement achievement,
                                          @Valid @NotNull AchievementDto.SettingInput input) {
        return settings.setClub(auth.person(), audience, achievement, input);
    }

    @PUT
    @Path("/settings/teams/{teamId}/junior")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "setTeamJunior", summary = "Mark a team as a junior team or not (ERR-03, coach or admin)")
    @APIResponse(responseCode = "204", description = "Set")
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public Response setJunior(@PathParam("teamId") UUID teamId, @Valid @NotNull AchievementDto.JuniorInput input) {
        settings.setJunior(auth.person(), teamId, input.junior());
        return Response.noContent().build();
    }

    @PUT
    @Path("/settings/teams/{teamId}/opponents")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "setOpponentTitle",
            summary = "Name the achievement for beating an opponent; without a title it is «<Gegner> besiegt» (ERR-35, coach or admin)")
    @APIResponse(responseCode = "204", description = "Set")
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "403", description = "Forbidden (RR-07)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public Response setOpponentTitle(@PathParam("teamId") UUID teamId,
                                     @Valid @NotNull AchievementDto.OpponentTitleInput input) {
        settings.setOpponentTitle(auth.person(), teamId, input.opponent(), input.title());
        return Response.noContent().build();
    }
}
