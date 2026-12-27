package ch.stvbero.platform.core.auth;

import ch.stvbero.platform.core.person.Account;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;

/** A session. Only the SHA-256 of its token is stored (LGN-08); the token itself is only in the cookie. */
@Entity
@Table(name = "session")
public class Session extends PanacheEntityBase {

    @Id
    @Column(name = "token_hash")
    public String tokenHash;

    @ManyToOne(optional = false)
    @JoinColumn(name = "account_id")
    public Account account;

    @Column(name = "created_at")
    public Instant createdAt;

    /** Last use, kept to the hour (LGN-09). */
    @Column(name = "last_used_at")
    public Instant lastUsedAt;
}
