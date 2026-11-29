package ch.stvbero.platform.driver;

import ch.stvbero.platform.core.person.PersonUsage;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

import java.util.UUID;

/** A person who drove or rode along is not deleted: her cars and trips count for the season (PTF-18, DRV-17). */
@ApplicationScoped
public class PersonUsageInDriverList implements PersonUsage {

    @Inject
    EntityManager em;

    @Override
    public boolean isUsed(UUID personId) {
        return !em.createNativeQuery("""
                        select 1 from car where driver_id = ?1
                        union all select 1 from car_passenger where person_id = ?1
                        union all select 1 from extra_trip where driver_id = ?1""")
                .setParameter(1, personId).setMaxResults(1).getResultList().isEmpty();
    }
}
