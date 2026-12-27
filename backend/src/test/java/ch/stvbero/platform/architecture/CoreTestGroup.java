package ch.stvbero.platform.architecture;

import org.junit.platform.suite.api.SelectPackages;
import org.junit.platform.suite.api.Suite;

/** The foundation: core, notifications, test support, architecture. See {@link TestGroupsTest}. */
@Suite
@SelectPackages({"ch.stvbero.platform.core", "ch.stvbero.platform.notification", "ch.stvbero.platform.testsupport", "ch.stvbero.platform.architecture"})
class CoreTestGroup {
}
