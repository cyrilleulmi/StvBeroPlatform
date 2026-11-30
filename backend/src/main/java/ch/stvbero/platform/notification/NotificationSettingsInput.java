package ch.stvbero.platform.notification;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Switch e-mails on or off (F-19) and push for the late cancellations of a practice (BEN-23); a missing value stays
 * as it is. Push itself is switched per device through the push subscriptions.
 */
@Schema(name = "NotificationSettingsInput")
public record NotificationSettingsInput(
        Boolean email,
        @Schema(description = "Push for late cancellations of a practice (BEN-23); missing: unchanged")
        Boolean practicePush) {
}
