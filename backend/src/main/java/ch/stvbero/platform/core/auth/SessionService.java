package ch.stvbero.platform.core.auth;

import ch.stvbero.platform.core.person.Account;
import ch.stvbero.platform.core.team.TeamMembership;
import ch.stvbero.platform.core.team.TeamRole;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.core.NewCookie;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;

/**
 * Sessions via the cookie {@value #COOKIE} (LGN-08, LGN-09). The database holds only the SHA-256 of the token, so a
 * token read from the database does not sign anybody in. A session ends after 90 days without use and after one year
 * at the latest.
 */
@ApplicationScoped
public class SessionService {

    public static final String COOKIE = "stv_session";

    private final SecureRandom random = new SecureRandom();

    @Inject
    Clock clock;

    @ConfigProperty(name = "stv.session.cookie-secure")
    boolean cookieSecure;

    /** Opens a session for the account and notes the login on it (LGN-10). Returns the token for the cookie. */
    @Transactional
    public String open(Account account) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Instant now = clock.instant();
        Account managed = Account.getEntityManager().merge(account);
        Session session = new Session();
        session.tokenHash = LoginRules.sha256(token);
        session.account = managed;
        session.createdAt = now;
        session.lastUsedAt = now;
        session.persist();
        if (managed.firstSignedInAt == null) {
            managed.firstSignedInAt = now;
        }
        managed.lastSignedInAt = now;
        return token;
    }

    @Transactional
    public Optional<CurrentUser> find(String token) {
        if (token == null || token.isBlank() || token.length() > 100) {
            return Optional.empty();
        }
        Session session = Session.findById(LoginRules.sha256(token));
        if (session == null) {
            return Optional.empty();
        }
        Instant now = clock.instant();
        if (!LoginRules.sessionValid(session.createdAt, session.lastUsedAt, now)) {
            Session.delete("tokenHash", session.tokenHash);
            return Optional.empty();
        }
        if (LoginRules.touchDue(session.lastUsedAt, now)) {
            session.lastUsedAt = now;
        }
        return Optional.of(new CurrentUser(session.account.id, session.account.person.id,
                session.account.person.firstName, session.account.person.admin,
                isCoach(session.account.person.id)));
    }

    /** Coach of at least one team in the current season (RR-03, E-69). Without a current season: no. */
    static boolean isCoach(UUID personId) {
        return TeamMembership.count("person.id = ?1 and season.current = true and teamRole = ?2",
                personId, TeamRole.COACH) > 0;
    }

    /**
     * Ends the session, idempotently: if it is already deleted (e.g. a second, simultaneous
     * log out), nothing happens. That is why this is a bulk delete instead of load and remove, which
     * throws an OptimisticLockException for a row deleted in the meantime (follow-up fix #26).
     */
    @Transactional
    public void end(String token) {
        Session.delete("tokenHash", LoginRules.sha256(token));
    }

    public NewCookie cookie(String token) {
        return new NewCookie.Builder(COOKIE)
                .value(token)
                .path("/")
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(NewCookie.SameSite.LAX)
                .maxAge((int) LoginRules.SESSION_MAX.toSeconds())
                .build();
    }

    public NewCookie deletionCookie() {
        return new NewCookie.Builder(COOKIE)
                .value("")
                .path("/")
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(NewCookie.SameSite.LAX)
                .maxAge(0)
                .build();
    }
}
