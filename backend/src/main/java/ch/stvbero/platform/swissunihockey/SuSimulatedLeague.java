package ch.stvbero.platform.swissunihockey;

import ch.stvbero.platform.core.clock.BackendClock;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Random;
import java.util.Set;

/**
 * The whole group of Team 1 in the simulator (docs/test-data.md, simulated league): the matches of the other seven
 * teams among each other, a cup match in the summer before the championship, some matches of the season before,
 * the reports of all played matches, earlier matches between two teams and the earlier seasons of every team. With
 * it the team analysis (SUH-17) has something to show for every team of the table and for every time span. The
 * results of the championship add up to the table of {@link SuSimulator#SEED_LEAGUE}.
 * <p>
 * The reports are made up by a fixed rule from the result and the match ID ({@link #report}), so they are the same
 * on every start: the first player of a team scores most often. Every team has a line-up of five players with
 * jersey numbers ({@link #lineup}); one of them changed the number during the season.
 */
final class SuSimulatedLeague {

    /**
     * A player of a team: in the line-up with first name, surname and jersey number, in the match report as
     * «A. Muster».
     */
    record Player(String firstName, String lastName, int number) {

        String reportName() {
            return firstName.charAt(0) + ". " + lastName;
        }
    }

    /** A team of the group: its ID and name at swiss unihockey, its hall and who scores, the best first. */
    record Club(int suTeamId, String name, String hall, String location, List<Player> roster) {

        /** The players as the match reports write them. */
        List<String> players() {
            return roster.stream().map(Player::reportName).toList();
        }
    }

    private static Player p(String firstName, String lastName, int number) {
        return new Player(firstName, lastName, number);
    }

    private static final Club TEAM_1 = new Club(SuSimulator.TEAM_1, "Team 1", "Sporthalle Nord", "Beromünster",
            List.of(p("Anna", "Muster", 7), p("Lea", "Graf", 11), p("Mia", "Frei", 4), p("Sara", "Brun", 9),
                    p("Nina", "Roth", 15)));
    private static final Club MUSTERDORF = new Club(900011, "UHC Musterdorf", "Sporthalle Seefeld", "Musterdorf",
            List.of(p("Reto", "Zeller", 19), p("Tim", "Amrein", 8), p("Dario", "Gisler", 21),
                    p("Pascal", "Stalder", 5), p("Fabio", "Imhof", 13)));
    private static final Club BEISPIELSTADT = new Club(900012, "Unihockey Beispielstadt", "Stadthalle",
            "Beispielstadt", List.of(p("Marco", "Arnold", 10), p("Simon", "Bieri", 17), p("Jonas", "Odermatt", 3),
            p("Luca", "Wicki", 22), p("Carlo", "Felber", 6)));
    private static final Club SEETAL = new Club(900013, "Floorball Seetal", "Seehalle", "Seetal",
            List.of(p("Nico", "Rast", 14), p("Elias", "Kunz", 2), p("Beat", "Achermann", 23), p("Gian", "Hodel", 7),
                    p("Oliver", "Lang", 18)));
    private static final Club WALDBERG = new Club(900014, "UHC Waldberg", "Mehrzweckhalle Waldberg", "Waldberg",
            List.of(p("Hannes", "Portmann", 12), p("Kevin", "Emmenegger", 20), p("Valentin", "Stadelmann", 4),
                    p("Ivo", "Lustenberger", 16), p("Adrian", "Zemp", 9)));
    private static final Club BERGDORF = new Club(900015, "Unihockey Bergdorf", "Turnhalle Bergdorf", "Bergdorf",
            List.of(p("Urs", "Bachmann", 11), p("Walter", "Estermann", 24), p("Yannick", "Galliker", 8),
                    p("Remo", "Troxler", 15), p("Michael", "Vogel", 5)));
    private static final Club HUEGELWIL = new Club(900016, "STV Hügelwil", "Turnhalle Hügelwil", "Hügelwil",
            List.of(p("Lars", "Schmid", 6), p("Dominik", "Burri", 13), p("Stefan", "Hunkeler", 21),
                    p("Thomas", "Marti", 10), p("Janik", "Ziswiler", 3)));
    private static final Club TALMATT = new Club(900017, "UH Talmatt", "Turnhalle Talmatt", "Talmatt",
            List.of(p("Colin", "Koch", 19), p("Florian", "Egli", 7), p("Noah", "Hess", 14),
                    p("Patrick", "Lötscher", 2), p("Erik", "Wolf", 25)));

    /** «Reto Zeller» of «UHC Musterdorf» wore the 9 until the end of October and the 19 since: a change to show. */
    private static final int ZELLER_BEFORE = 9;
    private static final Instant ZELLER_CHANGE = at(2026, 11, 1, 0, 0);

