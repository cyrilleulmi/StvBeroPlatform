package ch.stvbero.platform.notification;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.util.UUID;

/**
 * The person's choices (F-19, BEN-23). Without a row, or with null, the default applies (DeliveryRules#emailOn,
 * DeliveryRules#practicePushOn).
 */
@Entity
@Table(name = "notification_preference")
public class NotificationPreference extends PanacheEntityBase {

    @Id
    @Column(name = "person_id")
    public UUID personId;

    public Boolean email;

    /** Push for the late cancellations of a practice (BEN-23). */
    @Column(name = "practice_push")
    public Boolean practicePush;
}
