package ch.stvbero.platform.swissunihockey.mock;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.MadeUpReport;
import ch.stvbero.platform.swissunihockey.SuClubTeam;
import ch.stvbero.platform.swissunihockey.SuEncounter;
import ch.stvbero.platform.swissunihockey.SuLeague;
import ch.stvbero.platform.swissunihockey.SuLineup;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuMatchReport;
import ch.stvbero.platform.swissunihockey.SuNotFound;
import ch.stvbero.platform.swissunihockey.SuSeasonRecord;
import ch.stvbero.platform.swissunihockey.SuStanding;
import ch.stvbero.platform.swissunihockey.mock.MockGroups.Group;
import ch.stvbero.platform.swissunihockey.mock.MockGroups.Team;
import ch.stvbero.platform.swissunihockey.mock.MockSeason.Fixture;
import ch.stvbero.platform.swissunihockey.mock.MockSeason.Kind;

import java.time.Instant;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * What the mocked swiss unihockey says at a given moment. The matches of a season never change ({@link MockSeason});
 * the moment only decides how much of them is known: a match has its result fifty minutes after its start, and table,
 * reports, line-ups and earlier seasons follow from exactly these results. So the world is never out of date, and on
 * a match day it moves on from match to match. In the summer everything is over and the table is the final one; the
 * next season is known from June on, with matches from September on.
 */
final class MockWorld {

    /** The first season the mock knows. */
    static final int FIRST_SEASON = 2022;
    /** From June on swiss unihockey lists the next season (checked live: cup matches in June 2026). */
    private static final int NEW_SEASON_MONTH = 6;
    private static final int ENCOUNTERS = 20;
    private static final int[] WEIGHTS = {10, 8, 7, 6, 5, 4, 3, 2, 1};

    private MockWorld() {
    }

    /** Start year of the season swiss unihockey plays at this moment. */
    static int season(Instant now) {
        ZonedDateTime day = now.atZone(BackendClock.ZONE);
        return day.getMonthValue() >= NEW_SEASON_MONTH ? day.getYear() : day.getYear() - 1;
    }

    private static List<Fixture> fixtures(Group group, int season, Instant now) {
        return season < FIRST_SEASON || season > season(now) ? List.of() : MockSeason.of(group, season);
    }

    private static Group group(int suTeamId) {
        Group group = MockGroups.ofTeam(suTeamId);
        if (group == null) {
            throw new SuNotFound("Team not found (mock)");
        }
        return group;
    }

    private static Fixture fixture(int suMatchId, Instant now) {
        Group group = MockSeason.groupOf(suMatchId);
        return group == null ? null : fixtures(group, MockSeason.seasonOf(suMatchId), now).stream()
                .filter(f -> f.suMatchId() == suMatchId).findFirst().orElse(null);
    }

    private static Fixture known(int suMatchId, Instant now) {
        Fixture fixture = fixture(suMatchId, now);
        if (fixture == null) {
            throw new SuNotFound("Game not found (mock)");
        }
        return fixture;
    }

    static List<SuClubTeam> clubTeams() {
        return MockGroups.ALL.stream().map(g -> new SuClubTeam(g.own().suTeamId(), g.name())).toList();
    }

    static List<SuMatch> matches(int suTeamId, int season, Instant now) {
        return fixtures(group(suTeamId), season, now).stream().filter(f -> f.of(suTeamId) && f.listed(now))
                .map(f -> new SuMatch(f.suMatchId(), f.start(), f.home().name(), f.away().name(), f.hall().name(),
                        f.hall().town(), null, f.hall().latitude(), f.hall().longitude(),
                        f.played(now) ? f.result() : null))
                .toList();
    }

    static SuLeague league(int suTeamId, int season, Instant now) {
        Group group = group(suTeamId);
        List<Fixture> fixtures = fixtures(group, season, now);
        if (fixtures.isEmpty()) {
            return new SuLeague(null, null, List.of(), List.of());
        }
        return new SuLeague(group.league(), group.group(), table(group, fixtures, now),
                matches(suTeamId, season, now));
    }

    // ------------------------------------------------------------------ Table

    /** The table from the results known so far: 2 points for a win, 1 for a draw, ranked by points per match. */
    private static List<SuStanding> table(Group group, List<Fixture> fixtures, Instant now) {
        List<SuStanding> rows = new ArrayList<>();
        for (Team team : group.teams()) {
            int wins = 0;
            int draws = 0;
            int losses = 0;
            int goalsFor = 0;
            int goalsAgainst = 0;
            for (Fixture f : fixtures) {
                if (f.cup() || !f.of(team.suTeamId()) || !f.played(now)) {
                    continue;
                }
                boolean home = f.home() == team;
                int own = home ? f.homeGoals() : f.awayGoals();
                int other = home ? f.awayGoals() : f.homeGoals();
                goalsFor += own;
                goalsAgainst += other;
                if (own > other) {
                    wins++;
                } else if (own == other) {
                    draws++;
                } else {
                    losses++;
                }
            }
            rows.add(new SuStanding(0, team.suTeamId(), team.name(), wins + draws + losses, wins, draws, losses,
                    goalsFor, goalsAgainst, 2 * wins + draws));
        }
        rows.sort(Comparator.comparingDouble((SuStanding r) -> r.matches() == 0 ? 0 : (double) r.points() / r.matches())
                .thenComparingInt(r -> r.goalsFor() - r.goalsAgainst()).thenComparingInt(SuStanding::goalsFor)
                .reversed().thenComparing(SuStanding::team));
        List<SuStanding> ranked = new ArrayList<>();
        for (SuStanding r : rows) {
            ranked.add(new SuStanding(ranked.size() + 1, r.suTeamId(), r.team(), r.matches(), r.wins(), r.draws(),
                    r.losses(), r.goalsFor(), r.goalsAgainst(), r.points()));
        }
        return ranked;
    }

