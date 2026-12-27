package ch.stvbero.platform.architecture;

import org.junit.platform.suite.api.SelectPackages;
import org.junit.platform.suite.api.Suite;

/** Events, responses, match days. See {@link TestGroupsTest}. */
@Suite
@SelectPackages("ch.stvbero.platform.attendance.event")
class EventsTestGroup {
}
