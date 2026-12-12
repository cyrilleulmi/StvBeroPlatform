package ch.stvbero.platform.core.auth;

import ch.stvbero.platform.core.error.Problem;
import io.vertx.core.http.HttpServerRequest;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;

/** Login with a code by e-mail (LGN, E-254). Both endpoints are public. */
@Path("/api/login")
@Tag(name = "Me")
@Public
public class LoginResource {

    @Inject
    LoginService logins;

    @Inject
    SessionService sessions;

    @Context
    HttpServerRequest request;

    @POST
    @Path("/code")
    @Consumes(MediaType.APPLICATION_JSON)
    @Operation(operationId = "requestLoginCode", summary = "Send a login code to an e-mail address")
    @APIResponse(responseCode = "204", description = "Angefordert")
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "429", description = "Too many requests",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public void requestCode(@Valid @NotNull LoginCodeInput input) {
        logins.requestCode(input.email(), networkAddress());
    }

    @POST
    @Consumes(MediaType.APPLICATION_JSON)
    @Produces(MediaType.APPLICATION_JSON)
    @Operation(operationId = "login", summary = "Sign in with the code from the e-mail. Sets the session cookie.")
    @APIResponse(responseCode = "200", description = "OK",
            content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = LoginResult.class)))
    @APIResponse(responseCode = "400", description = "Invalid request",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "422", description = "Wrong or expired code",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public Response login(@Valid @NotNull LoginInput input) {
        LoginService.SignIn result = logins.signIn(input.email(), input.code(), input.personId());
        if (result.token() == null) {
            return Response.ok(new LoginResult(false, result.choices())).build();
        }
        return Response.ok(new LoginResult(true, null)).cookie(sessions.cookie(result.token())).build();
    }

    /** On Fly.io the proxy names the client in {@code Fly-Client-IP}; otherwise the direct peer. */
    private String networkAddress() {
        String fly = request.getHeader("Fly-Client-IP");
        if (fly != null && !fly.isBlank()) {
            return fly.trim();
        }
        return request.remoteAddress() == null ? "unknown" : request.remoteAddress().hostAddress();
    }
}
