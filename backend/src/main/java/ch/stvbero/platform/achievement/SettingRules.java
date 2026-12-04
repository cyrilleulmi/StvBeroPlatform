package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.error.DomainError;

/** What applies to an achievement in a team or for a kind of team, and what may be set (ERR-02 to ERR-04). */
public final class SettingRules {

    private SettingRules() {
    }

    /** A choice: on or off, which look, and an own name. */
    public record Choice(boolean enabled, int look, String name) {
    }

    /**
     * What applies: the choice that was made, otherwise the defaults of this kind of team. Whether a «Löli» fits a
     * team is for its coaches to judge; nothing is locked (ERR-04).
     */
    static Choice effective(Achievement achievement, Audience audience, Choice chosen) {
        Choice choice = chosen != null ? chosen
                : new Choice(achievement.enabledByDefault(), achievement.defaultLook(audience), null);
        return new Choice(choice.enabled(), Math.min(choice.look(), achievement.looks - 1), choice.name());
    }

    /** Checks a choice before it is stored. */
    static Choice checked(Achievement achievement, AchievementScope scope, boolean enabled, int look, String name) {
        if (achievement.scope != scope) {
            throw DomainError.ruleViolation("achievement", "Das geht hier nicht",
                    scope == AchievementScope.TEAM ? "Diese Errungenschaft gehört dem Verein, nicht einem Team."
                            : "Diese Errungenschaft gehört den Teams, nicht dem Verein.", "ERR-02");
        }
        if (look >= achievement.looks) {
            throw DomainError.invalidField("look", "Diese Fassung gibt es nicht.");
        }
        return new Choice(enabled, look, name(name));
    }

    /** An own name, or {@code null} for none. */
    static String name(String name) {
        return name == null || name.isBlank() ? null : name.strip();
    }
}
