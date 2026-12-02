package ch.stvbero.platform.core.person;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * The picture of a person (ERR-81): what she picked to stand beside her name, and her photo. Everybody picks her
 * own; a photo is for everybody who is logged in.
 */
@ApplicationScoped
public class PictureService {

    @Inject
    EntityManager em;

    @Inject
    BackendClock clock;

    public PictureDto.Mine mine(CurrentUser user) {
        Person person = Person.findById(user.personId());
        return new PictureDto.Mine(person.picture, version(user.personId()));
    }

    /** Picks what stands beside her name. A photo can only be picked once there is one. */
    @Transactional
    public PictureDto.Mine choose(CurrentUser user, Picture picture) {
        Person person = Person.findById(user.personId());
        if (picture == Picture.PHOTO && version(person.id) == null) {
            throw DomainError.conflict("Kein Bild", "Lade zuerst ein Bild hoch.", "ERR-81");
        }
        person.picture = picture;
        return new PictureDto.Mine(picture, version(person.id));
    }

    /** Stores her photo, replacing the one before, and picks it. */
    @Transactional
    public PictureDto.Mine upload(CurrentUser user, byte[] upload) {
        byte[] image = PictureRules.portrait(upload);
        Instant now = clock.now();
        em.createNativeQuery("""
                        insert into person_photo (person_id, image, changed_at) values (?1, ?2, ?3)
                        on conflict (person_id) do update set image = excluded.image, changed_at = excluded.changed_at""")
                .setParameter(1, user.personId()).setParameter(2, image).setParameter(3, now).executeUpdate();
        Person person = Person.findById(user.personId());
        person.picture = Picture.PHOTO;
        return new PictureDto.Mine(Picture.PHOTO, now.toEpochMilli());
    }

    /** Deletes her photo. If it was her picture, her mascot is again. */
    @Transactional
    public PictureDto.Mine delete(CurrentUser user) {
        em.createNativeQuery("delete from person_photo where person_id = ?1").setParameter(1, user.personId())
                .executeUpdate();
        Person person = Person.findById(user.personId());
        if (person.picture == Picture.PHOTO) {
            person.picture = Picture.MASCOT;
        }
        return new PictureDto.Mine(person.picture, null);
    }

    /** Everybody who picked something else than her mascot. A photo that is gone shows as initials. */
    public List<PictureDto.Of> all() {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("""
                select p.id, p.picture, ph.changed_at from person p left join person_photo ph on ph.person_id = p.id
                where p.picture <> 'MASCOT' order by p.id""").getResultList();
        return rows.stream().map(row -> {
            boolean photo = Picture.PHOTO.name().equals(row[1]) && row[2] != null;
            return new PictureDto.Of((UUID) row[0], photo ? Picture.PHOTO : Picture.INITIALS,
                    photo ? millis(row[2]) : null);
        }).toList();
    }

    /** The photo of a person while it is her picture; her own photo also while it is not. */
    public byte[] photo(CurrentUser user, UUID personId) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("""
                        select ph.image, p.picture from person_photo ph join person p on p.id = ph.person_id
                        where ph.person_id = ?1""").setParameter(1, personId).getResultList();
        if (rows.isEmpty() || (!personId.equals(user.personId()) && !Picture.PHOTO.name().equals(rows.get(0)[1]))) {
            throw DomainError.notFound("Dieses Bild gibt es nicht.");
        }
        return (byte[]) rows.get(0)[0];
    }

    private Long version(UUID personId) {
        @SuppressWarnings("unchecked")
        List<Object> rows = em.createNativeQuery("select changed_at from person_photo where person_id = ?1")
                .setParameter(1, personId).getResultList();
        return rows.isEmpty() ? null : Long.valueOf(millis(rows.get(0)));
    }

    private static long millis(Object value) {
        return value instanceof Instant instant ? instant.toEpochMilli()
                : value instanceof OffsetDateTime time ? time.toInstant().toEpochMilli()
                : ((java.sql.Timestamp) value).getTime();
    }
}
