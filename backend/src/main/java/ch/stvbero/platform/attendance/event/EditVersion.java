package ch.stvbero.platform.attendance.event;

import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.team.Team;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Collection;
import java.util.HexFormat;
import java.util.Objects;
import java.util.stream.Collectors;

/**
 * Version of what the forms of an event or a series edit (TER-35, E-177): a short fingerprint of exactly the stored
 * fields a change writes. Whoever changes one of them, by hand, through a series or through swiss unihockey, changes
 * the version; pinning, responses or the driver list do not. A change that names the version it was loaded with is
 * refused with 409 when the event or series changed since, instead of silently overwriting the other change.
 */
final class EditVersion {

    static final String RULE = "TER-35";
    static final String TITLE = "In der Zwischenzeit geändert";
    static final String EVENT_CHANGED = "Jemand hat diesen Termin in der Zwischenzeit geändert. "
            + "Lade den aktuellen Stand, bevor du speicherst.";
    static final String SERIES_CHANGED = "Jemand hat diese Serie in der Zwischenzeit geändert. "
            + "Lade den aktuellen Stand, bevor du speicherst.";

    private EditVersion() {
    }

    static String of(Event e) {
        return hash(e.type, e.title, ms(e.start), ms(e.end), e.status, e.cancellationReason, location(e.location), e.notes,
                e.responseDeadlineHours, ms(e.meetingPointTime), e.meetingPointLocation, e.attendanceCheck, e.variantId,
                e.preTrainingTitle, ms(e.preTrainingStart), ids(e.teams), sorted(e.optionalTeamIds), e.startPageDays);
    }

    static String of(Series s) {
        return hash(s.type, s.title, s.weekday, s.startTime, s.endTime, s.validFrom, s.validUntil, location(s.location),
                s.responseDeadlineHours, s.attendanceCheck, s.preTrainingTitle, s.preTrainingTime, ids(s.teams),
                sorted(s.optionalTeamIds));
    }

    /** Without a version (other callers, tests) the change goes through as before. */
    static void check(String expected, Event event) {
        if (expected != null && !expected.equals(of(event))) {
            throw DomainError.conflict(TITLE, EVENT_CHANGED, RULE);
        }
    }

    static void check(String expected, Series series) {
        if (expected != null && !expected.equals(of(series))) {
            throw DomainError.conflict(TITLE, SERIES_CHANGED, RULE);
        }
    }

    /** The database keeps microseconds: compare what it gives back, not what was sent. */
    private static Long ms(java.time.Instant instant) {
        return instant == null ? null : instant.toEpochMilli();
    }

    private static String location(Location l) {
        return l == null ? null : String.join("|", Objects.toString(l.name), Objects.toString(l.address),
                Objects.toString(l.mapsUrl), Objects.toString(l.latitude), Objects.toString(l.longitude));
    }

    private static String ids(Collection<Team> teams) {
        return sorted(teams.stream().map(t -> t.id).toList());
    }

    private static String sorted(Collection<?> ids) {
        return ids.stream().map(String::valueOf).sorted().collect(Collectors.joining(","));
    }

    private static String hash(Object... parts) {
        String text = java.util.Arrays.stream(parts).map(String::valueOf).collect(Collectors.joining("\u001f"));
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest, 0, 8);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
