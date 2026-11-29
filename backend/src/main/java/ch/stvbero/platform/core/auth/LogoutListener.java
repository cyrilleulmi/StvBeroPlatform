package ch.stvbero.platform.core.auth;

/**
 * Extension point: modules react when someone logs out on a device. The core knows no push subscriptions, so the
 * notification module implements this (F-19, E-137). Called also without a valid session, so that it works after
 * the session has expired. An exception of a listener never fails the logout.
 */
public interface LogoutListener {

    /**
     * Someone logged out on the device with this push endpoint: the device gets no more pushes.
     *
     * @param pushEndpoint the push endpoint of the device the logout came from, never blank
     */
    void loggedOut(String pushEndpoint);
}
