package ch.stvbero.platform.core.auth;

/**
 * Sends the e-mail with the login code (LGN-05). In {@code prod} over SMTP ({@link SmtpLoginMail}); in {@code dev},
 * {@code test} and {@code preview} {@link RecordedLoginMails} only records it (nothing leaves the app), readable
 * through {@code GET /api/test/login-mails}.
 */
public interface LoginMail {

    /** Sends the e-mail without waiting for the mail server, so the answer takes as long for every address. */
    void send(Message message);

    record Message(String to, String subject, String text, String html, String code, String link) {
    }
}
