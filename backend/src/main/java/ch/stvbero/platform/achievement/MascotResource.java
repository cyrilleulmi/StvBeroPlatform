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

/** The mascot of the logged-in person: its gadgets, what it wears, her shelf of trophies and the shop (ERR-60 to ERR-66). */
@Path("/api/achievements/mascot")
@Tag(name = "Achievements")
@Produces(MediaType.APPLICATION_JSON)
public class MascotResource {

    @Inject
    AuthContext auth;

    @Inject
    MascotService mascot;

    @Inject
    AchievementService achievements;

    @GET
    @Operation(operationId = "getMascot",
            summary = "The points of the logged-in person, every gadget with how it is got, and what her mascot wears (ERR-60 to ERR-62)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = MascotDto.Wardrobe.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public MascotDto.Wardrobe wardrobe() {
        return mascot.wardrobe(auth.person());
    }

    @POST
    @Operation(operationId = "tapAchievementMascot",
            summary = "The person tapped the octopus eight times: the easter egg (ERR-32)")
    @APIResponse(responseCode = "204", description = "Noted")
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public Response tapped() {
        achievements.mascot(auth.person());
        return Response.noContent().build();
    }

    @PUT
    @Path("/outfit")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "setMascotOutfit",
            summary = "Dress the mascot in gadgets the person has; what is left out is taken off (ERR-60)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = MascotDto.Wardrobe.class)))
    @APIResponse(responseCode = "400", description = "Invalid request, or a gadget in the wrong place",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "409", description = "A gadget the person does not have (ERR-60), or the design of a title (ERR-66)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public MascotDto.Wardrobe wear(@Valid @NotNull MascotDto.Outfit outfit) {
        return mascot.wear(auth.person(), outfit);
    }

    @DELETE
    @Path("/outfit")
    @Operation(operationId = "resetMascotOutfit",
            summary = "The mascot wears what belongs to the level of the series again (ERR-60)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = MascotDto.Wardrobe.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public MascotDto.Wardrobe automatic() {
        return mascot.automatic(auth.person());
    }

    @PUT
    @Path("/shelf")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "setTrophyShelf",
            summary = "Arrange the shelf of trophies: its board and a decoration at each end; what is left out is taken away (ERR-65)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = MascotDto.Wardrobe.class)))
    @APIResponse(responseCode = "400", description = "Invalid request, or a gadget in the wrong place",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "409", description = "A gadget the person does not have (ERR-60)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public MascotDto.Wardrobe arrange(@Valid @NotNull MascotDto.Shelf shelf) {
        return mascot.arrange(auth.person(), shelf);
    }

    @POST
    @Path("/items/{item}")
    @Operation(operationId = "buyMascotItem",
            summary = "Buy a gadget of the shop with points; buying it again changes nothing (ERR-62)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = MascotDto.Wardrobe.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "Not found, or achievements are switched off (ERR-01)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "409", description = "Not enough points (ERR-62)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "422", description = "The shop does not sell this gadget (ERR-62)",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public MascotDto.Wardrobe buy(@PathParam("item") MascotItem item) {
        return mascot.buy(auth.person(), item);
    }
}