    static final List<Club> CLUBS = List.of(TEAM_1, MUSTERDORF, BEISPIELSTADT, SEETAL, WALDBERG, BERGDORF,
            HUEGELWIL, TALMATT);

    /** The matches without Team 1: six rounds played, then the three pairs that have not met yet. */
    private static final List<SuMatch> OTHERS = List.of(
            match(5000101, at(2026, 9, 19, 16, 0), BEISPIELSTADT, MUSTERDORF, "3:5"),
            match(5000102, at(2026, 9, 20, 10, 0), SEETAL, BERGDORF, "3:1"),
            match(5000103, at(2026, 9, 20, 14, 0), WALDBERG, TALMATT, "1:1"),
            match(5000104, at(2026, 10, 3, 14, 0), BERGDORF, HUEGELWIL, "3:1"),
            match(5000105, at(2026, 10, 3, 17, 0), MUSTERDORF, WALDBERG, "7:3"),
            match(5000106, at(2026, 10, 4, 13, 0), SEETAL, BEISPIELSTADT, "3:8"),
            // The same day as 5000110 and 5000111: a day with two matches for both of its teams (E-201)
            match(5000107, at(2026, 10, 24, 11, 0), BERGDORF, MUSTERDORF, "3:9"),
            match(5000108, at(2026, 10, 18, 10, 0), BEISPIELSTADT, WALDBERG, "5:3"),
            match(5000109, at(2026, 10, 18, 14, 0), HUEGELWIL, TALMATT, "3:3"),
            match(5000110, at(2026, 10, 24, 14, 0), BERGDORF, BEISPIELSTADT, "7:5"),
            match(5000111, at(2026, 10, 24, 17, 0), HUEGELWIL, MUSTERDORF, "3:3"),
            match(5000112, at(2026, 10, 25, 14, 0), TALMATT, SEETAL, "3:6"),
            match(5000113, at(2026, 11, 7, 16, 0), BEISPIELSTADT, TALMATT, "3:2"),
            match(5000114, at(2026, 11, 8, 10, 0), HUEGELWIL, SEETAL, "2:6"),
            match(5000115, at(2026, 11, 8, 14, 0), WALDBERG, BERGDORF, "6:2"),
            match(5000116, at(2026, 11, 14, 14, 0), HUEGELWIL, BEISPIELSTADT, "4:5"),
            match(5000117, at(2026, 11, 14, 17, 0), SEETAL, WALDBERG, "5:7"),
            match(5000118, at(2026, 11, 15, 14, 0), TALMATT, MUSTERDORF, "2:8"),
            match(5000119, at(2026, 11, 28, 14, 0), BERGDORF, TALMATT, null),
            match(5000120, at(2026, 11, 28, 17, 0), HUEGELWIL, WALDBERG, null),
            match(5000121, at(2026, 11, 29, 14, 0), MUSTERDORF, SEETAL, null));

    /** The season the simulator delivers as the current one; every season before is an earlier one. */
    static final int SEASON = 2026;

    /**
     * A cup match in summer: swiss unihockey lists it in the season 2026/27, the team analysis counts it for the
     * season before, because it is played before 1 September (E-194).
     */
    private static final List<SuMatch> CUP = List.of(
            match(5000090, at(2026, 8, 22, 18, 0), MUSTERDORF, TALMATT, "9:4"));

    /** Matches of the season 2025/26, the earliest first: Team 1 and its two next opponents. */
    private static final List<SuMatch> PREVIOUS = List.of(
            match(4900003, at(2025, 10, 18, 14, 0), TALMATT, MUSTERDORF, "1:4"),
            match(4900008, at(2025, 11, 8, 13, 30), MUSTERDORF, TEAM_1, "7:3"),
            match(4900012, at(2025, 11, 29, 16, 30), TEAM_1, BEISPIELSTADT, "5:5"),
            match(4900015, at(2025, 12, 13, 14, 0), MUSTERDORF, BEISPIELSTADT, "6:2"),
            match(4900021, at(2026, 2, 14, 15, 0), TEAM_1, MUSTERDORF, "4:5"),
            match(4900030, at(2026, 3, 21, 11, 0), BEISPIELSTADT, TEAM_1, "2:4"));

    /** A match of the season 2024/25, only known to the «Direktbegegnungen». */
    private static final List<SuEncounter> OLDER = List.of(
            new SuEncounter(4800017, at(2025, 1, 25, 10, 0), "Team 1", "UHC Musterdorf", "6:4"));

    /** One played match has no goals in its report, as it happens in the lower leagues. */
    private static final Set<Integer> WITHOUT_GOALS = Set.of(5000103);

    private SuSimulatedLeague() {
    }

    static Club club(int suTeamId) {
        return CLUBS.stream().filter(c -> c.suTeamId() == suTeamId).findFirst().orElse(null);
    }

