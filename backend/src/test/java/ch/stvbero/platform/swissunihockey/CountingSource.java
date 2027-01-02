package ch.stvbero.platform.swissunihockey;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;

/**
 * The simulated league with results, postponements and outages a test sets, and a record of every request (SUH-19).
 * Installed with {@code QuarkusMock} in place of the {@link SuSource}.
 */
public class CountingSource extends SuSource {

    private final SuSimulator simulator = new SuSimulator();
    private final List<String> requests = Collections.synchronizedList(new ArrayList<>());
    private final Map<Integer, String> results = new HashMap<>();
    private final Map<Integer, Instant> starts = new HashMap<>();

    /** Every request fails. */
    public volatile boolean down;

    /** Every request waits until this is open. */
    public volatile CountDownLatch gate;

    @Override
    public SwissUnihockeySource current() {
        return simulator;
    }

    public void result(int suMatchId, String result) {
        results.put(suMatchId, result);
    }

    public void postpone(int suMatchId, Instant start) {
        starts.put(suMatchId, start);
    }

    /** The requests since the last call, sorted. */
    public List<String> requests() {
        synchronized (requests) {
            List<String> sorted = requests.stream().sorted().toList();
            requests.clear();
            return sorted;
        }
    }

    private void request(String what) {
        requests.add(what);
        CountDownLatch waiting = gate;
        if (waiting != null) {
            try {
                waiting.await();
            } catch (InterruptedException e) {
                throw new SuUnavailable("interrupted", e);
            }
        }
        if (down) {
            throw new SuUnavailable("down (test)");
        }
    }

    @Override
    public List<SuMatch> matches(int suTeamId, int season) {
        request("matches " + suTeamId);
        return simulator.matches(suTeamId, season).stream().map(m -> new SuMatch(m.suMatchId(),
                starts.getOrDefault(m.suMatchId(), m.startTime()), m.homeTeam(), m.awayTeam(), m.hall(), m.location(),
                m.mapsUrl(), null, null, results.getOrDefault(m.suMatchId(), m.result()))).toList();
    }

    @Override
    public SuLeague league(int suTeamId, int season) {
        throw new IllegalStateException("The match list is never asked for together with the table");
    }

    @Override
    public SuLeague league(int suTeamId, int season, List<SuMatch> matches) {
        request("table " + suTeamId);
        return simulator.league(suTeamId, season);
    }

    @Override
    public SuMatchReport report(int suMatchId) {
        request("report " + suMatchId);
        return results.containsKey(suMatchId)
                ? new SuMatchReport(suMatchId, results.get(suMatchId), List.of(), List.of(
                        new SuMatchReport.Goal(1, "N. Neu", null, 1, 0, true)), List.of())
                : simulator.report(suMatchId);
    }

    @Override
    public SuLineup lineup(int suMatchId, boolean home) {
        request("lineup " + suMatchId);
        return simulator.lineup(suMatchId, home);
    }

    @Override
    public String competition(int suMatchId) {
        request("competition " + suMatchId);
        return simulator.competition(suMatchId);
    }

    @Override
    public List<SuEncounter> encounters(int suMatchId) {
        request("encounters " + suMatchId);
        return simulator.encounters(suMatchId);
    }

    @Override
    public List<SuSeasonRecord> history(int suTeamId) {
        request("history " + suTeamId);
        return simulator.history(suTeamId);
    }
}
