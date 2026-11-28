package ch.stvbero.platform.core.person;

import java.util.UUID;

/**
 * Extension point for deleting a person (PTF-18): a module says whether something of it belongs to the person (e.g.
 * responses), so that a person is only deleted while nothing hangs on her. The core knows none of these modules.
 */
public interface PersonUsage {

    /** Whether the module keeps something of the person. */
    boolean isUsed(UUID personId);
}
