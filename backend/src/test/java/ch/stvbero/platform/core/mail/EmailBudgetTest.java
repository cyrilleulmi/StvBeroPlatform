package ch.stvbero.platform.core.mail;

import org.junit.jupiter.api.Test;

import java.util.OptionalInt;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** BEN-24: reminders go by e-mail only while at least the reserve is left of the daily limit. */
class EmailBudgetTest {

    @Test
    void ben24WithoutALimitRemindersAlwaysGo() {
        assertTrue(EmailBudget.remindersAllowed(OptionalInt.empty(), 30));
    }

    @Test
    void ben24BelowTheReserveNoReminders() {
        assertTrue(EmailBudget.remindersAllowed(OptionalInt.of(30), 30));
        assertFalse(EmailBudget.remindersAllowed(OptionalInt.of(29), 30));
        assertFalse(EmailBudget.remindersAllowed(OptionalInt.of(0), 30));
    }
}
