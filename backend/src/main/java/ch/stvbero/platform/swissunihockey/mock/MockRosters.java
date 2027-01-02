package ch.stvbero.platform.swissunihockey.mock;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

/**
 * The players of the mock. <b>All names are invented</b>: first name and surname are drawn from two lists by the team ID,
 * so they are the same on every start. Within a team every surname exists once, so the «A. Muster» of a match report
 * belongs to one player. None of the surnames is one of the people of the club data set ({@code ClubSeed}): a goal is
 * never counted for one of them by chance (ERR-29).
 */
final class MockRosters {

    /** Field players, the best scorer first; after them come the goalies. */
    static final int FIELD_PLAYERS = 9;
    private static final int GOALIES = 2;
    private static final int FEWEST_FIELD_PLAYERS = 6;

    private static final List<String> MEN = List.of("Aaron", "Basil", "Claudio", "Dario", "Enea", "Flavio", "Gregor",
            "Henrik", "Ilja", "Janosch", "Konrad", "Lionel", "Marino", "Nevio", "Orlando", "Pirmin", "Quentin",
            "Ramon", "Silas", "Tizian", "Ueli", "Vincent", "Wendelin", "Xaver");
    private static final List<String> WOMEN = List.of("Alessia", "Bettina", "Carmen", "Delia", "Elin", "Flurina",
            "Gianna", "Helena", "Ilona", "Jael", "Kira", "Leonie", "Malin", "Nora", "Oriana", "Paula", "Ronja",
            "Seraina", "Tabea", "Ursina", "Valerie", "Wanda", "Xenia", "Yara");
    private static final List<String> LAST_NAMES = List.of("Steinbach", "Nusstal", "Juchacher", "Mooshof",
            "Oberwiler", "Juchbach", "Moosbach", "Juchhof", "Zelgwiler", "Tanntal", "Oberauer", "Zelgauer",
            "Rebwiler", "Ackerhof", "Dornhof", "Vorderhof", "Steinhof", "Chellauer", "Weidegger", "Haseltal",
            "Rebauer", "Tannegger", "Weidtal", "Dornbach", "Eggental", "Nussegger", "Ackerbach", "Birkental",
            "Quelltal", "Rebmatter", "Grundhof", "Dornacher", "Grundbach", "Unterauer", "Moosacher", "Kirschtal",
            "Auweid", "Bergau", "Dachslen", "Erlenau", "Fluhbach", "Gerstau", "Hofweid", "Isenbach", "Kornau",
            "Lochmatt", "Matthof", "Oedwil", "Riedhof", "Sonnau", "Talbach", "Wiesbach", "Zielbach", "Buchweid",
            "Farnau", "Heuberg", "Kleehof", "Rossau");

    record Player(String firstName, String lastName, int number) {

        String fullName() {
            return firstName + " " + lastName;
        }

        String reportName() {
            return firstName.charAt(0) + ". " + lastName;
        }
    }

    private MockRosters() {
    }

    /** The squad of a team in a season. The best scorer wears another number in every second season. */
    static List<Player> squad(MockGroups.Team team, boolean women, int season) {
        Random random = new Random(team.suTeamId() * 31L + 5);
        List<String> firstNames = new ArrayList<>(women ? WOMEN : MEN);
        List<String> lastNames = new ArrayList<>(LAST_NAMES);
        Collections.shuffle(firstNames, random);
        Collections.shuffle(lastNames, random);
        Set<Integer> numbers = new HashSet<>();
        List<Player> players = new ArrayList<>();
        int other = number(random, numbers);
        for (int i = 0; i < FIELD_PLAYERS + GOALIES; i++) {
            int number = number(random, numbers);
            players.add(new Player(firstNames.get(i), lastNames.get(i), i == 0 && season % 2 == 1 ? other : number));
        }
        return players;
    }

    private static int number(Random random, Set<Integer> taken) {
        while (true) {
            int number = 2 + random.nextInt(97);
            if (taken.add(number)) {
                return number;
            }
        }
    }

    /** Who plays in a match: most of the field players, the best first, and one goalie at the end. */
    static List<Player> present(List<Player> squad, int suMatchId, boolean home) {
        Random random = new Random(suMatchId * 2L + (home ? 0 : 1));
        List<Player> present = new ArrayList<>(squad.subList(0, FIELD_PLAYERS));
        for (int i = FIELD_PLAYERS - 1; i >= 0; i--) {
            if (present.size() > FEWEST_FIELD_PLAYERS && random.nextInt(8) == 0) {
                present.remove(i);
            }
        }
        present.add(squad.get(FIELD_PLAYERS + random.nextInt(GOALIES)));
        return present;
    }
}
