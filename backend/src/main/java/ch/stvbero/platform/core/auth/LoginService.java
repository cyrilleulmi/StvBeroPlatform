package ch.stvbero.platform.core.auth;

import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.mail.EmailBudget;
import ch.stvbero.platform.core.person.Account;
import ch.stvbero.platform.core.person.Person;
import ch.stvbero.platform.core.person.PersonSummary;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Login with a code by e-mail (LGN, E-254). Asking for a code answers the same whether somebody has the address or
 * not (LGN-04); only who has it gets an e-mail.
 */
@ApplicationScoped
public class LoginService {

    static final String WRONG_CODE = "Der Code stimmt nicht oder ist abgelaufen. Fordere einen neuen an.";

    @Inject
    Clock clock;

    @Inject
    SessionService sessions;

    @Inject
    AddressLimiter limiter;

    @Inject
    LoginMail mail;

    @Inject
    EmailBudget budget;

    @ConfigProperty(name = "stv.app-url")
    String appUrl;

    /** Result of entering the code: a session, or the people to choose from (LGN-07). */
    public record SignIn(String token, List<PersonSummary> choices) {
    }

    private record Requested(boolean tooMany, LoginMail.Message message) {
    }

    /** Sends a new code to the address, if somebody has it (LGN-02, LGN-04). Earlier codes stop working. */
    public void requestCode(String email, String networkAddress) {
        if (!LoginRules.plausible(email)) {
            throw DomainError.invalidField("email", "Bitte gib eine gültige E-Mail-Adresse ein.");
        }
        Instant now = clock.instant();
        if (!limiter.allow(networkAddress, now)) {
            throw tooMany();
        }
        String normalized = LoginRules.normalize(email);
        Requested requested = QuarkusTransaction.requiringNew().call(() -> {
            long recent = LoginCode.count("email = ?1 and createdAt > ?2", normalized, now.minus(Duration.ofHours(1)));
            if (recent >= LoginRules.CODES_PER_HOUR) {
                return new Requested(true, null);
            }
            LoginCode.delete("createdAt < ?1", now.minus(Duration.ofDays(1)));
            LoginCode.update("replaced = true where email = ?1 and usedAt is null and replaced = false", normalized);
            String code = LoginRules.newCode();
            LoginCode row = new LoginCode();
            row.id = UUID.randomUUID();
            row.email = normalized;
            row.codeHash = LoginRules.codeHash(normalized, code);
            row.createdAt = now;
            row.expiresAt = now.plus(LoginRules.CODE_VALIDITY);
            row.persist();
            boolean known = Person.count("lower(trim(email)) = ?1", normalized) > 0;
            if (known) {
                // Counts toward the daily limit of the provider (BEN-24)
                budget.count();
            }
            return new Requested(false, known
                    ? LoginRules.message(normalized, code, LoginRules.link(appUrl, normalized, code)) : null);
        });
        if (requested.tooMany()) {
            throw tooMany();
        }
        if (requested.message() != null) {
            mail.send(requested.message());
        }
    }

    /**
     * Checks the code. With several people at the address (a family, E-134) and no person chosen yet, it answers with
     * the people and keeps the code (LGN-07). A wrong code counts as an attempt (LGN-03).
     */
    public SignIn signIn(String email, String code, UUID personId) {
        String normalized = LoginRules.normalize(email);
        SignIn result = QuarkusTransaction.requiringNew().call(() -> {
            Instant now = clock.instant();
            LoginCode current = LoginCode.<LoginCode>find(
                    "email = ?1 and usedAt is null and replaced = false order by createdAt desc", normalized).firstResult();
            if (current == null || !current.usable(now)) {
                return null;
            }
            if (!MessageDigest.isEqual(current.codeHash.getBytes(StandardCharsets.UTF_8),
                    LoginRules.codeHash(normalized, code).getBytes(StandardCharsets.UTF_8))) {
                current.attempts++;
                return null;
            }
            List<Person> people = Person.list("lower(trim(email)) = ?1 order by lastName, firstName, id", normalized);
            Person person;
            if (people.size() == 1 && (personId == null || people.getFirst().id.equals(personId))) {
                person = people.getFirst();
            } else if (people.size() > 1 && personId == null) {
                return new SignIn(null, people.stream().map(PersonSummary::of).toList());
            } else {
                person = people.stream().filter(p -> p.id.equals(personId)).findFirst().orElse(null);
            }
            if (person == null) {
                return null;
            }
            current.usedAt = now;
            return new SignIn(sessions.open(Account.of(person)), null);
        });
        if (result == null) {
            throw DomainError.ruleViolation("code", "Code ungültig", WRONG_CODE, "LGN-03");
        }
        return result;
    }

    private static DomainError tooMany() {
        return new DomainError(429, "Zu viele Versuche",
                "Du hast zu oft einen Code angefordert. Versuche es in einer Stunde wieder.", "LGN-04");
    }
}
