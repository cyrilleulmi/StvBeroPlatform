package ch.stvbero.platform.swissunihockey.mock;

import java.util.List;

/**
 * Who plays against whom in the mock (docs/test-data.md, mocked swiss unihockey): the ten teams of the club with the
 * team IDs and names swiss unihockey gives them, each in a group of its own with opponents from the region. Clubs and
 * halls are real, as in the public match lists; which team meets which, strengths and results are invented.
 */
final class MockGroups {

    /** The club as swiss unihockey calls it. */
    static final String CLUB = "Eintracht Beromünster";

    /** A hall with its coordinates, as swiss unihockey delivers them. */
    record Hall(String name, String town, double latitude, double longitude) {
    }

    /** A team at swiss unihockey. {@code strength}: 0 is the average of its group. */
    record Team(int suTeamId, String name, int strength) {
    }

    /**
     * A group.
     *
     * @param nr     1 to 10, part of the match IDs: never change it
     * @param name   the team of the club in the team list, e.g. «Damen KF 1. Liga»
     * @param league e.g. «Junioren B Regional», as in the title of the table
     * @param shift  weeks by which its match days lie behind those of the other groups
     * @param goals  goals an average team scores per match
     * @param cup    whether the team of the club plays a cup match in summer
     * @param teams  the team of the club first
     */
    record Group(int nr, String name, String league, String group, boolean women, int shift, double goals,
                 boolean cup, List<Team> teams) {

        Team own() {
            return teams.get(0);
        }
    }

    static final Hall HOME = new Hall("Oberstufenschulhaus", "Beromünster", 47.20666833, 8.188356);

    static final List<Hall> AWAY = List.of(
            new Hall("Sporthalle Waltenschwil", "Waltenschwil", 47.33333333, 8.3019755),
            new Hall("Kalofenhalle", "Grosswangen", 47.12966333, 8.04942467),
            new Hall("Turnhalle G", "Merenschwand", 47.259405, 8.37492),
            new Hall("Berghof", "Wolhusen", 47.06166585, 8.0715332),
            new Hall("Zendenfrei", "Obfelden", 47.261995, 8.42508283),
            new Hall("Sporthalle Kottenmatte", "Sursee", 47.17366536, 8.09291636),
            new Hall("In Puls", "Hildisrieden", 47.149605, 8.227678),
            new Hall("Sporthalle Hofstatt", "Kaisten", 47.54083252, 8.03194987),
            new Hall("Suhrenmatte", "Buchs AG", 47.39366667, 8.076),
            new Hall("MZH Walterswil", "Walterswil", 47.328765, 7.969089),
            new Hall("3fach Turnhalle Morgenweg", "Schötz", 47.171348, 7.99079),
            new Hall("SICKINGA-Sporthallen", "Untersiggenthal", 47.4992115, 8.25802317),
            new Hall("Färberacker", "Unterkulm", 47.31217, 8.11708367));

