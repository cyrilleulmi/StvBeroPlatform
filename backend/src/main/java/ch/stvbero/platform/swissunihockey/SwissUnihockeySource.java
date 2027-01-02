package ch.stvbero.platform.swissunihockey;

import java.util.List;

/**
 * Where the sync gets the matches from (SUH-01): the swiss unihockey API ({@link SuApiSource}), in the test
 * environments the mock ({@code mock.SuMock}, club data set) or the {@link SuSimulator} (test data set). Inject this
 * interface; {@link SuSource} picks.
 */
public interface SwissUnihockeySource {

    /**
     * All matches of a team in a season.
     *
     * @param suTeamId team ID at swiss unihockey
     * @param season   start year of the season, e.g. 2026 for 2026/27
     * @throws SuUnavailable if swiss unihockey does not answer or delivers something unexpected (SUH-09)
     */
    List<SuMatch> matches(int suTeamId, int season);

    /**
     * League data of a team in a season (F-17): league, group, table and the matches of the team.
     *
     * @throws SuUnavailable if swiss unihockey does not answer or delivers something unexpected (SUH-09)
     */
    SuLeague league(int suTeamId, int season);

    /**
     * The same for whoever has the match list already, so that it is not asked for twice (SUH-19): only league, group
     * and table come from swiss unihockey. A source that has all of it at hand may deliver its own matches.
     *
     * @param matches the match list of the team, {@link #matches}
     * @throws SuUnavailable if swiss unihockey does not answer or delivers something unexpected (SUH-09)
     */
    default SuLeague league(int suTeamId, int season, List<SuMatch> matches) {
        return league(suTeamId, season);
    }

    /**
     * The teams of the club in a season, in the order swiss unihockey lists them (SUH-02): the choice in the
     * link dialog.
     *
     * @throws SuUnavailable if swiss unihockey does not answer or delivers something unexpected (SUH-09)
     */
    List<SuClubTeam> clubTeams(int season);

    /**
     * The report of a finished match with its goals and penalties (SUH-17).
     *
     * @throws SuUnavailable if swiss unihockey does not answer or delivers something unexpected (SUH-09)
     */
    SuMatchReport report(int suMatchId);

    /**
     * The line-up of the home or the away team in a match, with the jersey numbers (SUH-17). Empty if swiss
     * unihockey has none for the match.
     *
     * @throws SuUnavailable if swiss unihockey does not answer or delivers something unexpected (SUH-09)
     */
    SuLineup lineup(int suMatchId, boolean home);

    /**
     * The competition a match belongs to, as swiss unihockey names it (SUH-17, E-201): «Herren KF 3. Liga Gruppe 6
     * Runde 1 2026/27» or «Mobiliar Ligacup Männer 1/64-Final 2026/27». Empty if it names none. The match list
     * does not say it.
     *
     * @throws SuUnavailable if swiss unihockey does not answer or delivers something unexpected (SUH-09)
     */
    String competition(int suMatchId);

    /**
     * Earlier matches between the two teams of a match, over the seasons, the latest first (SUH-17).
     *
     * @throws SuUnavailable if swiss unihockey does not answer or delivers something unexpected (SUH-09)
     */
    List<SuEncounter> encounters(int suMatchId);

    /**
     * How a team did in the earlier seasons, the latest first (SUH-17).
     *
     * @throws SuUnavailable if swiss unihockey does not answer or delivers something unexpected (SUH-09)
     */
    List<SuSeasonRecord> history(int suTeamId);
}
