package ch.stvbero.platform.notification;

import ch.stvbero.platform.core.auth.LogoutListener;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;

/**
 * Logging out removes the push subscription of this device, whoever it belongs to (F-19, E-137): the device gets
 * no more pushes for the person who left, also if her session had already expired. The endpoint is only known to
 * the device and its push service, so knowing it is enough to remove it.
 */
@ApplicationScoped
public class PushLogout implements LogoutListener {

    @Override
    @Transactional
    public void loggedOut(String pushEndpoint) {
        PushSubscription.delete("endpoint", pushEndpoint);
    }
}
