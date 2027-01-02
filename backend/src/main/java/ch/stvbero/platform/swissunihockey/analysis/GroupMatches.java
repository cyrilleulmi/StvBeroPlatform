package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.analysis.GroupRules.GroupTeam;
import ch.stvbero.platform.swissunihockey.analysis.GroupRules.Seen;
import ch.stvbero.platform.swissunihockey.analysis.GroupRules.TeamList;
import ch.stvbero.platform.swissunihockey.store.MatchLists;
import ch.stvbero.platform.swissunihockey.store.Reports;
import ch.stvbero.platform.swissunihockey.store.SuStore.Known;
import ch.stvbero.platform.swissunihockey.store.SuStore.Loaded;
import ch.stvbero.platform.swissunihockey.store.SuStore.Visit;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * The matches of the group of a linked team, kept current as {@link ch.stvbero.platform.swissunihockey.store.FreshnessRules}
 * says (SUH-19): for the scorers when their page is opened, and in the background.
 */
@ApplicationScoped
class GroupMatches {

    /** The background reads the reports of the matches of today and, for corrections, of yesterday. */
    static final Duration RECENT = Duration.ofHours(36);

    @Inject
    MatchLists lists;

    @Inject
    Reports reports;

    @Inject
    BackendClock clock;

    /**
     * @param matches  the matches between the teams of the table, by match ID
     * @param loadedAt when swiss unihockey was last asked for one of the lists, {@code null} if never
     * @param complete {@code false} if a list is missing or could not be brought up to date
     */
    record Group(List<Seen> matches, Instant loadedAt, boolean complete, boolean loading) {

        /** The matches with a result. */
        List<SuMatch> played() {
            return matches.stream().map(Seen::match).filter(match -> GroupScorerRules.goals(match) >= 0).toList();
        }
    }

    Group load(Visit visit, List<GroupTeam> table, int season) {
        Instant now = clock.now();
        List<String> names = table.stream().map(GroupTeam::name).toList();
        Set<Integer> ask = GroupRules.toAsk(names, stored(table, season), now);
        Loaded<List<SuMatch>> loaded = lists.load(visit, ask, season,
                // Another page may have brought it in the meantime
                list -> !list.loadedAt().isBefore(now));
        List<TeamList> all = stored(table, season);
        Instant latest = all.stream().map(TeamList::loadedAt).filter(Objects::nonNull)
                .max(Instant::compareTo).orElse(null);
        return new Group(GroupRules.matches(names, all), latest, loaded.complete(), loaded.loading());
    }

    /** Reads the reports of the matches just played, so that scorers and achievements are there for everyone. */
    void recentReports(Visit visit, Group group) {
        Instant since = clock.now().minus(RECENT);
        reports.load(visit, group.played().stream().filter(match -> match.startTime().isAfter(since)).toList());
    }

    private List<TeamList> stored(List<GroupTeam> table, int season) {
        List<GroupTeam> rows = table.stream().filter(row -> row.suTeamId() != null).toList();
        Map<Integer, Known<List<SuMatch>>> known = lists.known(rows.stream().map(GroupTeam::suTeamId).toList(), season);
        List<TeamList> all = new ArrayList<>();
        for (GroupTeam row : rows) {
            Known<List<SuMatch>> list = known.get(row.suTeamId());
            all.add(new TeamList(row.suTeamId(), row.name(), list == null ? null : list.value(),
                    list == null ? null : list.loadedAt()));
        }
        return all;
    }
}
