package ch.stvbero.platform.notification;

import ch.stvbero.platform.core.mail.EmailBudget;
import ch.stvbero.platform.core.person.Person;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Instant;
import java.util.UUID;

/**
 * E-mail (F-19, BEN-10): to persons with an e-mail address who did not switch e-mails off. Records the e-mail in
 * the transaction; {@link Deliveries} sends it after the commit. Near the daily limit of the provider reminders go
 * out without e-mail (BEN-24); they stay in the app and come by push.
 */
@ApplicationScoped
public class EmailChannel implements Channel {

    @Inject
    EmailTransport transport;

    @Inject
    Deliveries deliveries;

    @Inject
    NotificationSettingsService settings;

    @Inject
    EmailBudget budget;

    @Override
    public void send(UUID notificationId, Message message, Instant instant) {
        if (!transport.available()) {
            return;
        }
        Person person = Person.findById(message.recipientId());
        if (person == null || !settings.emailOn(person)) {
            return;
        }
        if (message.type() == NotificationType.REMINDER && !budget.remindersAllowed()) {
            return;
        }
        budget.count();
        Delivery.pending(notificationId, NotificationChannel.EMAIL, person.email.trim(),
                settings.subject(message), message.text(), DeliveryRules.path(message.eventId(), notificationId), instant).persist();
        deliveries.afterCommit();
    }

    /** After the app; e-mail before push, so that the deliveries of a notification have a stable order. */
    @Override
    public int order() {
        return 10;
    }
}
