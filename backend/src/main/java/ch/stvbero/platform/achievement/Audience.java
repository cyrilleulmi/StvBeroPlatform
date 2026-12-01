package ch.stvbero.platform.achievement;

/** The kind of a team: decides the default looks and whether a «Löli» exists at all (ERR-04). */
public enum Audience {
    ACTIVE, JUNIOR;

    public static Audience of(boolean junior) {
        return junior ? JUNIOR : ACTIVE;
    }
}
