package ch.stvbero.platform.swissunihockey;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

/**
 * Makes up the report of a match from its result: order and minutes of the goals, scorers, assists and penalties are
 * drawn from the match ID, so they are the same every time and add up to the result. Used by the simulator of the test
 * data set ({@link SuSimulatedLeague}) and by the mock of the club data set ({@code mock.MockWorld}).
 */
public final class MadeUpReport {

    /** A team of the match and who can score for it, as the match reports write the names, the best first. */
    public record Side(String team, List<String> players) {
    }

    private MadeUpReport() {
    }

    /**
     * Two periods of twenty minutes, filled up to three with «0:0» as swiss unihockey does it, or three in the cup.
     *
     * @param weights how often each player of a side scores, compared with the others; as many as a side has at most
     */
    public static SuMatchReport draw(int suMatchId, String result, Side home, Side away, int[] weights, boolean cup) {
        String[] goals = result.split(":");
        int homeGoals = Integer.parseInt(goals[0]);
        int awayGoals = Integer.parseInt(goals[1]);
        Random random = new Random(suMatchId);
        List<Boolean> order = new ArrayList<>();
        for (int i = 0; i < homeGoals + awayGoals; i++) {
            order.add(i < homeGoals);
        }
        Collections.shuffle(order, random);
        List<Integer> minutes = new ArrayList<>();
        for (int i = 0; i < order.size(); i++) {
            minutes.add(1 + random.nextInt(40));
        }
        Collections.sort(minutes);
        List<SuMatchReport.Goal> list = new ArrayList<>();
        int h = 0;
        int a = 0;
        // A cup match has three periods: the same goals, stretched over sixty minutes
        if (cup) {
            minutes.replaceAll(minute -> Math.min(60, minute * 3 / 2 + 1));
        }
        int[][] periods = new int[cup ? 3 : 2][2];
        for (int i = 0; i < order.size(); i++) {
            boolean homeScored = order.get(i);
            List<String> players = (homeScored ? home : away).players();
            String scorer = players.get(weighted(random, weights, players.size()));
            String assist = null;
            if (random.nextInt(10) < 6) {
                String other = players.get(random.nextInt(players.size()));
                assist = other.equals(scorer) ? null : other;
            }
            if (homeScored) {
                h++;
            } else {
                a++;
            }
            periods[Math.min((minutes.get(i) - 1) / 20, periods.length - 1)][homeScored ? 0 : 1]++;
            list.add(new SuMatchReport.Goal(minutes.get(i), scorer, assist, h, a, homeScored));
        }
        List<SuMatchReport.Penalty> penalties = new ArrayList<>();
        for (Side side : List.of(home, away)) {
            int count = random.nextInt(3);
            if (count > 0) {
                penalties.add(new SuMatchReport.Penalty(side.team(), count, 2));
            }
        }
        List<String> scores = new ArrayList<>();
        for (int[] period : periods) {
            scores.add(period[0] + ":" + period[1]);
        }
        if (!cup) {
            // swiss unihockey fills a match of two periods up to three
            scores.add("0:0");
        }
        return new SuMatchReport(suMatchId, result, scores, list, penalties);
    }

    /** Index of the scorer among the first {@code players} weights. */
    private static int weighted(Random random, int[] weights, int players) {
        int sum = 0;
        for (int i = 0; i < players; i++) {
            sum += weights[i];
        }
        int x = random.nextInt(sum);
        int index = 0;
        while (x >= weights[index]) {
            x -= weights[index++];
        }
        return index;
    }
}
