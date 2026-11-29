package ch.stvbero.platform.core.season;

/**
 * Extension point: modules react when another season becomes the current one (SAI-03). The core knows no events, so
 * the module that owns the series implements this, e.g. to carry series that still run into the new season (E-161).
 * Called in the transaction of the switch, after the new season is the current one.
 */
public interface SeasonListener {

    void activated(Season current);
}
