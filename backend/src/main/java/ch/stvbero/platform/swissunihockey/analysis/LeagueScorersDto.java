package ch.stvbero.platform.swissunihockey.analysis;

import org.eclipse.microprofile.openapi.annotations.media.Schema;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * The scorers of the whole group of a team (SUH-18), counted from the match reports.
 *
 * @param linked      whether the team is linked with swiss unihockey; otherwise everything else is empty
 * @param loadedAt    when swiss unihockey was last asked for a match list of the group, {@code null} if never
 * @param complete    {@code false} if a part is missing: not reachable (SUH-09) or still loading
 * @param loading     whether the rest is being loaded in the background (SUH-19)
 * @param reloadAfterSeconds when an open page asks again, {@code null} if nothing new is expected today (SUH-19)
 * @param matches     played matches of the group
 * @param withReport  how many of them have goals in their report
 * @param goals       goals of the played matches, from the results
 * @param goalsNamed  how many of them have a scorer with a name in a report
 * @param scorers     everyone with a point, most points first
 */
@Schema(name = "LeagueScorers")
public record LeagueScorersDto(UUID teamId, String teamName, boolean linked, String league, String group,
                               OffsetDateTime loadedAt, boolean complete, boolean loading,
                               Integer reloadAfterSeconds, int matches, int withReport, int goals, int goalsNamed,
                               List<Row> scorers) {

    /**
     * @param rank     the same rank for the same points and goals
     * @param name     as in the reports, e.g. «A. Muster»
     * @param suTeamId her team at swiss unihockey, if the table says so
     * @param own      whether she plays in the own team
     */
    @Schema(name = "LeagueScorer")
    public record Row(int rank, String name, String team, Integer suTeamId, boolean own, int goals, int assists,
                      int points) {
    }
}