    private static Club club(String name) {
        return CLUBS.stream().filter(c -> c.name().equals(name)).findFirst().orElse(null);
    }

    /**
     * Every match swiss unihockey lists in the current season: the ones of Team 1 from the league view, the others
     * of the group and the cup match in summer.
     */
    static List<SuMatch> all() {
        List<SuMatch> all = new ArrayList<>(SuSimulator.SEED_LEAGUE.matches());
        all.addAll(OTHERS);
        all.addAll(CUP);
        all.sort(Comparator.comparing(SuMatch::startTime).thenComparing(SuMatch::suMatchId));
        return all;
    }

    /** The matches of every season the simulator knows. */
    private static List<SuMatch> everySeason() {
        List<SuMatch> all = new ArrayList<>(PREVIOUS);
        all.addAll(all());
        return all;
    }

    /**
     * The matches of one team of the group in a season, the earliest first: the current season from
     * {@link #SEASON} on, the season before it, nothing earlier. Empty for every other team ID.
     *
     * @param season start year of the season, as swiss unihockey is asked
     */
    static List<SuMatch> matchesOf(int suTeamId, int season) {
        Club club = club(suTeamId);
        if (club == null || season < SEASON - 1) {
            return List.of();
        }
        return (season >= SEASON ? all() : PREVIOUS).stream()
                .filter(m -> m.homeTeam().equals(club.name()) || m.awayTeam().equals(club.name()))
                .toList();
    }

    static SuMatch match(int suMatchId) {
        return everySeason().stream().filter(m -> m.suMatchId() == suMatchId).findFirst().orElse(null);
    }

    /** The team IDs of the two teams of a match, empty if the match is not one of the group. */
    static List<Integer> teamsOf(int suMatchId) {
        SuMatch match = match(suMatchId);
        if (match == null) {
            return List.of();
        }
        List<Integer> ids = new ArrayList<>();
        for (String name : List.of(match.homeTeam(), match.awayTeam())) {
            Club club = club(name);
            if (club != null) {
                ids.add(club.suTeamId());
            }
        }
        return ids;
    }

    /**
     * The competition of a match as swiss unihockey names it (E-201): the cup match in summer is one of the
     * «Ligacup», every other match one of the group. Empty for a match the simulator does not know.
     */
    static String competition(int suMatchId) {
        SuMatch match = match(suMatchId);
        if (match == null) {
            return "";
        }
        if (CUP.contains(match)) {
            return "Mobiliar Ligacup Männer 1/64-Final 2026/27";
        }
        return "Herren KF 3. Liga Gruppe 1 " + (PREVIOUS.contains(match) ? "2025/26" : "2026/27");
    }

