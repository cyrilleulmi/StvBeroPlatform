package ch.stvbero.platform.core.auth;

import ch.stvbero.platform.core.person.PersonSummary;
import com.fasterxml.jackson.annotation.JsonInclude;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.util.List;

/** Signed in (the cookie is set), or the people sharing the address to choose from (LGN-07). */
@Schema(name = "LoginResult")
public record LoginResult(boolean signedIn,
                          @JsonInclude(JsonInclude.Include.NON_NULL)
                          @Schema(description = "Only when not yet signed in: the people with this address, by name")
                          List<PersonSummary> choices) {
}
