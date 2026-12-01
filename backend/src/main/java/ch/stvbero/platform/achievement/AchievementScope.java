package ch.stvbero.platform.achievement;

/** Who an achievement belongs to and who switches it on (ERR-02). */
public enum AchievementScope {
    /** Earned in a team; its coaches decide. */
    TEAM,
    /** Earned once for the whole club; the admins decide, per kind of team. */
    CLUB
}
