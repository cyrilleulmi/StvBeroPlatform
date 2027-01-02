package ch.stvbero.platform.swissunihockey;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;

/**
 * HTTP access to the swiss unihockey API. Without CDI, so that the test can run it against a local server
 * with recorded responses (F-07, criterion 2).
 * <p>
 * It fetches the match list of a team ({@code GET <base>/games?mode=team&team_id=…&season=…}), the league table
 * ({@code GET <base>/rankings?team_id=…&season=…}, F-17), the teams of the club
 * ({@code GET <base>/teams?mode=by_club&club_id=…&season=…}, SUH-02) and, for the team analysis (SUH-17), match
 * reports, earlier matches between two teams and the earlier seasons of a team.
 * Every failure (network, timeout, HTTP status other than 200, no JSON, unexpected table) becomes
 * {@link SuUnavailable} (SUH-09); HTTP 404 is its kind {@link SuNotFound}.
 * <p>
 * With a cache directory, a response is reused for {@code cacheTtl} instead of asking again (SUH-14): in
 * {@code dev} every restart loads the club data, and the free interface should not be asked each time.
 */
public class SuApi {

    /** How many earlier matches between two teams are asked for (SUH-17). */
    static final int ENCOUNTERS = 20;

    /** What {@code /games/:id/summary} says for a match without a report (seen live on 28.12.2026, a forfeit). */
    private static final String NO_REPORT = "Only for finished games";

    private final URI base;
    private final Duration timeout;
    private final Path cacheDir;
    private final Duration cacheTtl;
    private final HttpClient http;
    private final ObjectMapper json = new ObjectMapper();

    /** @param base e.g. {@code https://wc.swissunihockey.ch}, without a trailing slash */
    public SuApi(URI base, Duration timeout) {
        this(base, timeout, null, Duration.ZERO);
    }

    /**
     * @param cacheDir directory for cached responses, or {@code null} for no cache
     * @param cacheTtl how long a cached response is reused
     */
    public SuApi(URI base, Duration timeout, Path cacheDir, Duration cacheTtl) {
        this.base = base;
        this.timeout = timeout;
        this.cacheDir = cacheDir;
        this.cacheTtl = cacheTtl;
        this.http = HttpClient.newBuilder().connectTimeout(timeout).followRedirects(HttpClient.Redirect.NORMAL)
                .build();
    }

    public List<SuMatch> matches(int suTeamId, int season, LocalDate today) {
        return SuTable.matches(get("/games?mode=team&team_id=" + suTeamId + "&season=" + season
                + "&games_per_page=500&locale=de_CH"), today);
    }

    /**
     * League data of a team (F-17): the league table ({@code GET <base>/rankings?team_id=…&season=…}), with the
     * match list asked for before ({@link #matches}).
     */
    public SuLeague league(int suTeamId, int season, List<SuMatch> matches) {
        SuLeague ranking = SuRanking.league(get("/rankings?team_id=" + suTeamId + "&season=" + season
                + "&locale=de_CH"));
        return new SuLeague(ranking.league(), ranking.group(), ranking.table(), matches);
    }

    /** The report of a finished match (SUH-17): {@code GET <base>/games/:id/summary}. */
    public SuMatchReport report(int suMatchId) {
        return SuReport.report(suMatchId, get("/games/" + suMatchId + "/summary?locale=de_CH", NO_REPORT));
    }

    /**
     * The line-up of one team in a match with the jersey numbers (SUH-17):
     * {@code GET <base>/games/:id/teams/:index/players}. Index 0 is the home team, 1 the away team, although the
     * interface calls the value {@code is_home} (checked live on 29.11.2026 with a match in each direction).
     */
    public SuLineup lineup(int suMatchId, boolean home) {
        return SuReport.lineup(suMatchId, get("/games/" + suMatchId + "/teams/" + (home ? 0 : 1)
                + "/players?locale=de_CH"));
    }

    /**
     * The competition of a match (SUH-17, E-201): the subtitle of {@code GET <base>/games/:id}, «Herren KF 3. Liga
     * Gruppe 6 Runde 1 2026/27» or «Mobiliar Ligacup Männer 1/64-Final 2026/27» (checked live on 30.11.2026).
     */
    public String competition(int suMatchId) {
        return SuReport.competition(suMatchId, get("/games/" + suMatchId + "?locale=de_CH"));
    }

