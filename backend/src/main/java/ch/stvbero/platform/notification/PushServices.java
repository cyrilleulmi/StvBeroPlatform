package ch.stvbero.platform.notification;

import jakarta.enterprise.context.ApplicationScoped;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.util.List;

/**
 * The push services the app sends to (BEN-17, E-138), from {@code stv.push.allowed-hosts}. Other addresses are
 * refused when a device registers and never receive a request, so a push endpoint cannot be used to make the
 * server call an address of someone's choosing.
 */
@ApplicationScoped
public class PushServices {

    @ConfigProperty(name = "stv.push.allowed-hosts")
    List<String> allowedHosts;

    public boolean allowed(String endpoint) {
        return DeliveryRules.pushServiceAllowed(endpoint, allowedHosts);
    }
}
