package ch.stvbero.platform.swissunihockey;

import ch.stvbero.platform.core.clock.BackendClock;
import com.fasterxml.jackson.databind.JsonNode;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Translates what swiss unihockey delivers about single matches and teams for the team analysis (SUH-17),
 * recorded live on 29.11.2026:
 * <ul>
 * <li>the match report ({@code GET /games/:id/summary}): one row with the title «Heim - Gast 5:1 (4:0, 1:1, 0:0)»,
 * the subtitle and the texts «Tore: 12. A. Muster (L. Beispiel) 1:0. 14. …» and «Strafen: 1mal 2 Minuten gegen
 * …»;</li>
 * <li>the «Direktbegegnungen» ({@code GET /games?mode=direct&game_id=…}): one row per match with date and time,
 * home team, away team and result;</li>
 * <li>the «Teamstatistik» ({@code GET /teams/:id/statistics}): one row per season, the columns named by
 * {@code headers[].key};</li>
 * <li>the line-up of a team in a match ({@code GET /games/:id/teams/:index/players}): one row per player with
 * jersey number, position and name.</li>
 * </ul>
 * A report is free text. Whatever cannot be read is left out instead of guessed: goals whose running score does
 * not continue the one before end the list, so that nobody gets a goal she did not score.
 */
final class SuReport {

    private static final Pattern PERIODS = Pattern.compile("\\(([^()]*)\\)\\s*$");
    private static final Pattern SCORE = Pattern.compile("(\\d{1,2})\\s*:\\s*(\\d{1,2})");
    /** «12. A. Muster (L. Beispiel) 1:0» – minute, who, running score. */
    private static final Pattern GOAL = Pattern.compile(
            "(\\d{1,3})\\.\\s+(.*?)\\s(\\d{1,2}):(\\d{1,2})(?=[.\\s(]|$)");
    private static final Pattern WHO = Pattern.compile("^(.*?)(?:\\s*\\(([^()]*)\\))?$");
    /** «… gegen UHC Musterdorf.» up to the next «2mal» or the end; team names contain full stops. */
    private static final Pattern AGAINST = Pattern.compile("(.*?)\\s+gegen\\s+(.+?)\\.(?=\\s+\\d+\\s*mal|\\s*$)");
    private static final Pattern PENALTY = Pattern.compile("(\\d+)\\s*mal\\s+(\\d+)\\s+Minuten");

    private SuReport() {
    }

    // ------------------------------------------------------------------ Match report

    static SuMatchReport report(int suMatchId, JsonNode response) {
        JsonNode row = firstRow(response);
        if (row == null) {
            throw unexpected("match report " + suMatchId + " without a row");
        }
        String title = "";
        String goals = "";
        String penalties = "";
        for (String text : allTexts(row)) {
            if (text.regionMatches(true, 0, "Tore:", 0, 5)) {
                goals = text.substring(5).strip();
            } else if (text.regionMatches(true, 0, "Strafen:", 0, 8)) {
                penalties = text.substring(8).strip();
            } else if (title.isEmpty() && SCORE.matcher(text).find()) {
                title = text;
            }
        }
        return new SuMatchReport(suMatchId, result(title), periods(title), goals(goals), penalties(penalties));
    }

    /** «Heim - Gast 5:1 (4:0, 1:1, 0:0)»: the score before the brackets; team names can contain digits. */
    static String result(String title) {
        Matcher score = SCORE.matcher(PERIODS.matcher(title).replaceFirst(""));
        String result = null;
        while (score.find()) {
            result = Integer.parseInt(score.group(1)) + ":" + Integer.parseInt(score.group(2));
        }
        return result;
    }

    static List<String> periods(String title) {
        List<String> periods = new ArrayList<>();
        Matcher brackets = PERIODS.matcher(title);
        if (brackets.find()) {
            Matcher score = SCORE.matcher(brackets.group(1));
            while (score.find()) {
                periods.add(Integer.parseInt(score.group(1)) + ":" + Integer.parseInt(score.group(2)));
            }
        }
        return periods;
    }

