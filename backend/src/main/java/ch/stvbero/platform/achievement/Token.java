package ch.stvbero.platform.achievement;

/** What team mates hand each other after a match day (ERR-42). */
public enum Token {
    ENGINE(Achievement.TOKEN_ENGINE),
    LEVEL_UP(Achievement.TOKEN_LEVEL_UP),
    PASS(Achievement.TOKEN_PASS),
    WALL(Achievement.TOKEN_WALL),
    ARMS(Achievement.TOKEN_ARMS),
    MOOD(Achievement.TOKEN_MOOD),
    FIGHT(Achievement.TOKEN_FIGHT),
    TRICK(Achievement.TOKEN_TRICK),
    FAIR(Achievement.TOKEN_FAIR);

    public final Achievement achievement;

    Token(Achievement achievement) {
        this.achievement = achievement;
    }
}
