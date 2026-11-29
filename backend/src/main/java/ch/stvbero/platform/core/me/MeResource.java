package ch.stvbero.platform.core.me;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.auth.AuthContext;
import ch.stvbero.platform.core.auth.LogoutListener;
import ch.stvbero.platform.core.auth.Public;
import ch.stvbero.platform.core.auth.SessionService;
import ch.stvbero.platform.core.error.Problem;
import ch.stvbero.platform.core.person.Person;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.season.SeasonDto;
import ch.stvbero.platform.core.team.TeamService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.enterprise.inject.Instance;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.eclipse.microprofile.openapi.annotations.Operation;
import org.eclipse.microprofile.openapi.annotations.media.Content;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.eclipse.microprofile.openapi.annotations.parameters.RequestBody;
import org.eclipse.microprofile.openapi.annotations.responses.APIResponse;
import org.eclipse.microprofile.openapi.annotations.tags.Tag;
import org.jboss.logging.Logger;

import java.io.IOException;
import ch.stvbero.platform.core.clock.BackendClock;

@Path("/api")
@Tag(name = "Me")
public class MeResource {

    private static final Logger LOG = Logger.getLogger(MeResource.class);
    private static final ObjectMapper JSON = new ObjectMapper();

    /** Longer values are no push endpoint (the column holds 1000 characters); they are ignored. */
    private static final int MAX_ENDPOINT = 1000;

    @Inject
    AuthContext auth;

    @Inject
    SessionService sessions;

    @Inject
    TeamService teams;

    @Inject
    BackendClock clock;

    @Inject
    Instance<LogoutListener> logoutListeners;

    @GET
    @Path("/me")
    @Produces(MediaType.APPLICATION_JSON)
    @Operation(operationId = "getMe", summary = "Signed-in person with the team memberships of the current season")
    @APIResponse(responseCode = "200", description = "OK",
            content = @Content(mediaType = MediaType.APPLICATION_JSON, schema = @Schema(implementation = MeDto.class)))
    @APIResponse(responseCode = "401", description = "Not logged in",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    @APIResponse(responseCode = "409", description = "Conflicts with the current state",
            content = @Content(mediaType = Problem.MEDIA_TYPE, schema = @Schema(implementation = Problem.class)))
    public MeDto get() {
        CurrentUser user = auth.person();
        Person person = Person.findById(user.personId());
        Season season = Season.currentOrFail();
        return new MeDto(person.id, person.firstName, person.lastName, person.email, person.admin, user.coach(),
                person.gender, person.birthYear,
                SeasonDto.of(season, season), teams.mine(person.id, season), clock.nowWithOffset());
    }

    @POST
    @Path("/logout")
    @Public
    @Operation(operationId = "logout", summary = "End the session and delete the session cookie")
    @RequestBody(required = false, content = @Content(mediaType = MediaType.APPLICATION_JSON,
            schema = @Schema(implementation = LogoutInput.class)))
    @APIResponse(responseCode = "204", description = "Abgemeldet")
    public Response logout(String body) {
        auth.token().ifPresent(sessions::end);
        // This device gets no more pushes for the person who left, also with an expired session (F-19, E-137)
        String endpoint = pushEndpoint(body);
        if (!endpoint.isEmpty() && endpoint.length() <= MAX_ENDPOINT) {
            for (LogoutListener listener : logoutListeners) {
                try {
                    listener.loggedOut(endpoint);
                } catch (RuntimeException e) {
                    LOG.warn("Logout: a listener failed; the logout still succeeds", e);
                }
            }
        }
        return Response.noContent().cookie(sessions.deletionCookie()).build();
    }

    /**
     * The push endpoint of the body ({@link LogoutInput}), empty if there is none. Read by hand, so that no content
     * type, no body or an unusable body never fail the logout.
     */
    static String pushEndpoint(String body) {
        if (body == null || body.isBlank()) {
            return "";
        }
        try {
            JsonNode value = JSON.readTree(body).get("pushEndpoint");
            return value != null && value.isTextual() ? value.asText().trim() : "";
        } catch (IOException | RuntimeException e) {
            return "";
        }
    }
}
