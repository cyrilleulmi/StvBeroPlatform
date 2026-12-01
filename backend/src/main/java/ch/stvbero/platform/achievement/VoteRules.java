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
 * three tokens, never to herself, at most one per team mate. It is open for 72 hours after the match day; until
 * then a vote can be changed. Nobody sees who voted for whom.
 */
public final class VoteRules {

    static final Duration OPEN_FOR = Duration.ofHours(72);
    static final int MAX_TOKENS = 3;
    /** «Level-up» tokens it takes at a match day for the MIP. */
    static final int MIP_TOKENS = 2;

    private VoteRules() {
    }

    static VoteState state(Instant end, Instant now) {
        if (now.isBefore(end)) {
            return VoteState.NOT_YET;
        }
        return now.isBefore(closesAt(end)) ? VoteState.OPEN : VoteState.CLOSED;
    }

    static Instant closesAt(Instant end) {
        return end.plus(OPEN_FOR);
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
