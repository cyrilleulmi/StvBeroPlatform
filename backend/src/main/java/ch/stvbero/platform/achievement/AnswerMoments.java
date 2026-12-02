package ch.stvbero.platform.achievement;

import ch.stvbero.platform.attendance.event.Event;
import ch.stvbero.platform.attendance.event.EventRules;
import ch.stvbero.platform.attendance.event.ResponseListener;
import ch.stvbero.platform.attendance.event.ResponseStatus;
import ch.stvbero.platform.core.clock.BackendClock;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.jboss.logging.Logger;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Hears every answer a person gives herself and awards the secrets of the moment (ERR-31). It keeps a log of
 * her answers for this, because a response only knows its last state. It works in a transaction of its own and
 * never lets a response fail.
 */
@ApplicationScoped
public class AnswerMoments implements ResponseListener {

    private static final Logger LOG = Logger.getLogger(AnswerMoments.class);

    @Inject
    EntityManager em;

    @Inject
    Participation participation;

    @Inject
    AchievementSettings settings;

    @Inject
    Evaluation evaluation;

    @Inject
    Awards awards;

    @Override
    public void responded(UUID personId, Event event, ResponseStatus before, ResponseStatus after, Instant at) {
        UUID eventId = event.id;
        Instant deadline = EventRules.responseDeadline(event.start, event.responseDeadlineHours);
        try {
            QuarkusTransaction.requiringNew().run(() -> note(personId, eventId, deadline, before, after, at));
        } catch (RuntimeException e) {
            LOG.warnf(e, "achievements: answer of %s not noted", personId);
        }
    }

    private void note(UUID personId, UUID eventId, Instant deadline, ResponseStatus before, ResponseStatus after,
                      Instant at) {
        if (!participation.of(personId)) {
            return;
        }
        if (before != after) {
            em.createNativeQuery("insert into answer_log (id, person_id, event_id, status, answered_at)"
                            + " values (?1, ?2, ?3, ?4, ?5)")
                    .setParameter(1, UUID.randomUUID()).setParameter(2, personId).setParameter(3, eventId)
                    .setParameter(4, after.name()).setParameter(5, at).executeUpdate();
        }
        // The first answer is no change
        int changes = ((Number) em.createNativeQuery(
                        "select count(*) from answer_log where person_id = ?1 and event_id = ?2")
                .setParameter(1, personId).setParameter(2, eventId).getSingleResult()).intValue() - 1;
        LocalDate monday = Periods.monday(Periods.day(at));
        List<ResponseStatus> thisWeek = awards.column("""
                        select distinct status from answer_log where person_id = ?1 and answered_at >= ?2
                        and answered_at < ?3""", personId, monday.atStartOfDay(BackendClock.ZONE).toInstant(),
                        monday.plusWeeks(1).atStartOfDay(BackendClock.ZONE).toInstant())
                .stream().map(status -> ResponseStatus.valueOf((String) status)).toList();
        awards.givePerson(personId, evaluation.audience(personId),
                MomentRules.earned(personId, at, deadline, changes, thisWeek), settings.view(), at);
    }
}
