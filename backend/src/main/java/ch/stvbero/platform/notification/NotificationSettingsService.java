package ch.stvbero.platform.notification;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.person.Person;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Instance;
import jakarta.inject.Inject;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * The channels of a person (F-19): e-mail on or off and the devices with push. Everyone sees and changes only
 * their own (RR-07).
 */
@ApplicationScoped
public class NotificationSettingsService {

    @Inject
    EmailTransport email;

    @Inject
    PushTransport push;

    @Inject
    BackendClock clock;

    @Inject
    PushServices services;

    @Inject
    Instance<EventLookup> events;

    public NotificationSettingsDto mine(UUID personId) {
        Person person = Person.findById(personId);
        List<PushDeviceDto> devices = PushSubscription.<PushSubscription>list("person.id = ?1 order by createdAt, sequenceNumber",
                personId).stream().map(PushDeviceDto::of).toList();
        String address = DeliveryRules.hasAddress(person.email) ? person.email.trim() : null;
        NotificationPreference preference = NotificationPreference.findById(personId);
        return new NotificationSettingsDto(emailOn(person), address, email.available(), push.available(),
                push.publicKey(), devices, preference != null && Boolean.TRUE.equals(preference.practicePush));
    }

    /**
     * E-mails on or off, and push for the late cancellations of a practice (BEN-23); what is missing stays.
     * Switching e-mails on without an e-mail address: 422.
     */
    @Transactional
    public NotificationSettingsDto change(UUID personId, NotificationSettingsInput input) {
        if (input.email() == null && input.practicePush() == null) {
            throw DomainError.invalidField("email", "Bitte wählen.");
        }
        Person person = Person.findById(personId);
        if (Boolean.TRUE.equals(input.email()) && !DeliveryRules.hasAddress(person.email)) {
            throw DomainError.ruleViolation("email", "Keine E-Mail-Adresse",
                    "Für E-Mails braucht es eine E-Mail-Adresse. Die Verwaltung kann sie bei deiner Person eintragen.",
                    "BEN-10");
        }
        // Upsert: two concurrent changes never result in a 500 (BEN-10, states.md)
        Person.getEntityManager().createNativeQuery("""
                        insert into notification_preference (person_id, email, practice_push) values (?1, ?2, ?3)
                        on conflict (person_id) do update
                        set email = coalesce(excluded.email, notification_preference.email),
                            practice_push = coalesce(excluded.practice_push, notification_preference.practice_push)""")
                .setParameter(1, personId).setParameter(2, input.email()).setParameter(3, input.practicePush())
                .executeUpdate();
        return mine(personId);
    }

    /**
     * Registers this device for push (F-19, criterion 3). The same endpoint again updates the keys; if another
     * person used the device before, it now belongs to the person signed in on it.
     */
    @Transactional
    public PushDeviceDto register(UUID personId, PushSubscriptionInput input, String userAgent) {
        if (!push.available()) {
            throw DomainError.conflict("Push nicht verfügbar", "Push ist zurzeit nicht verfügbar.", "BEN-10");
        }
        String endpoint = input.endpoint().trim();
        checkEndpoint(endpoint);
        checkKeys(input.keys());
        // Insert if new, then lock the row: two concurrent registrations of the same device never result in a 500
        Person.getEntityManager().createNativeQuery("""
                        insert into push_subscription (id, person_id, endpoint, p256dh, auth, label, created_at)
                        values (?1, ?2, ?3, ?4, ?5, ?6, ?7) on conflict (endpoint) do nothing""")
                .setParameter(1, UUID.randomUUID()).setParameter(2, personId).setParameter(3, endpoint)
                .setParameter(4, input.keys().p256dh().trim()).setParameter(5, input.keys().auth().trim())
                .setParameter(6, DeliveryRules.deviceLabel(userAgent)).setParameter(7, clock.now())
                .executeUpdate();
        PushSubscription subscription = PushSubscription.<PushSubscription>find("endpoint", endpoint)
                .withLock(LockModeType.PESSIMISTIC_WRITE).firstResult();
        if (!subscription.person.id.equals(personId)) {
            subscription.person = Person.getEntityManager().getReference(Person.class, personId);
            subscription.createdAt = clock.now();
        }
        fill(subscription, input, userAgent);
        removeOldestBeyondLimit(personId, subscription.id);
        return PushDeviceDto.of(subscription);
    }