    /** In the order in which swiss unihockey lists the teams of the club. */
    static final List<Group> ALL = List.of(
            group(1, 428216, "Herren KF 3. Liga", "Herren KF 3. Liga", "Gruppe 6", false, 0, 5.5, true, CLUB, 1,
                    "Richenthal Cannibals", "UHC Pinguin Schötz", "Unihockey Ruswil", "UHC Wolhusen",
                    "Yetis Hildisrieden", "Unihockey TV Grosswangen", "UHC JW Sursee 86", "Blue Sharks Waltenschwil",
                    "Floorball Albis"),
            group(2, 428649, "Herren KF 4. Liga II", "Herren KF 4. Liga", "Gruppe 9", false, 1, 6, false,
                    CLUB + " II", -1, "Richenthal Cannibals II", "ESV Eschenbach", "Unihockey Ruswil II",
                    "UHC Wolhusen II", "Yetis Hildisrieden II", "Black Creek Schwarzenbach", "HC Weggis-Küssnacht",
                    "R.Z. Merenschwand", "Floorball Albis II"),
            group(5, 428055, "Junioren A", "Junioren A Regional", "Gruppe 3", false, 0, 6.5, false, CLUB, 1,
                    "UHC Wolhusen", "Unihockey TV Grosswangen", "UHC JW Sursee 86", "Unihockey Limmattal",
                    "ESV Eschenbach", "Blue Sharks Waltenschwil", "UHC Pinguin Schötz"),
            group(6, 428960, "Junioren B", "Junioren B Regional", "Gruppe 6", false, 1, 6.5, false, CLUB, 0,
                    "Yetis Hildisrieden", "UHC Wolhusen", "R.Z. Merenschwand", "Blue Sharks Waltenschwil",
                    "UHC JW Sursee 86", "UHC Pinguin Schötz", "Floorball Albis"),
            group(7, 428603, "Junioren C", "Junioren C Regional", "Gruppe 8", false, 2, 7, false, CLUB, 2,
                    "Unihockey Ruswil", "UHC Wolhusen", "Unihockey TV Grosswangen", "Yetis Hildisrieden",
                    "UHC JW Sursee 86", "HC Weggis-Küssnacht", "ESV Eschenbach"),
            group(8, 422353, "Junioren D", "Junioren D Regional", "Gruppe 12", false, 1, 7, false, CLUB, -1,
                    "UHC JW Sursee 86", "UHC Pinguin Schötz", "R.Z. Merenschwand", "Unihockey Ruswil",
                    "Black Creek Schwarzenbach", "Floorball Albis", "UHC Wolhusen"),
            group(9, 432685, "Junioren E", "Junioren E Regional", "Gruppe 11", false, 0, 7.5, false, CLUB, 0,
                    "Yetis Hildisrieden", "UHC JW Sursee 86", "Blue Sharks Waltenschwil", "Unihockey TV Grosswangen",
                    "Unihockey Ruswil", "ESV Eschenbach", "UHC Pinguin Schötz"),
            damen1(),
            group(4, 432100, "Damen KF 3. Liga II", "Damen KF 3. Liga", "Gruppe 4", true, 2, 4.5, false,
                    CLUB + " II", 1, "ESV Eschenbach", "UHC Pinguin Schötz", "Black Creek Schwarzenbach",
                    "HC Weggis-Küssnacht", "Unihockey Limmattal", "UH Eagles Sementina", "Unihockey Ruswil",
                    "UHC JW Sursee 86 II", "Unihockey TV Grosswangen"),
            group(10, 430452, "Juniorinnen B", "Juniorinnen B Regional", "Gruppe 2", true, 2, 5.5, false, CLUB, 1,
                    "Red Devils March-Höfe", "UHC JW Sursee 86", "Vipers InnerSchwyz", "ESV Eschenbach",
                    "UH Appenzell", "UHCevi Gossau", "Unihockey Limmattal"));

    private MockGroups() {
    }

    static Group byNr(int nr) {
        return ALL.stream().filter(g -> g.nr() == nr).findFirst().orElse(null);
    }

    static Group ofTeam(int suTeamId) {
        return ALL.stream().filter(g -> g.teams().stream().anyMatch(t -> t.suTeamId() == suTeamId)).findFirst()
                .orElse(null);
    }

    /** The group of «Damen KF 1. Liga» is known from the public table, with the team IDs of the opponents. */
    private static Group damen1() {
        return new Group(3, "Damen KF 1. Liga", "Damen KF 1. Liga", "Gruppe 2", true, 1, 4.5, true, List.of(
                new Team(428361, CLUB, 1),
                new Team(428848, "UHCevi Gossau", 3),
                new Team(431862, "Chilis Rümlang-Regensdorf", 2),
                new Team(431422, "UH Appenzell II", 1),
                new Team(428705, "Red Devils March-Höfe", 1),
                new Team(428151, "Vipers InnerSchwyz", 0),
                new Team(429496, "I. M. Davos-Klosters", 0),
                new Team(432241, "Legion Wasserschloss", -2),
                new Team(431767, "Wild Goose", -2),
                new Team(1256, "UHC Winterthur United", -3)));
    }

    /** Opponents with made-up team IDs: 990000 plus a hundred per group, which no real team has. */
    private static Group group(int nr, int ownId, String name, String league, String group, boolean women, int shift,
                               double goals, boolean cup, String ownName, int ownStrength, String... opponents) {
        List<Team> teams = new java.util.ArrayList<>();
        teams.add(new Team(ownId, ownName, ownStrength));
        for (int i = 0; i < opponents.length; i++) {
            teams.add(new Team(990000 + nr * 100 + i + 1, opponents[i], 3 - (i * 7 + nr) % 7));
        }
        return new Group(nr, name, league, group, women, shift, goals, cup, List.copyOf(teams));
    }
}
