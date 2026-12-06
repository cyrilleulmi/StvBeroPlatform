package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.AchievementDto.VoteState;
import ch.stvbero.platform.core.error.DomainError;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * The vote after a match day (ERR-40 to ERR-45): everybody who was there names one MVP and hands out up to
 * three tokens, never to herself, at most one per team mate. It is open from the end of the match day until
 * everybody who was there has voted, for 90 minutes at most; until then a vote can be changed. Nobody sees who
 * voted for whom.
 */
public final class VoteRules {

    static final Duration OPEN_FOR = Duration.ofMinutes(90);
    static final int MAX_TOKENS = 3;
    /** «Level-up» tokens it takes at a match day for the MIP. */
    static final int MIP_TOKENS = 2;

    private VoteRules() {
    }

    /** @param everybodyVoted see {@link #everybodyVoted}: the vote closes without waiting for the time */
    static VoteState state(Instant end, Instant now, boolean everybodyVoted) {
        if (now.isBefore(end)) {
            return VoteState.NOT_YET;
        }
        return !everybodyVoted && now.isBefore(closesAt(end)) ? VoteState.OPEN : VoteState.CLOSED;
    }

    /** When the vote closes at the latest. */
    static Instant closesAt(Instant end) {
        return end.plus(OPEN_FOR);
    }

    /** Everybody who was at the match day has voted. With nobody there, there is nobody to wait for but the time. */
    static boolean everybodyVoted(Set<UUID> there, Set<UUID> voted) {
        return !there.isEmpty() && voted.containsAll(there);
    }

    /**
     * @param wasThere   the voter was at the match day
     * @param candidates the players who were there
     */
    static void check(VoteState state, boolean wasThere, UUID voter, Set<UUID> candidates, UUID mvp,
                      List<AchievementDto.TokenGiven> tokens) {
        if (state != VoteState.OPEN) {
            throw DomainError.conflict("Abstimmung nicht offen", state == VoteState.NOT_YET
                    ? "Abstimmen kannst du, sobald der Spieltag vorbei ist."
                    : "Die Abstimmung zu diesem Spieltag ist abgeschlossen.", "ERR-40");
        }
        if (!wasThere) {
            throw DomainError.forbidden();
        }
        if (mvp != null) {
            checkCandidate("mvp", voter, candidates, mvp);
        }
        if (tokens.size() > MAX_TOKENS) {
            throw DomainError.ruleViolation("tokens", "Zu viele Tokens", "Du kannst höchstens drei Tokens vergeben.",
                    "ERR-42");
        }
        Set<UUID> receivers = new HashSet<>();
        for (AchievementDto.TokenGiven token : tokens) {
            checkCandidate("tokens", voter, candidates, token.personId());
            if (!receivers.add(token.personId())) {
                throw DomainError.ruleViolation("tokens", "Ein Token pro Person",
                        "Du kannst jeder Person höchstens ein Token geben.", "ERR-42");
            }
        }
    }

    private static void checkCandidate(String field, UUID voter, Set<UUID> candidates, UUID person) {
        if (person.equals(voter)) {
            throw DomainError.ruleViolation(field, "Nicht für dich selbst", "Du kannst nicht für dich selbst stimmen.",
                    "ERR-41");
        }
        if (!candidates.contains(person)) {
            throw DomainError.ruleViolation(field, "Nicht dabei gewesen",
                    "Du kannst nur für Spielerinnen stimmen, die am Spieltag dabei waren.", "ERR-41");
        }
    }

    /**
     * Who holds the trophy of each token (ERR-46): whoever got the most of it in the season, from one token on.
     * Several people with the same number share it. Who is {@code out} holds none, the next one does (ERR-79).
     *
     * @param tokens per token the members with the number they got in the season
     * @return every token, also one nobody leads: so a trophy is given back when its tokens are gone
     */
    static Map<Achievement, Map<UUID, Integer>> leaders(Map<Achievement, Map<UUID, Integer>> tokens,
                                                        java.util.function.Predicate<UUID> out) {
        Map<Achievement, Map<UUID, Integer>> leaders = new java.util.LinkedHashMap<>();
        for (Token token : Token.values()) {
            Map<UUID, Integer> got = new java.util.HashMap<>(tokens.getOrDefault(token.achievement, Map.of()));
            got.keySet().removeIf(out);
            int best = got.values().stream().mapToInt(Integer::intValue).max().orElse(0);
            got.values().removeIf(n -> n < best);
            leaders.put(token.achievement, got);
        }
        return leaders;
    }

    /** The MVP: whoever got the most votes; several with the same number share it. Nobody without a vote. */
    static List<UUID> mvps(Collection<UUID> votes) {
        return most(votes, 1);
    }

    /** The MIP of a match day: whoever got the most «Level-up» tokens, at least {@link #MIP_TOKENS}. */
    static List<UUID> mips(Collection<UUID> levelUps) {
        return most(levelUps, MIP_TOKENS);
    }

    private static List<UUID> most(Collection<UUID> votes, int atLeast) {
        Map<UUID, Integer> counts = new HashMap<>();
        votes.stream().filter(java.util.Objects::nonNull).forEach(person -> counts.merge(person, 1, Integer::sum));
        int best = counts.values().stream().mapToInt(Integer::intValue).max().orElse(0);
        if (best < atLeast) {
            return List.of();
        }
        return counts.entrySet().stream().filter(e -> e.getValue() == best).map(Map.Entry::getKey).sorted().toList();
    }
}
