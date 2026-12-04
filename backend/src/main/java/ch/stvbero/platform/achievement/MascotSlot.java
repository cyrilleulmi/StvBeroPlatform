package ch.stvbero.platform.achievement;

/**
 * Where a gadget goes: on the mascot (ERR-60), on its stick (ERR-69), at its side as a friend (ERR-70), into what it
 * does when it is tapped (ERR-71), or on the shelf of trophies (ERR-65), where a decoration fits both ends.
 */
public enum MascotSlot {
    /** Its colour or a whole design. */
    SKIN,
    BACKGROUND,
    HAT,
    /** Glasses and whatever else sits in the face. */
    GLASSES,
    NECK,
    /** In the hand that does not hold the stick. */
    HAND,
    /** The blade of the stick. */
    BLADE,
    /** The shaft of the stick with its grip tape. */
    GRIP,
    /** What sits on the upper end of the stick. */
    TOPPER,
    /** A fishy friend at its side. */
    FRIEND,
    /** What it does when it is tapped. */
    ANIMATION,
    /** The board of the shelf of trophies. */
    SHELF,
    /** A decoration on the shelf. */
    DECO
}
