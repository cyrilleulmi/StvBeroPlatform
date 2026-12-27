package ch.stvbero.platform.architecture;

import org.junit.platform.suite.api.SelectPackages;
import org.junit.platform.suite.api.Suite;

/** Driver list and swiss unihockey. See {@link TestGroupsTest}. */
@Suite
@SelectPackages({"ch.stvbero.platform.driver", "ch.stvbero.platform.swissunihockey"})
class DriverTestGroup {
}
