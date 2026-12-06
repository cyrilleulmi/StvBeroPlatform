package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.AchievementDto.TokenGiven;
import ch.stvbero.platform.achievement.AchievementDto.VoteState;
import ch.stvbero.platform.achievement.SettingRules.Choice;
import ch.stvbero.platform.attendance.event.ResponseStatus;
import ch.stvbero.platform.core.error.DomainError;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static ch.stvbero.platform.achievement.TeamFx.at;
import static ch.stvbero.platform.achievement.TeamFx.id;
import static ch.stvbero.platform.achievement.TeamFx.who;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** ERR-02 to ERR-04, ERR-31, ERR-40 to ERR-45: the moment of an answer, the vote, and what may be set. */
class MomentAndVoteRulesTest {

    private static final UUID ME = id(1);
    private static final Instant DEADLINE = at("2026-11-20T19:00");

    // ------------------------------------------------------------------ ERR-31

    @Test
    void theTimeOfDay() {
        assertThat(MomentRules.time(LocalTime.of(0, 59)), empty());
        assertThat(MomentRules.time(LocalTime.of(1, 0)), contains(Achievement.NIGHT_OWL));
        assertThat(MomentRules.time(LocalTime.of(2, 59)), contains(Achievement.NIGHT_OWL));
        assertThat(MomentRules.time(LocalTime.of(3, 0)), contains(Achievement.THREE_AM));
        assertThat(MomentRules.time(LocalTime.of(3, 59)), contains(Achievement.THREE_AM));
        assertThat(MomentRules.time(LocalTime.of(4, 0)), contains(Achievement.ROOSTER));
        assertThat(MomentRules.time(LocalTime.of(5, 29)), contains(Achievement.ROOSTER));
        assertThat(MomentRules.time(LocalTime.of(5, 30)), empty());
        assertThat(MomentRules.time(LocalTime.of(11, 11)), contains(Achievement.REPDIGIT));
        assertThat(MomentRules.time(LocalTime.of(22, 22)), contains(Achievement.REPDIGIT));
        assertThat(MomentRules.time(LocalTime.of(12, 12)), empty());
        assertThat(MomentRules.time(LocalTime.of(11, 12)), empty());
    }

    @Test
    void anAnswerAtNightIsEarnedOncePerWeek() {
        List<Earned> earned = MomentRules.earned(ME, at("2026-11-18T02:30"), DEADLINE, 0, List.of());
        assertThat(who(earned, Achievement.NIGHT_OWL), contains("1 2026-W47"));
        assertThat(earned.size(), equalTo(1));
    }

    @Test
    void theLastMinuteBeforeTheDeadline() {
        assertThat(who(MomentRules.earned(ME, DEADLINE.minus(Duration.ofSeconds(60)), DEADLINE, 0, List.of()),
                Achievement.BUZZER), contains("1 2026-W47"));
        assertThat(MomentRules.earned(ME, DEADLINE.minus(Duration.ofSeconds(61)), DEADLINE, 0, List.of()), empty());
        // After the deadline is too late
        assertThat(MomentRules.earned(ME, DEADLINE.plus(Duration.ofSeconds(1)), DEADLINE, 0, List.of()), empty());
    }

    @Test
    void changingHerMindFiveTimesAndEveryAnswerInOneWeek() {
        Instant noon = at("2026-11-18T12:00");
        assertThat(MomentRules.earned(ME, noon, DEADLINE, 4, List.of(ResponseStatus.ATTENDING)), empty());
        assertThat(who(MomentRules.earned(ME, noon, DEADLINE, 5, List.of()), Achievement.YES_NO),
                contains("1 2026-W47"));
        assertThat(who(MomentRules.earned(ME, noon, DEADLINE, 0, List.of(ResponseStatus.ATTENDING,
                ResponseStatus.MAYBE, ResponseStatus.DECLINED)), Achievement.RAINBOW), contains("1 2026-W47"));
    }

    @Test
    void anAnswerOnNewYearsDay() {
        assertThat(who(MomentRules.earned(ME, at("2027-01-01T12:00"), at("2027-01-05T19:00"), 0, List.of()),
                Achievement.NEW_YEAR), contains("1 2027"));
    }

    // ------------------------------------------------------------------ ERR-40 to ERR-45

