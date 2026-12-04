package ch.stvbero.platform.achievement;

import java.util.UUID;

/**
 * What a rule found: this person earned this achievement for this period. Whether it becomes an award depends on
 * the period (never twice) and on whether the achievement is switched on.
 *
 * @param subject the beaten opponent for {@link Achievement#BEATEN}, otherwise {@code null}
 */
public record Earned(UUID person, Achievement achievement, String period, String subject) {

    public Earned(UUID person, Achievement achievement, String period) {
        this(person, achievement, period, null);
    }
}