    /**
     * Earlier matches between the two teams of a match, over the seasons (SUH-17):
     * {@code GET <base>/games?mode=direct&game_id=…}. The interface only takes a match, not two teams.
     */
    public List<SuEncounter> encounters(int suMatchId, LocalDate today) {
        return SuReport.encounters(get("/games?mode=direct&game_id=" + suMatchId + "&amount=" + ENCOUNTERS
                + "&locale=de_CH"), today);
    }

    /** How a team did in the earlier seasons (SUH-17): {@code GET <base>/teams/:id/statistics}. */
    public List<SuSeasonRecord> history(int suTeamId) {
        return SuReport.history(get("/teams/" + suTeamId + "/statistics?locale=de_CH"));
    }

    /**
     * The teams of a club in a season (SUH-02). The answer is a «dropdown»:
     * {@code entries[].text} is the name, {@code entries[].set_in_context.team_id} the team ID (recorded live on
     * 21.11.2026).
     */
    public List<SuClubTeam> clubTeams(int clubId, int season) {
        return clubTeams(get("/teams?mode=by_club&club_id=" + clubId + "&season=" + season + "&locale=de_CH"));
    }

    static List<SuClubTeam> clubTeams(JsonNode response) {
        JsonNode entries = response.path("entries");
        if (!entries.isArray()) {
            throw new SuUnavailable("Unexpected response from swiss unihockey: team list without entries");
        }
        List<SuClubTeam> teams = new ArrayList<>();
        for (JsonNode entry : entries) {
            JsonNode id = entry.path("set_in_context").path("team_id");
            String name = entry.path("text").asText("").strip();
            if (id.canConvertToInt() && id.asInt() > 0 && !name.isEmpty()) {
                teams.add(new SuClubTeam(id.asInt(), name));
            }
        }
        return teams;
    }

    private JsonNode get(String pathAndQuery) {
        return get(pathAndQuery, null);
    }

    /** @param none the text with which swiss unihockey says that it has none, or {@code null} */
    private JsonNode get(String pathAndQuery, String none) {
        URI uri = URI.create(base.toString().replaceAll("/+$", "") + pathAndQuery);
        String cached = cached(uri);
        if (cached != null) {
            try {
                return json.readTree(cached);
            } catch (JsonProcessingException e) {
                // unreadable cache entry: ask again
            }
        }
        HttpRequest request = HttpRequest.newBuilder(uri).timeout(timeout)
                .header("Accept", "application/json").GET().build();
        HttpResponse<String> response;
        try {
            response = http.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (IOException e) {
            throw new SuUnavailable("swiss unihockey not reachable: " + e.getMessage(), e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new SuUnavailable("Request to swiss unihockey interrupted", e);
        }
        if (response.statusCode() == 404) {
            // «Team not found» and the like: an answer, not an outage (SUH-17)
            throw new SuNotFound("swiss unihockey answered with HTTP 404");
        }
        if (none != null && response.statusCode() < 500 && response.body().contains(none)) {
            // A forfeit has a result but never a report: an answer, not an outage (SUH-18)
            throw new SuNotFound("swiss unihockey has none: " + none);
        }
        if (response.statusCode() != 200) {
            throw new SuUnavailable("swiss unihockey answered with HTTP " + response.statusCode());
        }
        JsonNode tree;
        try {
            tree = json.readTree(response.body());
        } catch (JsonProcessingException e) {
            throw new SuUnavailable("Unexpected response from swiss unihockey: not JSON", e);
        }
        store(uri, response.body());
        return tree;
    }

    // ------------------------------------------------------------------ Cache (SUH-14)

    private String cached(URI uri) {
        if (cacheDir == null) {
            return null;
        }
        Path file = cacheDir.resolve(fileName(uri));
        try {
            if (Files.isRegularFile(file)
                    && Files.getLastModifiedTime(file).toInstant().plus(cacheTtl).isAfter(Instant.now())) {
                return Files.readString(file, StandardCharsets.UTF_8);
            }
        } catch (IOException e) {
            // no usable cache entry: ask swiss unihockey
        }
        return null;
    }

    private void store(URI uri, String body) {
        if (cacheDir == null) {
            return;
        }
        try {
            Files.createDirectories(cacheDir);
            Files.writeString(cacheDir.resolve(fileName(uri)), body, StandardCharsets.UTF_8);
        } catch (IOException e) {
            // the cache is a convenience; without it the next call simply asks again
        }
    }

    private static String fileName(URI uri) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(uri.toString().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash, 0, 16) + ".json";
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
