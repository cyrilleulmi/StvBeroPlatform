package ch.stvbero.platform.core.auth;

import jakarta.enterprise.context.ApplicationScoped;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Counts code requests per network address in memory (LGN-04). After a restart it starts at zero again, which is
 * fine: the limit per e-mail address is in the database.
 */
@ApplicationScoped
public class AddressLimiter {

    private final Map<String, Deque<Instant>> requests = new ConcurrentHashMap<>();

    /** Records a request and says whether it is still within the limit. */
    public boolean allow(String address, Instant now) {
        Instant since = now.minus(LoginRules.ADDRESS_WINDOW);
        if (requests.size() > 10_000) {
            requests.values().removeIf(times -> times.isEmpty() || times.peekLast().isBefore(since));
        }
        Deque<Instant> times = requests.computeIfAbsent(address, key -> new ArrayDeque<>());
        synchronized (times) {
            for (Iterator<Instant> it = times.iterator(); it.hasNext(); ) {
                if (it.next().isBefore(since)) {
                    it.remove();
                } else {
                    break;
                }
            }
            if (times.size() >= LoginRules.REQUESTS_PER_ADDRESS) {
                return false;
            }
            times.addLast(now);
            return true;
        }
    }

    public void clear() {
        requests.clear();
    }
}
