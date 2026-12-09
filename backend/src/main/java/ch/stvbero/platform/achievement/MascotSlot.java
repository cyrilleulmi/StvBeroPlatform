package ch.stvbero.platform.achievement;

/**
 * Where a gadget goes: on the mascot (ERR-60), on its stick (ERR-69), at its side as a friend (ERR-70), into what it
 * does when it is tapped (ERR-71), or it is the look of the shelf of trophies (ERR-65).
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
    /** The look of the shelf of trophies; a dear one brings what stands at its ends (E-242). */
    SHELF
}
