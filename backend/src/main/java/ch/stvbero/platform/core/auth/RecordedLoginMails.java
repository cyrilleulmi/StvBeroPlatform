package ch.stvbero.platform.core.auth;

import io.quarkus.arc.properties.IfBuildProperty;
import jakarta.enterprise.context.ApplicationScoped;

import java.util.ArrayList;
import java.util.List;

/**
 * Replaces SMTP for the login code in {@code dev}, {@code test} and {@code preview} (LGN-11): nothing leaves the app.
 * The e-mails stay in memory, newest first, readable through {@code GET /api/test/login-mails}; {@code /anmelden}
 * shows the code in test mode.
 */
@ApplicationScoped
@IfBuildProperty(name = "stv.test-support", stringValue = "true")
public class RecordedLoginMails implements LoginMail {

    private static final int KEEP = 100;

    private final List<Message> mails = new ArrayList<>();

    @Override
    public synchronized void send(Message message) {
        mails.addFirst(message);
        if (mails.size() > KEEP) {
            mails.removeLast();
        }
    }

    /** Newest first; with an address only those to it. */
    public synchronized List<Message> list(String email) {
        String wanted = LoginRules.normalize(email);
        return mails.stream().filter(m -> wanted.isEmpty() || m.to().equals(wanted)).toList();
    }

    public synchronized void clear() {
        mails.clear();
    }
}
