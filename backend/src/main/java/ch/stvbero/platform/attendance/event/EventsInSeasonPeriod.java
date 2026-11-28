package ch.stvbero.platform.attendance.event;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.season.SeasonPeriodCheck;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;

import java.time.LocalDate;

/** A season cannot be shortened so that some of its events lie outside of it (SAI-07). */
@ApplicationScoped
public class EventsInSeasonPeriod implements SeasonPeriodCheck {

    @Inject
    EntityManager em;

    @Override
    public void checkPeriod(Season season, LocalDate startDate, LocalDate endDate) {
        Number outside = (Number) em.createNativeQuery("""
                        select count(*) from event
                        where season_id = ?1 and (starts_at < ?2 or starts_at >= ?3)""")
                .setParameter(1, season.id)
                .setParameter(2, startDate.atStartOfDay(BackendClock.ZONE).toInstant())
                .setParameter(3, endDate.plusDays(1).atStartOfDay(BackendClock.ZONE).toInstant())
                .getSingleResult();
        long count = outside.longValue();
        if (count > 0) {
            throw DomainError.conflict("Termine ausserhalb",
                    (count == 1 ? "Ein Termin der Saison liegt" : count + " Termine der Saison liegen")
                            + " ausserhalb dieses Zeitraums. Verschiebe sie zuerst oder wähle einen längeren Zeitraum.",
                    "SAI-07");
        }
    }
}
