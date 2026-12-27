package ch.stvbero.platform.architecture;

import org.junit.platform.suite.api.ExcludePackages;
import org.junit.platform.suite.api.SelectPackages;
import org.junit.platform.suite.api.Suite;

/** Achievements, the statistics and what attendance has besides the events. See {@link TestGroupsTest}. */
@Suite
@SelectPackages({"ch.stvbero.platform.achievement", "ch.stvbero.platform.statistics", "ch.stvbero.platform.attendance"})
@ExcludePackages("ch.stvbero.platform.attendance.event")
class AchievementTestGroup {
}
