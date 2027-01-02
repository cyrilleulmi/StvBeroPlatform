package ch.stvbero.platform.swissunihockey.analysis;

import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.season.Season;
import ch.stvbero.platform.core.team.SuLink;
import ch.stvbero.platform.swissunihockey.SuMatch;
import ch.stvbero.platform.swissunihockey.SuStanding;
import ch.stvbero.platform.swissunihockey.SuSync;
import ch.stvbero.platform.swissunihockey.analysis.GroupMatches.Group;
import ch.stvbero.platform.swissunihockey.analysis.GroupRules.GroupTeam;
import ch.stvbero.platform.swissunihockey.analysis.GroupRules.Seen;
import ch.stvbero.platform.swissunihockey.league.LeagueService;
import ch.stvbero.platform.swissunihockey.league.LeagueSnapshot;
import ch.stvbero.platform.swissunihockey.store.FreshnessRules;
import ch.stvbero.platform.swissunihockey.store.MatchLists;
import ch.stvbero.platform.swissunihockey.store.SuStore.Known;
import ch.stvbero.platform.swissunihockey.store.SuStore.Visit;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.jboss.logging.Logger;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Brings what the app knows from swiss unihockey up to date in the background (SUH-19): for every linked team its
 * match days, the match lists and the table of its group, and the reports of the matches just played. What has to be
 * asked for says {@link FreshnessRules}; most runs ask nothing. Every team runs on its own: if swiss unihockey fails
 * for one, nothing changes there and the others continue (SUH-09).
 */
@ApplicationScoped
public class SuRefresh {

    private static final Logger LOG = Logger.getLogger(SuRefresh.class);

    /** After so many teams in a row without an answer the run ends; the next one tries again. */
    private static final int DOWN = 2;

    @Inject
    SuSync sync;

    @Inject
    LeagueService league;

    @Inject
    MatchLists lists;

    @Inject
    GroupMatches group;

    @Inject
    BackendClock clock;

    /** A link as the last sync left it. */
    private record Link(int suTeamId, Instant syncedAt, Boolean ok) {
    }

    /** The table of a team, with the time of the last load and of the last failure after it. */
    private record Table(List<GroupTeam> teams, Instant loadedAt, Instant failedAt) {
    }

    /** @param season start year of the current season */
    private record State(int season, List<Link> links, Table table) {
    }

    /** One run over all linked teams of the current season. */
    public void run() {
        Visit visit = Visit.unlimited();
        int failed = 0;
        for (UUID team : sync.linkedTeams()) {
            try {
                failed = refresh(team, visit) ? 0 : failed + 1;
            } catch (RuntimeException e) {
                LOG.errorf(e, "swiss unihockey data of team %s not brought up to date", team);
            }
            if (failed >= DOWN || visit.down()) {
                LOG.warn("swiss unihockey does not answer, the next run tries again");
                return;
            }
        }
    }

    /** @return {@code false} if swiss unihockey did not answer */
    private boolean refresh(UUID team, Visit visit) {
        State state = QuarkusTransaction.requiringNew().call(() -> state(team));
        Instant now = clock.now();
        List<Integer> ids = state.links().stream().map(Link::suTeamId).toList();
        Map<Integer, Known<List<SuMatch>>> own = lists.known(ids, state.season());
        boolean live = own.values().stream()
                .anyMatch(list -> list.value() != null && FreshnessRules.anyLive(list.value(), now));
        if (state.links().stream().anyMatch(link -> syncDue(link, own.get(link.suTeamId()), live, now))) {
            try {
                // A list a page has loaded in the meantime is taken as it is
                boolean stored = ids.stream().allMatch(id -> current(own.get(id), now));
                sync.refreshDepartures(sync.sync(team, stored ? MatchLists.ANY_AGE : Duration.ZERO));
            } catch (DomainError e) {
                LOG.warnf("Sync for team %s not possible: %s", team, e.getMessage());
                return e.status() != 502;
            }
            Known<List<SuMatch>> first = lists.known(ids, state.season()).get(ids.get(0));
            if (first != null && first.value() != null) {
                league.matches(team, first.value());
            }
        }
        return groupOf(team, state, ids.get(0), live, visit, now);
    }

    private boolean groupOf(UUID team, State state, int suTeamId, boolean live, Visit visit, Instant now) {
        Table table = state.table();
        if (table.loadedAt() == null) {
            if (!FreshnessRules.tryAgain(table.failedAt(), live, now)) {
                return true;
            }
            if (!league.refresh(team, MatchLists.ANY_AGE)) {
                return false;
            }
            table = QuarkusTransaction.requiringNew().call(() -> state(team)).table();
        }
        Group matches = group.load(visit, table.teams(), state.season());
        boolean matchDay = matches.matches().stream().anyMatch(seen -> FreshnessRules.today(seen.match(), now));
        if (tableDue(table, matches, suTeamId, state.season(), now) && FreshnessRules.tryAgain(table.failedAt(),
                matchDay, now) && !league.refresh(team, MatchLists.ANY_AGE)) {
            return false;
        }
        group.recentReports(visit, matches);
        return true;
    }

    /** Whether the matches of the link have to be taken over again. */
    private static boolean syncDue(Link link, Known<List<SuMatch>> list, boolean live, Instant now) {
        if (!Boolean.TRUE.equals(link.ok())) {
            return FreshnessRules.tryAgain(link.syncedAt(), live, now);
        }
        return list == null || list.value() == null
                || !FreshnessRules.dailyCurrent(list.value(), link.syncedAt(), now);
    }

    private static boolean current(Known<List<SuMatch>> list, Instant now) {
        return list != null && list.value() != null && FreshnessRules.dailyCurrent(list.value(), list.loadedAt(), now);
    }

    /** Whether a match of the group changed the table since it was loaded. */
    private boolean tableDue(Table table, Group matches, int suTeamId, int season, Instant now) {
        if (matches.matches().stream().anyMatch(seen -> !counted(seen, table.loadedAt(), now))) {
            return true;
        }
        if (!table.teams().isEmpty()) {
            return false;
        }
        // No table yet: it comes with the first match or once swiss unihockey has made the groups
        Known<List<SuMatch>> own = lists.known(List.of(suTeamId), season).get(suTeamId);
        return own != null && own.value() != null && !FreshnessRules.dailyCurrent(own.value(), table.loadedAt(), now);
    }

    private static boolean counted(Seen seen, Instant tableAt, Instant now) {
        return FreshnessRules.tableCounts(seen.match(), seen.loadedAt(), tableAt, now);
    }

    private State state(UUID team) {
        Season season = Season.currentOrFail();
        List<Link> links = SuLink.of(team, season.id).stream()
                .map(link -> new Link(link.suTeamId, link.lastSyncAt, link.lastSyncOk)).toList();
        LeagueSnapshot snapshot = LeagueSnapshot.findById(team);
        boolean known = snapshot != null && season.id.equals(snapshot.seasonId);
        List<GroupTeam> teams = new ArrayList<>();
        if (known) {
            for (SuStanding row : league.table(snapshot)) {
                teams.add(new GroupTeam(row.suTeamId(), row.team()));
            }
        }
        return new State(season.startDate.getYear(), links, new Table(teams, known ? snapshot.loadedAt : null,
                known ? snapshot.failedAt : null));
    }
}
