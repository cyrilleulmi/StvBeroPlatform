package ch.stvbero.platform.attendance.event;

import ch.stvbero.platform.core.error.DomainError;

/**
 * Rules of the response to a pre-training (ANM-14 to ANM-16, E-119, E-191). A person who is «dabei» at the practice
 * says separately whether she is at the pre-training: «dabei», «nicht dabei» or «vielleicht». A person who is
 * «vielleicht» at the practice is «vielleicht» at the pre-training too, unless she says «nicht dabei» to it. Only
 * the pre-training without the practice is not possible.
 */
public final class PreTrainingResponseRules {

    public static final String FIELD = "preTraining";
    public static final String NONE = "Dieser Termin hat kein Vortraining.";
    public static final String NEEDS_PRACTICE = "Beim Vortraining dabei sein geht nur zusammen mit dem Training.";
    public static final String MAYBE_NEEDS_PRACTICE =
            "«Vielleicht» beim Vortraining geht nur, wenn du beim Training dabei bist oder vielleicht kommst.";

    private PreTrainingResponseRules() {
    }

    /**
     * The response to the pre-training as everyone sees it (ANM-15): what the person said while she is «dabei» at
     * the practice ({@code PENDING} until she says so); «nicht dabei» if she said so while «vielleicht» at the
     * practice (E-191); otherwise the status of the practice.
     *
     * @param stored what is stored: {@code ATTENDING}, {@code DECLINED}, {@code MAYBE} or {@code null}
     * @return {@code null} for an event without a pre-training
     */
    public static ResponseStatus status(boolean hasPreTraining, ResponseStatus practice, ResponseStatus stored) {
        if (!hasPreTraining) {
            return null;
        }
        if (practice == ResponseStatus.ATTENDING) {
            return stored == null ? ResponseStatus.PENDING : stored;
        }
        if (practice == ResponseStatus.MAYBE && stored == ResponseStatus.DECLINED) {
            return ResponseStatus.DECLINED;
        }
        return practice;
    }

    /**
     * What is stored for the pre-training after a response to the practice. «dabei» at the practice takes every
     * answer; «vielleicht» at the practice takes «nicht dabei» (E-191); «nicht dabei» takes none. Without a word on
     * the pre-training an answer is kept while the response to the practice stays the same; any change of it
     * empties the answer, so that it is asked again (ANM-15).
     *
     * @param previousPractice the response to the practice so far, {@code PENDING} without one
     * @param previousStored   what was stored for the pre-training so far, {@code null} for nothing
     * @param input            what the request says about the pre-training, {@code null}: unchanged
     * @return {@code ATTENDING}, {@code DECLINED}, {@code MAYBE} or {@code null}
     */
    public static ResponseStatus stored(boolean hasPreTraining, ResponseStatus previousPractice,
                                        ResponseStatus previousStored, ResponseStatus newPractice,
                                        PreTrainingChoice input) {
        if (input != null && !hasPreTraining) {
            throw DomainError.invalidField(FIELD, NONE);
        }
        if (!hasPreTraining) {
            return null;
        }
        if (newPractice == ResponseStatus.ATTENDING) {
            if (input != null) {
                return input.status();
            }
            return previousPractice == ResponseStatus.ATTENDING ? previousStored : null;
        }
        if (input == PreTrainingChoice.ATTENDING) {
            throw DomainError.ruleViolation(FIELD, "Nur Vortraining geht nicht", NEEDS_PRACTICE, "ANM-15");
        }
        if (newPractice == ResponseStatus.MAYBE) {
            if (input != null) {
                // «vielleicht» at both is what the practice says already
                return input == PreTrainingChoice.DECLINED ? ResponseStatus.DECLINED : null;
            }
            return previousPractice == ResponseStatus.MAYBE && previousStored == ResponseStatus.DECLINED
                    ? ResponseStatus.DECLINED : null;
        }
        if (input == PreTrainingChoice.MAYBE) {
            throw DomainError.ruleViolation(FIELD, "Nur Vortraining geht nicht", MAYBE_NEEDS_PRACTICE, "ANM-15");
        }
        return null;
    }

    /** «vielleicht» at the pre-training alone needs a comment too, like every «vielleicht» (ANM-04, E-191). */
    public static boolean maybe(ResponseStatus newPractice, ResponseStatus stored) {
        return newPractice == ResponseStatus.MAYBE || stored == ResponseStatus.MAYBE;
    }
}
