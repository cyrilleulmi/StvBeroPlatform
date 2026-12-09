package ch.stvbero.platform.achievement;

import java.util.UUID;

/** What a person has collected towards the stars of an achievement in the season of the facts (ERR-21). */
public record Counted(UUID person, Achievement achievement, int value) {
}
