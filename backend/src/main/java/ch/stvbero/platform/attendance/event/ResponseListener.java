package ch.stvbero.platform.attendance.event;

import java.time.Instant;
import java.util.UUID;

/**
 * Extension point: a module that wants to know when a person answers an event herself (not on behalf, not through
 * an absence). Called after the response is stored, with the status before and after. Responses know nothing of
 * who listens; without a listener nothing happens.
 */
public interface ResponseListener {

    void responded(UUID personId, Event event, ResponseStatus before, ResponseStatus after, Instant at);
}
