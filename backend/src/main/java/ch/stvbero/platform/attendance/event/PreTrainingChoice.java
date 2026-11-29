package ch.stvbero.platform.attendance.event;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * What a person can say to the pre-training of a practice (ANM-14, E-191): «dabei», «nicht dabei» or «vielleicht».
 * Which of them goes with which response to the practice: {@link PreTrainingResponseRules}.
 */
@Schema(name = "PreTrainingChoice")
public enum PreTrainingChoice {
    ATTENDING, DECLINED, MAYBE;

    public ResponseStatus status() {
        return ResponseStatus.valueOf(name());
    }
}
