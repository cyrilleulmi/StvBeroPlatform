package ch.stvbero.platform.swissunihockey;

import java.util.List;

/**
 * The line-up of one team in a match as swiss unihockey (or the simulator) delivers it (SUH-17): who played, with
 * which jersey number. Many matches of the lower leagues have none; then {@link #players()} is empty.
 *
 * @param team the team as written in the title of the line-up («Aufstellung UHC Musterdorf»), or {@code null}
 */
public record SuLineup(int suMatchId, String team, List<Player> players) {

    public SuLineup {
        players = List.copyOf(players);
    }

    /**
     * @param number   jersey number in this match, or {@code null} if none is given
     * @param name     first name and surname, e.g. «Anna Muster»
     * @param position e.g. «Stürmerin», or {@code null}
     */
    public record Player(Integer number, String name, String position) {
    }
}
