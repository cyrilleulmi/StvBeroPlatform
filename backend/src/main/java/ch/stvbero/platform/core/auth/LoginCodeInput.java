package ch.stvbero.platform.core.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** Address to send a login code to (LGN-02). */
@Schema(name = "LoginCodeInput")
public record LoginCodeInput(
        @NotBlank(message = "Bitte gib deine E-Mail-Adresse ein.") @Size(max = 254, message = "Höchstens 254 Zeichen.")
        @Schema(examples = "anna@example.ch") String email) {
}