    @Test
    void err40TheVoteIsOpenFor90MinutesAfterTheMatchDay() {
        Instant end = at("2026-11-22T13:00");
        assertThat(VoteRules.state(end, end.minusSeconds(1), false), equalTo(VoteState.NOT_YET));
        assertThat(VoteRules.state(end, end, false), equalTo(VoteState.OPEN));
        assertThat(VoteRules.state(end, at("2026-11-22T14:29"), false), equalTo(VoteState.OPEN));
        assertThat(VoteRules.state(end, at("2026-11-22T14:30"), false), equalTo(VoteState.CLOSED));
        assertThat(VoteRules.closesAt(end), equalTo(at("2026-11-22T14:30")));
    }

    @Test
    void err40TheVoteClosesOnceEverybodyWhoWasThereHasVoted() {
        Instant end = at("2026-11-22T13:00");
        assertThat(VoteRules.state(end, end, true), equalTo(VoteState.CLOSED));
        // Not before the match day is over
        assertThat(VoteRules.state(end, end.minusSeconds(1), true), equalTo(VoteState.NOT_YET));
        assertThat(VoteRules.everybodyVoted(Set.of(id(1), id(2)), Set.of(id(1))), equalTo(false));
        assertThat(VoteRules.everybodyVoted(Set.of(id(1), id(2)), Set.of(id(2), id(1))), equalTo(true));
        // A vote of somebody who is no longer counted as there does not keep it open
        assertThat(VoteRules.everybodyVoted(Set.of(id(1)), Set.of(id(1), id(3))), equalTo(true));
        // With nobody there only the time closes it
        assertThat(VoteRules.everybodyVoted(Set.of(), Set.of()), equalTo(false));
    }

    private static DomainError refused(VoteState state, boolean wasThere, UUID mvp, TokenGiven... tokens) {
        return assertThrows(DomainError.class, () -> VoteRules.check(state, wasThere, ME, Set.of(id(1), id(2), id(3),
                id(4), id(5)), mvp, Arrays.asList(tokens)));
    }

    private static TokenGiven token(int person, Token token) {
        return new TokenGiven(id(person), token);
    }

    @Test
    void err41WhoMayVoteForWhom() {
        VoteRules.check(VoteState.OPEN, true, ME, Set.of(id(2), id(3)), id(2), List.of(token(3, Token.PASS)));
        VoteRules.check(VoteState.OPEN, true, ME, Set.of(id(2)), null, List.of());
        assertThat(refused(VoteState.NOT_YET, true, id(2)).status(), equalTo(409));
        assertThat(refused(VoteState.CLOSED, true, id(2)).status(), equalTo(409));
        assertThat(refused(VoteState.OPEN, false, id(2)).status(), equalTo(403));
        // Not for herself, not for somebody who was not there
        assertThat(refused(VoteState.OPEN, true, ME).rule(), equalTo("ERR-41"));
        assertThat(refused(VoteState.OPEN, true, id(9)).rule(), equalTo("ERR-41"));
        assertThat(refused(VoteState.OPEN, true, null, token(1, Token.PASS)).rule(), equalTo("ERR-41"));
    }

    @Test
    void err42UpToThreeTokensOnePerTeamMate() {
        assertThat(refused(VoteState.OPEN, true, null, token(2, Token.PASS), token(3, Token.WALL),
                token(4, Token.MOOD), token(5, Token.FAIR)).rule(), equalTo("ERR-42"));
        assertThat(refused(VoteState.OPEN, true, null, token(2, Token.PASS), token(2, Token.WALL)).rule(),
                equalTo("ERR-42"));
    }

    @Test
    void err43TheMostVotesWinAndATieIsShared() {
        assertThat(VoteRules.mvps(List.of()), empty());
        List<UUID> votes = new ArrayList<>(List.of(id(2), id(3), id(2), id(3), id(4)));
        // A vote without an MVP counts for nobody
        votes.add(null);
        assertThat(VoteRules.mvps(votes), contains(id(2), id(3)));
        assertThat(VoteRules.mvps(List.of(id(4))), contains(id(4)));
    }

    @Test
    void err45TheMipNeedsTwoLevelUps() {
        assertThat(VoteRules.mips(List.of(id(2))), empty());
        assertThat(VoteRules.mips(List.of(id(2), id(2), id(3))), contains(id(2)));
    }

    // ------------------------------------------------------------------ ERR-02 to ERR-04

