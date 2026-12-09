package ch.stvbero.platform.achievement;

import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.util.List;

/**
 * Gives the awards from before V48 the points they give (ERR-36, E-252): from then on every award keeps what it
 * gave when it was given. Runs once at every start and finds nothing to do once all awards have their points.
 */
@ApplicationScoped
public class AwardPoints {

    @Inject
    EntityManager em;

    @Transactional
    void onStart(@Observes StartupEvent event) {
        @SuppressWarnings("unchecked")
        List<Object[]> open = em.createNativeQuery(
                "select distinct achievement, period from achievement_award where points is null").getResultList();
        for (Object[] row : open) {
            em.createNativeQuery("update achievement_award set points = ?1 where achievement = ?2 and period = ?3"
                            + " and points is null")
                    .setParameter(1, Achievement.pointsOf((String) row[0], (String) row[1]))
                    .setParameter(2, row[0]).setParameter(3, row[1]).executeUpdate();
        }
    }
}
