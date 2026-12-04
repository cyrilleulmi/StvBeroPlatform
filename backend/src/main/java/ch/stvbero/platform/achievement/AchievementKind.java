package ch.stvbero.platform.achievement;

/** How often an achievement is earned (ERR-20 to ERR-22). */
public enum AchievementKind {
    /** Once and for all. */
    ONCE,
    /** Again and again, at most once per period (a week, a month, a match …). */
    REPEAT,
    /** A count with thresholds: every threshold reached is a star. */
    STARS,
    /** A challenge trophy: held by whoever leads, and it remembers who held it. */
    HOLDER
}
