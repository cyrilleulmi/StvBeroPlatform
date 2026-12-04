package ch.stvbero.platform.achievement;

/**
 * How rare an achievement is, and the points every award of it gives (ERR-36). {@code LOELI} marks the teasing
 * ones: they take points away.
 */
public enum Rarity {
    COMMON(10), RARE(25), EPIC(50), LEGENDARY(100), LOELI(-20);

    public final int points;

    Rarity(int points) {
        this.points = points;
    }
}
