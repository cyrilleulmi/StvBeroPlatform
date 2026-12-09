package ch.stvbero.platform.achievement;

/** The kind of a team: decides which look an achievement has before anybody picks one (ERR-03). */
public enum Audience {
    ACTIVE, JUNIOR;

    public static Audience of(boolean junior) {
        return junior ? JUNIOR : ACTIVE;
    }
}
