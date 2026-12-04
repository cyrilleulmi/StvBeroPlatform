package ch.stvbero.platform.core.person;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * What stands beside the name of a person (ERR-81): her mascot as it is dressed at that moment, her initials, or a
 * photo of her own. The mascot is what she has unless she picks something else; while she does not take part in
 * the achievements it shows as her initials.
 */
@Schema(name = "Picture")
public enum Picture {
    MASCOT, INITIALS, PHOTO
}
