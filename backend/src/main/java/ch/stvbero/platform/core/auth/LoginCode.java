package ch.stvbero.platform.core.auth;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

/** A code sent by e-mail (LGN-02). Only its hash is stored. */
@Entity
@Table(name = "login_code")
public class LoginCode extends PanacheEntityBase {

    @Id
    public UUID id;

    /** Normalized address ({@link LoginRules#normalize}). */
    public String email;

    @Column(name = "code_hash")
    public String codeHash;

    @Column(name = "created_at")
    public Instant createdAt;

    @Column(name = "expires_at")
    public Instant expiresAt;

    public int attempts;

    @Column(name = "used_at")
    public Instant usedAt;

    /** A newer code of the same address replaced this one (LGN-02). */
    public boolean replaced;

    boolean usable(Instant now) {
        return usedAt == null && !replaced && attempts < LoginRules.MAX_ATTEMPTS && now.isBefore(expiresAt);
    }
}