    /**
     * The report of a played match of the group: two periods of twenty minutes (three in the cup), goals in an
     * order and with scorers drawn from the match ID, so the same every time. A match without a result has no
     * report ({@link SuUnavailable}, like «Only for finished games» of the real interface).
     */
    static SuMatchReport report(int suMatchId) {
        SuMatch match = match(suMatchId);
        if (match == null || match.result() == null) {
            throw new SuUnavailable("swiss unihockey has no report for match " + suMatchId + " (simulated)");
        }
        if (WITHOUT_GOALS.contains(suMatchId)) {
            return new SuMatchReport(suMatchId, match.result(), List.of(), List.of(), List.of());
        }
        String[] goals = match.result().split(":");
        int home = Integer.parseInt(goals[0]);
        int away = Integer.parseInt(goals[1]);
        Random random = new Random(suMatchId);
        List<Boolean> order = new ArrayList<>();
        for (int i = 0; i < home + away; i++) {
            order.add(i < home);
        }
        Collections.shuffle(order, random);
        List<Integer> minutes = new ArrayList<>();
        for (int i = 0; i < order.size(); i++) {
            minutes.add(1 + random.nextInt(40));
        }
        Collections.sort(minutes);
        Club homeClub = club(match.homeTeam());
        Club awayClub = club(match.awayTeam());
        List<SuMatchReport.Goal> list = new ArrayList<>();
        int h = 0;
        int a = 0;
        // A cup match has three periods: the same goals, stretched over sixty minutes
        boolean cup = CUP.contains(match);
        if (cup) {
            minutes.replaceAll(minute -> Math.min(60, minute * 3 / 2 + 1));
        }
        int[][] periods = new int[cup ? 3 : 2][2];
        for (int i = 0; i < order.size(); i++) {
            boolean homeScored = order.get(i);
            List<String> players = (homeScored ? homeClub : awayClub).players();
            String scorer = players.get(weighted(random));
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
        for (Club club : List.of(homeClub, awayClub)) {
            int count = random.nextInt(3);
            if (count > 0) {
                penalties.add(new SuMatchReport.Penalty(club.name(), count, 2));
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
        return new SuMatchReport(suMatchId, match.result(), scores, list, penalties);
    }

    /**
     * The line-up of the home or the away team in a match of the group, played or not: its five players with their
     * jersey numbers; in every played match with an odd ID the last two are missing unless they have a point (E-201:
     * in how many matches a player was in the line-up). Empty for every other match.
     */
    static SuLineup lineup(int suMatchId, boolean home) {
        SuMatch match = match(suMatchId);
        Club club = match == null ? null : club(home ? match.homeTeam() : match.awayTeam());
        if (club == null) {
            return new SuLineup(suMatchId, null, List.of());
        }
        // Who has a point in the match played in it
        Set<String> withPoint = new java.util.HashSet<>();
        boolean rest = suMatchId % 2 == 1 && match.result() != null && !WITHOUT_GOALS.contains(suMatchId);
        if (rest) {
            for (SuMatchReport.Goal goal : report(suMatchId).goals()) {
                withPoint.add(goal.scorer());
                withPoint.add(goal.assist());
            }
        }
        List<SuLineup.Player> players = new ArrayList<>();
        for (int i = 0; i < club.roster().size(); i++) {
            Player player = club.roster().get(i);
            if (rest && i >= 3 && !withPoint.contains(club.players().get(i))) {
                continue;
            }
            boolean before = club == MUSTERDORF && player == club.roster().get(0)
                    && match.startTime().isBefore(ZELLER_CHANGE);
            players.add(new SuLineup.Player(before ? ZELLER_BEFORE : player.number(),
                    player.firstName() + " " + player.lastName(), null));
        }
        return new SuLineup(suMatchId, club.name(), players);
    }

    /** Index of the scorer: the first player of a team scores most often (weights 6, 4, 3, 2, 1). */
    private static int weighted(Random random) {
        int x = random.nextInt(16);
        return x < 6 ? 0 : x < 10 ? 1 : x < 13 ? 2 : x < 15 ? 3 : 4;
    }

    /**
     * Earlier matches between the two teams of a match, the latest first: the played ones of this season and of
     * the season before and, for Team 1 against «UHC Musterdorf», one of the season 2024/25.
     */
    static List<SuEncounter> encounters(int suMatchId) {
        SuMatch match = match(suMatchId);
        if (match == null) {
            return List.of();
        }
        Set<String> pair = Set.of(match.homeTeam(), match.awayTeam());
        List<SuEncounter> encounters = new ArrayList<>();
        for (SuMatch m : everySeason()) {
            if (m.result() != null && pair.equals(Set.of(m.homeTeam(), m.awayTeam()))) {
                encounters.add(new SuEncounter(m.suMatchId(), m.startTime(), m.homeTeam(), m.awayTeam(), m.result()));
            }
        }
        OLDER.stream().filter(e -> pair.equals(Set.of(e.homeTeam(), e.awayTeam()))).forEach(encounters::add);
        encounters.sort(Comparator.comparing(SuEncounter::startTime).reversed());
        return encounters;
    }

    /** The seasons of a team of the group: this one with its rank in the table, and the two before. */
    static List<SuSeasonRecord> history(int suTeamId) {
        Club club = club(suTeamId);
        if (club == null) {
            return List.of();
        }
        int index = CLUBS.indexOf(club);
        int rank = SuSimulator.SEED_LEAGUE.table().stream().filter(s -> Integer.valueOf(suTeamId).equals(s.suTeamId()))
                .map(SuStanding::rank).findFirst().orElse(index + 1);
        String league = "Herren KF 3. Liga";
        return List.of(
                new SuSeasonRecord("2026/27", league, rank + ".", null, index % 2 == 0
                        ? "Ligacup Männer 1/32-Final (ausgeschieden)" : "Keine Teilnahme"),
                new SuSeasonRecord("2025/26", league, (1 + (index * 3) % 8) + ".", null,
                        "Ligacup Männer 1/64-Final (ausgeschieden)"),
                new SuSeasonRecord("2024/25", index < 2 ? "Herren KF 4. Liga" : league,
                        (index < 2 ? 1 : 1 + (index * 5) % 8) + ".", null, null));
    }

    private static SuMatch match(int id, Instant start, Club home, Club away, String result) {
        SuMatch plain = new SuMatch(id, start, home.name(), away.name(), home.hall(), home.location(), null, null,
                null, result);
        return new SuMatch(id, start, home.name(), away.name(), home.hall(), home.location(),
                SyncRules.mapsUrl(plain), null, null, result);
    }

    private static Instant at(int year, int month, int day, int hour, int minute) {
        return LocalDateTime.of(year, month, day, hour, minute).atZone(BackendClock.ZONE).toInstant();
    }
}
