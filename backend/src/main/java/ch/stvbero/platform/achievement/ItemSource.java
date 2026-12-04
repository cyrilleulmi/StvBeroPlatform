package ch.stvbero.platform.achievement;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** How a gadget of the mascot is got (ERR-61, ERR-62, ERR-66). */
@Schema(name = "MascotItemSource")
public enum ItemSource {
    /** Everybody has it. */
    FREE,
    /** For a level of the series, once it was reached. */
    LEVEL,
    /** For an achievement, once it was earned. */
    ACHIEVEMENT,
    /** Bought with points. */
    SHOP,
    /** The design of a title: the mascot wears it by itself while the person holds the title, and never else. */
    TITLE
}
