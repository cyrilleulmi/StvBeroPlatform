package ch.stvbero.platform.achievement;

import java.util.List;

/**
 * The series of answering on time (ERR-10 to ERR-14): a ladder of 18 levels. A week with every deadline met is a
 * step on the way to the next level, a week with a missed deadline costs one level and the way begins again, a
 * week without a deadline changes nothing.
 */
public final class SeriesRules {

    /** On-time weeks it takes to reach level 1, 2, … from the level before. */
    static final List<Integer> STEPS = List.of(1, 1, 1, 2, 2, 2, 5, 5, 5, 10, 10, 10, 20, 20, 20, 20, 20, 20);

    public static final int TOP = STEPS.size();

    /** On-time weeks in total for «Gratispizza» (ERR-14). */
    static final int PIZZA_WEEKS = 100;

    private SeriesRules() {
    }

    public enum Week {
        ON_TIME, MISSED, EMPTY
    }

    /**
     * @param weeks on-time weeks since the level was reached
     * @param best  the highest level ever reached: what lies above it stays secret (ERR-13)
     * @param total on-time weeks in total
     */
    public record State(int level, int weeks, int best, int total) {

        static final State START = new State(0, 0, 0, 0);
    }

    /** Weeks it takes from this level to the next, or {@code null} at the top. */
    public static Integer weeksToNext(int level) {
        return level >= TOP ? null : STEPS.get(level);
    }

    /** A week from what happened with each deadline in it. */
    static Week week(List<Boolean> onTime) {
        if (onTime.isEmpty()) {
            return Week.EMPTY;
        }
        return onTime.contains(Boolean.FALSE) ? Week.MISSED : Week.ON_TIME;
    }

    static State next(State state, Week week) {
        return switch (week) {
            case EMPTY -> state;
            case MISSED -> new State(Math.max(0, state.level() - 1), 0, state.best(), state.total());
            case ON_TIME -> {
                int weeks = state.weeks() + 1;
                Integer needed = weeksToNext(state.level());
                if (needed != null && weeks >= needed) {
                    int level = state.level() + 1;
                    yield new State(level, 0, Math.max(state.best(), level), state.total() + 1);
                }
                // At the top the weeks keep counting, nothing else happens
                yield new State(state.level(), weeks, state.best(), state.total() + 1);
            }
        };
    }
}
