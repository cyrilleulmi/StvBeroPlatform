package ch.stvbero.platform.testsupport;

import io.quarkus.arc.properties.IfBuildProperty;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

/**
 * Who has signed in already (LGN-10). Test data set: everybody first on 01.11.2026 20:00, except Sara (08) and
 * Zoe (14), who never signed in. The club data set leaves everybody without a login. A class of its own because
 * {@link Seed} is frozen in size (CodeSizeTest).
 */
@ApplicationScoped
@IfBuildProperty(name = "stv.test-support", stringValue = "true")
public class SeedSignIns {

    static final List<Integer> NEVER_SIGNED_IN = List.of(8, 14);

    static final OffsetDateTime FIRST_SIGNED_IN = OffsetDateTime.of(2026, 11, 1, 20, 0, 0, 0, ZoneOffset.ofHours(1));

    @Inject
    EntityManager em;

    @Transactional
    public void test() {
        em.createNativeQuery("update account set first_signed_in_at = ?1, last_signed_in_at = ?1 where person_id not in (?2, ?3)")
                .setParameter(1, FIRST_SIGNED_IN)
                .setParameter(2, Seed.personId(NEVER_SIGNED_IN.get(0)))
                .setParameter(3, Seed.personId(NEVER_SIGNED_IN.get(1)))
                .executeUpdate();
    }
}
