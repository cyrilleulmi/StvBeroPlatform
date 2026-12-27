package ch.stvbero.platform.core.auth;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Locale;
import java.util.regex.Pattern;

/** Rules of the login with a code by e-mail (LGN), without database. */
public final class LoginRules {

    /** A code is valid for 10 minutes (LGN-02). */
    public static final Duration CODE_VALIDITY = Duration.ofMinutes(10);
    /** Wrong entries per code; then it is used up (LGN-03). */
    public static final int MAX_ATTEMPTS = 5;
    /** Codes per address and hour (LGN-04). */
    public static final int CODES_PER_HOUR = 5;
    /** Code requests per network address and 15 minutes (LGN-04). */
    public static final int REQUESTS_PER_ADDRESS = 20;
    public static final Duration ADDRESS_WINDOW = Duration.ofMinutes(15);
    /** A session ends after 90 days without use and at the latest after one year (LGN-09). */
    public static final Duration SESSION_IDLE = Duration.ofDays(90);
    public static final Duration SESSION_MAX = Duration.ofDays(365);
    /** The last use of a session is written at most once per hour. */
    public static final Duration SESSION_TOUCH = Duration.ofHours(1);

    public static final int CODE_LENGTH = 6;
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private static final SecureRandom RANDOM = new SecureRandom();

    private LoginRules() {
    }

    /** Addresses are compared without spaces and case (LGN-01). */
    public static String normalize(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    public static boolean plausible(String email) {
        String normalized = normalize(email);
        return normalized.length() <= 254 && EMAIL.matcher(normalized).matches();
    }

    /** Six digits, leading zeros included. */
    public static String newCode() {
        return String.format("%06d", RANDOM.nextInt(1_000_000));
    }

    /** What the person typed: spaces and dashes are left out («123 456»). */
    public static String cleanCode(String code) {
        return code == null ? "" : code.replaceAll("[\\s-]", "");
    }

    public static String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** The hash of a code is bound to the address, so the same code of another address does not match. */
    public static String codeHash(String email, String code) {
        return sha256(normalize(email) + ":" + cleanCode(code));
    }

    /** Whether a session is still valid at {@code now} (LGN-09). */
    public static boolean sessionValid(Instant createdAt, Instant lastUsedAt, Instant now) {
        return now.isBefore(createdAt.plus(SESSION_MAX)) && now.isBefore(lastUsedAt.plus(SESSION_IDLE));
    }

    public static boolean touchDue(Instant lastUsedAt, Instant now) {
        return !now.isBefore(lastUsedAt.plus(SESSION_TOUCH));
    }

    /** Link in the e-mail: fills in address and code on {@code /anmelden} (LGN-05). */
    public static String link(String appUrl, String email, String code) {
        String base = appUrl.endsWith("/") ? appUrl.substring(0, appUrl.length() - 1) : appUrl;
        return base + "/anmelden?email=" + URLEncoder.encode(normalize(email), StandardCharsets.UTF_8) + "&code=" + code;
    }

    /** The e-mail with the code (LGN-05): German, short, the code in the subject so it shows in the preview. */
    public static LoginMail.Message message(String email, String code, String link) {
        String subject = code + " ist dein Code für STV Bero";
        String text = """
                Hallo

                Dein Code für die Anmeldung bei STV Bero:

                %s

                Er gilt 10 Minuten. Du kannst auch diesen Link öffnen:
                %s

                Hast du keinen Code angefordert? Dann kannst du diese E-Mail löschen.
                """.formatted(code, link);
        String html = """
                <!DOCTYPE html>
                <html lang="de"><body style="font-family:system-ui,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a">
                <p>Hallo</p>
                <p>Dein Code für die Anmeldung bei STV Bero:</p>
                <p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:16px 0">%s</p>
                <p>Er gilt 10 Minuten. Du kannst auch auf den Knopf tippen:</p>
                <p><a href="%s" style="display:inline-block;padding:12px 20px;background:#1f5fbf;color:#fff;border-radius:8px;text-decoration:none">Anmelden</a></p>
                <p style="color:#555">Hast du keinen Code angefordert? Dann kannst du diese E-Mail löschen.</p>
                </body></html>
                """.formatted(code, link.replace("&", "&amp;"));
        return new LoginMail.Message(normalize(email), subject, text, html, code, link);
    }
}
