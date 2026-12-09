package ch.stvbero.platform.achievement;

import java.util.List;

/**
 * The series of answering on time (ERR-10 to ERR-14): a ladder of 18 levels. A week with every deadline met is a
 * step on the way to the next level, a week without a deadline changes nothing. A week with a missed deadline costs
 * one level on the short steps at the beginning and five weeks of the way on the long ones (ERR-12).
 */
public final class SeriesRules {

    /** On-time weeks it takes to reach level 1, 2, … from the level before. */
    static final List<Integer> STEPS = List.of(1, 1, 1, 2, 2, 2, 5, 5, 5, 10, 10, 10, 20, 20, 20, 20, 20, 20);

    public static final int TOP = STEPS.size();

    /** On-time weeks in total for «Gratispizza» (ERR-14). */
    static final int PIZZA_WEEKS = 100;

    /** Where the next level takes this many weeks or more, a missed week costs weeks instead of the level. */
    static final int LONG_STEP = 10;

    /** What a missed week costs on the long steps. */
    static final int WEEKS_LOST = 5;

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
            case MISSED -> missed(state);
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

    /**
     * A missed week (ERR-12). On the short steps: one level back, the way begins again. On the long steps: five
     * weeks back on the ladder, which takes a level only if fewer than five weeks of the way were walked. The top
     * is held, not saved up: the weeks spent there do not soften the fall.
     */
    private static State missed(State state) {
        int level = state.level();
        if (STEPS.get(Math.min(level, TOP - 1)) < LONG_STEP) {
            return new State(Math.max(0, level - 1), 0, state.best(), state.total());
        }
        int weeks = (level >= TOP ? 0 : state.weeks()) - WEEKS_LOST;
        while (weeks < 0 && level > 0) {
            level--;
            weeks += STEPS.get(level);
        }
        return new State(level, Math.max(0, weeks), state.best(), state.total());
    }
}