    static List<SuMatchReport.Goal> goals(String text) {
        List<SuMatchReport.Goal> goals = new ArrayList<>();
        Matcher m = GOAL.matcher(text);
        int home = 0;
        int away = 0;
        while (m.find()) {
            int nextHome = Integer.parseInt(m.group(3));
            int nextAway = Integer.parseInt(m.group(4));
            boolean homeScored = nextHome == home + 1 && nextAway == away;
            boolean awayScored = nextAway == away + 1 && nextHome == home;
            if (!homeScored && !awayScored) {
                // The running score does not continue: from here on nothing is certain.
                break;
            }
            home = nextHome;
            away = nextAway;
            Matcher who = WHO.matcher(m.group(2).strip());
            String scorer = who.matches() ? name(who.group(1)) : null;
            String assist = who.matches() ? name(who.group(2)) : null;
            goals.add(new SuMatchReport.Goal(Integer.parseInt(m.group(1)), scorer, assist, home, away, homeScored));
        }
        return goals;
    }

    /** A name, or {@code null} for nothing and for «???» (the report does not know who it was). */
    private static String name(String text) {
        if (text == null) {
            return null;
        }
        String name = text.strip().replaceAll("\\s+", " ");
        return name.isEmpty() || name.chars().noneMatch(Character::isLetter) ? null : name;
    }

    static List<SuMatchReport.Penalty> penalties(String text) {
        List<SuMatchReport.Penalty> penalties = new ArrayList<>();
        Matcher against = AGAINST.matcher(text);
        while (against.find()) {
            String team = against.group(2).strip();
            Matcher penalty = PENALTY.matcher(against.group(1));
            while (penalty.find()) {
                penalties.add(new SuMatchReport.Penalty(team, Integer.parseInt(penalty.group(1)),
                        Integer.parseInt(penalty.group(2))));
            }
        }
        return penalties;
    }

    // ------------------------------------------------------------------ Line-up

    private static final Pattern LINEUP_TITLE = Pattern.compile("^Aufstellung\\s+", Pattern.CASE_INSENSITIVE);

    /**
     * The line-up of one team in a match ({@code GET /games/:id/teams/:index/players}, recorded live on
     * 29.11.2026): the title «Aufstellung <Team>» and one row per player with the columns {@code number},
     * {@code position} and {@code name}. A match without a line-up has no rows.
     */
    static SuLineup lineup(int suMatchId, JsonNode response) {
        JsonNode data = response.path("data");
        JsonNode regions = data.path("regions");
        if (!regions.isArray()) {
            throw unexpected("line-up of match " + suMatchId + " without data.regions");
        }
        Map<String, Integer> columns = new HashMap<>();
        JsonNode headers = data.path("headers");
        for (int i = 0; i < headers.size(); i++) {
            columns.putIfAbsent(headers.get(i).path("key").asText(""), i);
        }
        String title = data.path("title").asText("").strip();
        String team = LINEUP_TITLE.matcher(title).replaceFirst("").strip();
        List<SuLineup.Player> players = new ArrayList<>();
        for (JsonNode region : regions) {
            for (JsonNode row : region.path("rows")) {
                JsonNode cells = row.path("cells");
                String name = cell(cells, columns.get("name"));
                if (name == null) {
                    continue;
                }
                String number = cell(cells, columns.get("number"));
                players.add(new SuLineup.Player(number != null && number.matches("\\d{1,3}")
                        ? Integer.valueOf(number) : null, name.replaceAll("\\s+", " "),
                        cell(cells, columns.get("position"))));
            }
        }
        return new SuLineup(suMatchId, team.isEmpty() ? null : team, players);
    }

    /** The competition of a match: the subtitle of its detail; empty if there is none. */
    static String competition(int suMatchId, JsonNode response) {
        JsonNode data = response.path("data");
        if (!data.isObject()) {
            throw unexpected("detail of match " + suMatchId + " without data");
        }
        return data.path("subtitle").asText("").strip();
    }

