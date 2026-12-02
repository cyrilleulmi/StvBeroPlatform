package ch.stvbero.platform.core.person;

import ch.stvbero.platform.core.auth.AuthContext;
import ch.stvbero.platform.core.error.Problem;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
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
import org.eclipse.microprofile.openapi.annotations.parameters.RequestBody;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

import java.util.List;
import java.util.UUID;

/** The picture of a person (ERR-81). */
@Path("/api/pictures")
@Tag(name = "Persons")
@Produces(MediaType.APPLICATION_JSON)
public class PictureResource {

    static final String JPEG = "image/jpeg";

    @Inject
    AuthContext auth;

    @Inject
    PictureService pictures;

    @GET
    @Operation(operationId = "listPictures",
            summary = "Everybody who picked something else than her mascot as her picture (ERR-81)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(type = SchemaType.ARRAY, implementation = PictureDto.Of.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public List<PictureDto.Of> list() {
        auth.person();
        return pictures.all();
    }

    @GET
    @Path("/me")
    @Operation(operationId = "getMyPicture", summary = "What the logged-in person picked as her picture (ERR-81)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = PictureDto.Mine.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public PictureDto.Mine mine() {
        return pictures.mine(auth.person());
    }

    @PUT
    @Path("/me")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "setMyPicture",
            summary = "Pick the mascot, the initials or the photo as the picture (ERR-81)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = PictureDto.Mine.class)))
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "409", description = "The photo was picked, but there is none",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public PictureDto.Mine choose(@Valid @NotNull PictureDto.Input input) {
        return pictures.choose(auth.person(), input.picture());
    }

    @PUT
    @Path("/me/photo")
    @Consumes(JPEG)
    @Operation(operationId = "uploadMyPhoto",
            summary = "Upload a photo as the picture: stored as a square JPEG of 256 pixels, and picked (ERR-81)")
    @RequestBody(required = true, content = @Content(mediaType = JPEG,
            schema = @Schema(type = SchemaType.STRING, format = "binary")))
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = PictureDto.Mine.class)))
    @APIResponse(responseCode = "400", description = "No JPEG the platform can read, or too large",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public PictureDto.Mine upload(byte[] photo) {
        return pictures.upload(auth.person(), photo);
    }

    @DELETE
    @Path("/me/photo")
    @Operation(operationId = "deleteMyPhoto",
            summary = "Delete the photo; if it was the picture, the mascot is again (ERR-81)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = PictureDto.Mine.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public PictureDto.Mine delete() {
        return pictures.delete(auth.person());
    }

    @GET
    @Path("/{personId}/photo")
    @Produces({JPEG, Problem.MEDIA_TYPE})
    @Operation(operationId = "getPhoto",
            summary = "The photo of a person while it is her picture; her own also while it is not (ERR-81)")
    @APIResponse(responseCode = "200", description = "OK", content = @Content(mediaType = JPEG,
            schema = @Schema(type = SchemaType.STRING, format = "binary")))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "404", description = "She has no photo, or it is not her picture",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public Response photo(@PathParam("personId") UUID personId) {
        // The address changes with the photo (?v=), so a browser may keep it for the day
        return Response.ok(pictures.photo(auth.person(), personId), JPEG)
                .header("Cache-Control", "private, max-age=86400").build();
    }
}