    /**
     * Push off for a device. Only the own devices (RR-07). A bulk delete instead of deleting the loaded entity: two
     * concurrent removals of the same device both succeed and never give a 500 (BEN-16, states.md).
     */
    @Transactional
    public void remove(UUID personId, UUID subscriptionId) {
        PushSubscription subscription = PushSubscription.<PushSubscription>findByIdOptional(subscriptionId)
                .orElseThrow(() -> DomainError.notFound("Dieses Gerät gibt es nicht."));
        if (!subscription.person.id.equals(personId)) {
            throw DomainError.forbidden();
        }
        PushSubscription.delete("id = ?1 and person.id = ?2", subscriptionId, personId);
    }

    /**
     * At most {@link DeliveryRules#MAX_DEVICES} devices per person: the device just registered stays, of the others
     * the ones registered longest ago go (E-138).
     */
    private static void removeOldestBeyondLimit(UUID personId, UUID kept) {
        Person.getEntityManager().flush();
        Person.getEntityManager().createNativeQuery("""
                        delete from push_subscription where id in (select id from push_subscription
                        where person_id = ?1 and id <> ?2 order by created_at desc, sequence_number desc offset ?3)""")
                .setParameter(1, personId).setParameter(2, kept).setParameter(3, DeliveryRules.MAX_DEVICES - 1)
                .executeUpdate();
    }

    // ------------------------------------------------------------------ Used by the channels

    boolean emailOn(Person person) {
        NotificationPreference preference = NotificationPreference.findById(person.id);
        return DeliveryRules.emailOn(person.email, preference == null ? null : preference.email);
    }

    /** Push for this message (BEN-23): a late cancellation of a practice only if the person wants it. */
    boolean pushWanted(Message message) {
        if (message.type() != NotificationType.LATE_CANCELLATION || message.eventId() == null) {
            return true;
        }
        boolean practice = events.stream().flatMap(lookup -> lookup.find(message.eventId()).stream())
                .findFirst().map(EventLookup.EventRef::practice).orElse(false);
        NotificationPreference preference = NotificationPreference.findById(message.recipientId());
        return DeliveryRules.pushWanted(message.type(), practice, preference == null ? null : preference.practicePush);
    }

    String subject(Message message) {
        Optional<EventLookup.EventRef> event = message.eventId() == null ? Optional.empty()
                : events.stream().flatMap(lookup -> lookup.find(message.eventId()).stream()).findFirst();
        return event
                .map(e -> DeliveryRules.subject(message.type(), e.title(), e.start()))
                .orElseGet(() -> DeliveryRules.subject(message.type(), null, null));
    }

    // ------------------------------------------------------------------ Helpers

    private static void fill(PushSubscription subscription, PushSubscriptionInput input, String userAgent) {
        subscription.p256dh = input.keys().p256dh().trim();
        subscription.auth = input.keys().auth().trim();
        subscription.label = DeliveryRules.deviceLabel(userAgent);
    }

    /** Only the push services of the browsers (E-138), never any other address. */
    private void checkEndpoint(String endpoint) {
        if (!services.allowed(endpoint)) {
            throw DomainError.invalidField("endpoint", "Die Adresse des Push-Dienstes ist ungültig.");
        }
    }

    private static void checkKeys(PushSubscriptionInput.PushSubscriptionKeys keys) {
        try {
            WebPush.publicKey(WebPush.decode(keys.p256dh()));
        } catch (IllegalArgumentException e) {
            throw DomainError.invalidField("keys.p256dh", "Der Schlüssel des Geräts ist ungültig.");
        }
        try {
            if (WebPush.decode(keys.auth()).length != 16) {
                throw new IllegalArgumentException();
            }
        } catch (IllegalArgumentException e) {
            throw DomainError.invalidField("keys.auth", "Der Schlüssel des Geräts ist ungültig.");
        }
    }
}