    // ------------------------------------------------------------------ One match

    /** Like the real interface there is no report before the match is over and never one of a forfeit. */
    static SuMatchReport report(int suMatchId, Instant now) {
        Fixture f = known(suMatchId, now);
        if (!f.played(now) || f.kind() == Kind.FORFEIT) {
            throw new SuNotFound("Only for finished games (mock)");
        }
        return MadeUpReport.draw(suMatchId, f.result(), side(f, true), side(f, false), WEIGHTS, f.cup());
    }

    private static MadeUpReport.Side side(Fixture f, boolean home) {
        List<MockRosters.Player> present = present(f, home);
        // The goalie at the end of the line-up does not score
        return new MadeUpReport.Side((home ? f.home() : f.away()).name(),
                present.subList(0, present.size() - 1).stream().map(MockRosters.Player::reportName).toList());
    }

    private static List<MockRosters.Player> present(Fixture f, boolean home) {
        boolean women = MockSeason.groupOf(f.suMatchId()).women();
        return MockRosters.present(MockRosters.squad(home ? f.home() : f.away(), women,
                MockSeason.seasonOf(f.suMatchId())), f.suMatchId(), home);
    }

    /** Who played; empty as long as the match is not over and for a forfeit. */
    static SuLineup lineup(int suMatchId, boolean home, Instant now) {
        Fixture f = known(suMatchId, now);
        String team = (home ? f.home() : f.away()).name();
        if (!f.played(now) || f.kind() == Kind.FORFEIT) {
            return new SuLineup(suMatchId, team, List.of());
        }
        return new SuLineup(suMatchId, team, present(f, home).stream()
                .map(p -> new SuLineup.Player(p.number(), p.fullName(), null)).toList());
    }

    static String competition(int suMatchId, Instant now) {
        Fixture f = known(suMatchId, now);
        Group group = MockSeason.groupOf(suMatchId);
        String season = name(MockSeason.seasonOf(suMatchId));
        return f.cup() ? cupName(group) + " 1/64-Final " + season
                : group.league() + " " + group.group() + " Runde " + f.round() + " " + season;
    }

    private static String cupName(Group group) {
        return "Mobiliar Ligacup " + (group.women() ? "Frauen" : "Männer");
    }

    // ------------------------------------------------------------------ Over the seasons

    /** The played matches between the two teams of a match, over all seasons, the latest first. */
    static List<SuEncounter> encounters(int suMatchId, Instant now) {
        Fixture match = known(suMatchId, now);
        Group group = MockSeason.groupOf(suMatchId);
        Set<Team> pair = Set.of(match.home(), match.away());
        List<SuEncounter> encounters = new ArrayList<>();
        for (int season = FIRST_SEASON; season <= season(now); season++) {
            MockSeason.of(group, season).stream()
                    .filter(f -> f.played(now) && pair.contains(f.home()) && pair.contains(f.away()))
                    .forEach(f -> encounters.add(new SuEncounter(f.suMatchId(), f.start(), f.home().name(),
                            f.away().name(), f.result())));
        }
        encounters.sort(Comparator.comparing(SuEncounter::startTime).reversed());
        return encounters.stream().limit(ENCOUNTERS).toList();
    }

    /** The seasons of a team with its rank in the table of each, the latest first. */
    static List<SuSeasonRecord> history(int suTeamId, Instant now) {
        Group group = group(suTeamId);
        List<SuSeasonRecord> records = new ArrayList<>();
        for (int season = season(now); season >= FIRST_SEASON; season--) {
            List<Fixture> fixtures = MockSeason.of(group, season);
            SuStanding row = table(group, fixtures, now).stream()
                    .filter(r -> Objects.equals(r.suTeamId(), suTeamId)).findFirst().orElseThrow();
            if (row.matches() > 0) {
                records.add(new SuSeasonRecord(name(season), group.league(), row.rank() + ".", null,
                        cup(group, fixtures, suTeamId)));
            }
        }
        return records;
    }

    /** How far the team came in the cup: the winner of the cup match was out one round later. */
    private static String cup(Group group, List<Fixture> fixtures, int suTeamId) {
        return fixtures.stream().filter(f -> f.cup() && f.of(suTeamId)).findFirst().map(f -> {
            boolean won = f.homeGoals() > f.awayGoals() == (f.home().suTeamId() == suTeamId);
            return cupName(group) + (won ? " 1/32-Final" : " 1/64-Final") + " (ausgeschieden)";
        }).orElse("Keine Teilnahme");
    }

    private static String name(int season) {
        return season + "/" + String.format("%02d", (season + 1) % 100);
    }
}