    @Test
    void err03WithoutAChoiceTheDefaultsOfTheKindOfTeamApply() {
        assertThat(SettingRules.effective(Achievement.TENTH_GOAL, Audience.ACTIVE, null),
                equalTo(new Choice(true, 0, null)));
        assertThat(SettingRules.effective(Achievement.TENTH_GOAL, Audience.JUNIOR, null),
                equalTo(new Choice(true, 1, null)));
        assertThat(SettingRules.effective(Achievement.TENTH_GOAL, Audience.JUNIOR, new Choice(false, 0, "Glace")),
                equalTo(new Choice(false, 0, "Glace")));
        // A look that no longer exists falls back to the last one
        assertThat(SettingRules.effective(Achievement.FIRST, Audience.ACTIVE, new Choice(true, 3, null)).look(),
                equalTo(0));
    }

    @Test
    void err04ALoeliIsOffUntilTheCoachesSwitchItOnInAnyTeam() {
        assertThat(SettingRules.effective(Achievement.NO_SHOW, Audience.ACTIVE, null).enabled(), equalTo(false));
        assertThat(SettingRules.effective(Achievement.NO_SHOW, Audience.JUNIOR, null).enabled(), equalTo(false));
        assertThat(SettingRules.effective(Achievement.NO_SHOW, Audience.ACTIVE, new Choice(true, 0, null)).enabled(),
                equalTo(true));
        // Nothing is locked: whether it fits a junior team is for its coaches to judge
        assertThat(SettingRules.effective(Achievement.NO_SHOW, Audience.JUNIOR, new Choice(true, 0, null)).enabled(),
                equalTo(true));
        assertThat(SettingRules.checked(Achievement.NO_SHOW, AchievementScope.TEAM, true, 0, null),
                equalTo(new Choice(true, 0, null)));
    }

    @Test
    void err02AChoiceIsCheckedBeforeItIsStored() {
        assertThat(SettingRules.checked(Achievement.TENTH_GOAL, AchievementScope.TEAM, true, 1, "  Prosecco "), equalTo(new Choice(true, 1, "Prosecco")));
        assertThat(SettingRules.name("   "), nullValue());
        assertThat(SettingRules.name(null), nullValue());
        // An achievement of the club cannot be set for a team, and the other way round
        assertThat(assertThrows(DomainError.class, () -> SettingRules.checked(Achievement.WEEK_DONE,
                AchievementScope.TEAM, true, 0, null)).status(), equalTo(422));
        assertThat(assertThrows(DomainError.class, () -> SettingRules.checked(Achievement.FIRST,
                AchievementScope.CLUB, true, 0, null)).rule(), equalTo("ERR-02"));
        assertThat(assertThrows(DomainError.class, () -> SettingRules.checked(Achievement.FIRST,
                AchievementScope.TEAM, true, 1, null)).status(), equalTo(400));
    }

    @Test
    void err46TheTrophyOfATokenIsWithWhoGotTheMostOfItInTheSeason() {
        UUID anna = id(2);
        UUID lea = id(3);
        UUID sara = id(4);
        java.util.Map<Achievement, java.util.Map<UUID, Integer>> tokens = java.util.Map.of(
                Achievement.TOKEN_FIGHT, java.util.Map.of(anna, 3, lea, 1),
                Achievement.TOKEN_PASS, java.util.Map.of(anna, 2, lea, 2, sara, 1));
        java.util.Map<Achievement, java.util.Map<UUID, Integer>> leaders = VoteRules.leaders(tokens, person -> false);
        assertThat(leaders.get(Achievement.TOKEN_FIGHT), equalTo(java.util.Map.of(anna, 3)));
        // Several with the same number share it
        assertThat(leaders.get(Achievement.TOKEN_PASS), equalTo(java.util.Map.of(anna, 2, lea, 2)));
        // Every token is there, also one nobody got: its trophy is given back
        assertThat(leaders.keySet().size(), equalTo(Token.values().length));
        assertThat(leaders.get(Achievement.TOKEN_FAIR), equalTo(java.util.Map.of()));
        // Who takes no part holds none: the next one does (ERR-79)
        assertThat(VoteRules.leaders(tokens, anna::equals).get(Achievement.TOKEN_FIGHT), equalTo(java.util.Map.of(lea, 1)));
        // A token is a trophy, and still an award of its own every time
        for (Token token : Token.values()) {
            assertThat(token.name(), token.achievement.kind, equalTo(AchievementKind.HOLDER));
            assertThat(token.name(), token.achievement.token(), equalTo(true));
            assertThat(token.name(), token.achievement.points(3), equalTo(30));
        }
        assertThat(Achievement.TOP_SCORER.token(), equalTo(false));
    }
}
