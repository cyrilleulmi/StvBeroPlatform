package ch.stvbero.platform.swissunihockey;

import java.util.List;

/**
 * The report of a finished match as swiss unihockey (or the simulator) delivers it (SUH-17): the result by period,
 * the goals with scorer and assist, and the penalties per team. Lower leagues often have no goals in the report;
 * then {@link #goals()} is empty.
 *
 * @param result  home:away, e.g. «5:1», or {@code null} if the report has none
 * @param periods home:away per period, e.g. «4:0», «1:1»; empty if not delivered
 */
public record SuMatchReport(int suMatchId, String result, List<String> periods, List<Goal> goals,
                            List<Penalty> penalties) {

    public SuMatchReport {
        periods = List.copyOf(periods);
        goals = List.copyOf(goals);
        penalties = List.copyOf(penalties);
    }

    /**
     * A goal.
     *
     * @param minute     minute of the match, as written in the report
     * @param scorer     e.g. «A. Muster», or {@code null} if the report does not name her («???»)
     * @param assist     e.g. «L. Beispiel», or {@code null}
     * @param home       goals of the home team after this goal
     * @param away       goals of the away team after this goal
     * @param homeScored whether the home team scored
     */
    public record Goal(int minute, String scorer, String assist, int home, int away, boolean homeScored) {
    }

    /**
     * Penalties of one kind against one team, e.g. «2mal 2 Minuten gegen UHC Musterdorf».
     *
     * @param team    name of the penalised team as in the report
     * @param count   how many penalties
     * @param minutes minutes of one penalty
     */
    public record Penalty(String team, int count, int minutes) {
    }
}
