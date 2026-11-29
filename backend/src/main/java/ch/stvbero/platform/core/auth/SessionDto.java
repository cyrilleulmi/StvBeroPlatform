package ch.stvbero.platform.core.auth;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(name = "Session")
public record SessionDto(boolean signedIn,
                         @Schema(description = "The signed-in person is an admin. Lets an admin set a current season while there is none (SAI-03, E-135)") boolean admin) {
}
