package ch.stvbero.platform.notification;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * Extension point: what the notifications need to know about the event a message leads to, for the subject of
 * e-mails and pushes and whether it is a practice (BEN-23). The notifications know no events, so the module that owns them implements this.
 */
public interface EventLookup {

    Optional<EventRef> find(UUID eventId);

    /** @param practice the event is a practice: its late cancellations go by push only on request (BEN-23) */
    record EventRef(String title, Instant start, boolean practice) {
    }
}
