package ch.stvbero.platform.core.me;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Optional body of the logout: the push endpoint of this device, so that it gets no more pushes for the person who
 * left (F-19, E-137). Not validated: an unusable value is ignored, logging out always works.
 */
@Schema(name = "LogoutInput")
public record LogoutInput(String pushEndpoint) {
}
