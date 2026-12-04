package ch.stvbero.platform.achievement;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** The side of the picture on which the mascot holds its stick (ERR-69); the other hand is free for a gadget. */
@Schema(name = "MascotStickSide")
public enum StickSide {
    LEFT,
    RIGHT
}
