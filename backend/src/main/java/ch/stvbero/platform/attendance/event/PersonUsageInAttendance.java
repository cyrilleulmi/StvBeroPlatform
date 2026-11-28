package ch.stvbero.platform.attendance.event;

import ch.stvbero.platform.core.person.PersonUsage;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

import java.util.UUID;

/** A person with responses, attendance, call-ups or absences is not deleted (PTF-18). */
@ApplicationScoped
public class PersonUsageInAttendance implements PersonUsage {

    @Inject
    EntityManager em;

    @Override
    public boolean isUsed(UUID personId) {
        return !em.createNativeQuery("""
                        select 1 from response where person_id = ?1
                        union all select 1 from attendance_entry where person_id = ?1
                        union all select 1 from call_up_entry where person_id = ?1
                        union all select 1 from absence where person_id = ?1""")
                .setParameter(1, personId).setMaxResults(1).getResultList().isEmpty();
    }
}
