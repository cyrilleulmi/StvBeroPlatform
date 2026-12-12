package ch.stvbero.platform.core.person;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * One login. Separate from the person (PTF-09); today every account belongs to exactly one person. Created at the
 * first login with a code by e-mail (LGN-06).
 */
@Entity
@Table(name = "account")
public class Account extends PanacheEntityBase {

    @Id
    public UUID id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "person_id")
    public Person person;

    /** Key for signing in in test mode, e.g. {@code petra}. */
    @Column(name = "login_key")
    public String loginKey;

    /** First login; {@code null}: never signed in (LGN-10). */
    @Column(name = "first_signed_in_at")
    public Instant firstSignedInAt;

    @Column(name = "last_signed_in_at")
    public Instant lastSignedInAt;

    public static Optional<Account> withLoginKey(String loginKey) {
        return find("loginKey", loginKey).firstResultOptional();
    }

    /** The account of the person; created if she has none yet (LGN-06). */
    public static Account of(Person person) {
        return Account.<Account>find("person.id", person.id).firstResultOptional().orElseGet(() -> {
            Account account = new Account();
            account.id = UUID.randomUUID();
            account.person = person;
            account.persist();
            return account;
        });
    }

    /** Of the given people, those who have never signed in (LGN-10). */
    public static Set<UUID> neverSignedIn(Collection<UUID> personIds) {
        if (personIds.isEmpty()) {
            return Set.of();
        }
        List<UUID> signedIn = getEntityManager().createQuery(
                        "select a.person.id from Account a where a.person.id in :ids and a.firstSignedInAt is not null",
                        UUID.class)
                .setParameter("ids", personIds).getResultList();
        Set<UUID> never = new HashSet<>(personIds);
        signedIn.forEach(never::remove);
        return never;
    }
}
