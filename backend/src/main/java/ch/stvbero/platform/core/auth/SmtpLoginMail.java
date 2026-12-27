package ch.stvbero.platform.core.auth;

import io.quarkus.arc.properties.UnlessBuildProperty;
import io.quarkus.mailer.Mail;
import io.quarkus.mailer.Mailer;
import jakarta.annotation.PreDestroy;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

import java.util.Optional;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The login code over SMTP in profile {@code prod} (LGN-05), with the same configuration as the notifications
 * ({@code STV_SMTP_HOST}, {@code STV_MAIL_FROM}). Without it nobody can sign in; the log says so. The provider is
 * still open (O-02).
 */
@ApplicationScoped
@UnlessBuildProperty(name = "stv.test-support", stringValue = "true")
public class SmtpLoginMail implements LoginMail {

    private static final Logger LOG = Logger.getLogger(SmtpLoginMail.class);

    private final ExecutorService sender = Executors.newSingleThreadExecutor(r -> {
        Thread thread = new Thread(r, "login-mail");
        thread.setDaemon(true);
        return thread;
    });

    @Inject
    Mailer mailer;

    @ConfigProperty(name = "stv.email.from")
    Optional<String> from;

    @ConfigProperty(name = "stv.email.smtp-host")
    Optional<String> host;

    @Override
    public void send(Message message) {
        if (from.filter(f -> !f.isBlank()).isEmpty() || host.filter(h -> !h.isBlank()).isEmpty()) {
            LOG.error("Login code not sent: e-mail is not configured (STV_SMTP_HOST, STV_MAIL_FROM)");
            return;
        }
        sender.execute(() -> {
            try {
                mailer.send(Mail.withHtml(message.to(), message.subject(), message.html())
                        .setText(message.text()).setFrom(from.get()));
            } catch (RuntimeException e) {
                LOG.error("Login code could not be sent", e);
            }
        });
    }

    @PreDestroy
    void stop() {
        sender.shutdown();
    }
}
