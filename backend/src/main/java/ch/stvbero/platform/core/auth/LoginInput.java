package ch.stvbero.platform.core.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.util.UUID;

/** The code from the e-mail (LGN-03), with the person chosen when several share the address (LGN-07). */
@Schema(name = "LoginInput")
public record LoginInput(
        @NotBlank(message = "Bitte gib deine E-Mail-Adresse ein.") @Size(max = 254, message = "Höchstens 254 Zeichen.")
        String email,
        @NotBlank(message = "Bitte gib den Code aus der E-Mail ein.") @Size(max = 20, message = "Der Code hat 6 Ziffern.")
        @Schema(examples = "123456") String code,
        @Schema(description = "Only when several people share the address: the one who signs in (LGN-07)") UUID personId) {
}