    // ------------------------------------------------------------------ Direktbegegnungen

    /**
     * @param today for «heute», «gestern» and «morgen» instead of a date, as in the match list
     */
    static List<SuEncounter> encounters(JsonNode response, LocalDate today) {
        JsonNode regions = response.path("data").path("regions");
        if (!regions.isArray()) {
            throw unexpected("direct encounters without data.regions");
        }
        List<SuEncounter> encounters = new ArrayList<>();
        for (JsonNode region : regions) {
            for (JsonNode row : region.path("rows")) {
                JsonNode cells = row.path("cells");
                JsonNode id = row.path("id");
                String home = text(cells.path(1));
                String away = text(cells.path(2));
                if (!id.canConvertToInt() || home.isBlank() || away.isBlank()) {
                    continue;
                }
                Matcher score = SCORE.matcher(text(cells.path(3)));
                String result = !SuTable.running(text(cells.path(3))) && score.find()
                        ? Integer.parseInt(score.group(1)) + ":" + Integer.parseInt(score.group(2)) : null;
                try {
                    encounters.add(new SuEncounter(id.asInt(),
                            SuTable.startTime(text(cells.path(0)), today, id.asInt()).atZone(BackendClock.ZONE)
                                    .toInstant(), home, away, result));
                } catch (SuUnavailable withoutDate) {
                    // a row without a readable date is no encounter to show
                }
            }
        }
        return encounters;
    }

    // ------------------------------------------------------------------ Teamstatistik

    static List<SuSeasonRecord> history(JsonNode response) {
        JsonNode data = response.path("data");
        JsonNode regions = data.path("regions");
        if (!regions.isArray()) {
            throw unexpected("team statistics without data.regions");
        }
        Map<String, Integer> columns = new HashMap<>();
        JsonNode headers = data.path("headers");
        for (int i = 0; i < headers.size(); i++) {
            columns.putIfAbsent(headers.get(i).path("key").asText(""), i);
        }
        if (!columns.containsKey("season")) {
            throw unexpected("team statistics without the column season");
        }
        List<SuSeasonRecord> history = new ArrayList<>();
        for (JsonNode region : regions) {
            for (JsonNode row : region.path("rows")) {
                JsonNode cells = row.path("cells");
                String season = cell(cells, columns.get("season"));
                if (season == null) {
                    continue;
                }
                history.add(new SuSeasonRecord(season, cell(cells, columns.get("league")),
                        cell(cells, columns.get("qualification")), cell(cells, columns.get("playoff_out")),
                        cell(cells, columns.get("cup"))));
            }
        }
        return history;
    }

    // ------------------------------------------------------------------ Cells

    private static JsonNode firstRow(JsonNode response) {
        for (JsonNode region : response.path("data").path("regions")) {
            for (JsonNode row : region.path("rows")) {
                return row;
            }
        }
        return null;
    }

    private static List<String> allTexts(JsonNode row) {
        List<String> texts = new ArrayList<>();
        for (JsonNode cell : row.path("cells")) {
            texts.addAll(texts(cell));
        }
        return texts;
    }

    /** The texts of a cell joined with «, », or {@code null} if it is empty. */
    private static String cell(JsonNode cells, Integer index) {
        if (index == null) {
            return null;
        }
        String text = String.join(", ", texts(cells.path(index)).stream().filter(t -> !t.isBlank()).toList());
        return text.isEmpty() ? null : text;
    }

    private static String text(JsonNode cell) {
        return String.join(" ", texts(cell)).strip();
    }

    private static List<String> texts(JsonNode cell) {
        List<String> texts = new ArrayList<>();
        JsonNode text = cell.path("text");
        if (text.isArray()) {
            text.forEach(x -> texts.add(x.isNull() ? "" : x.asText().strip()));
        } else if (text.isTextual()) {
            texts.add(text.asText().strip());
        }
        return texts;
    }

    private static SuUnavailable unexpected(String reason) {
        return new SuUnavailable("Unexpected response from swiss unihockey: " + reason);
    }
}
