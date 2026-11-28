package ch.stvbero.platform.core.season;

import java.time.LocalDate;

/**
 * Extension point for correcting a season (SAI-07): a module refuses a new period that would leave what it keeps in
 * the season outside of it (e.g. events). Called in the transaction of the change, before anything is changed.
 */
public interface SeasonPeriodCheck {

    /** Throws a {@code DomainError} (409) if data of the module in {@code season} lies outside the new period. */
    void checkPeriod(Season season, LocalDate startDate, LocalDate endDate);
}
