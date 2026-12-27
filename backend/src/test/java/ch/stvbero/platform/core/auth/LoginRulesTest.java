package ch.stvbero.platform.core.auth;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Rules of the login with a code by e-mail (LGN). */
class LoginRulesTest {

    private static final Instant T0 = Instant.parse("2026-11-16T05:00:00Z");

    @Test
    void lgn01AddressesAreComparedWithoutSpacesAndCase() {
        assertEquals("anna@example.ch", LoginRules.normalize("  Anna@Example.CH "));
        assertTrue(LoginRules.plausible("anna@example.ch"));
        assertFalse(LoginRules.plausible("anna"));
        assertFalse(LoginRules.plausible("anna@example"));
        assertFalse(LoginRules.plausible("an na@example.ch"));
        assertFalse(LoginRules.plausible("a".repeat(250) + "@x.ch"));
    }

    @Test
    void lgn02CodesHaveSixDigits() {
        for (int i = 0; i < 200; i++) {
            assertTrue(LoginRules.newCode().matches("\\d{6}"));
        }
    }

    @Test
    void lgn03TypedSpacesAndDashesDoNotCount() {
        assertEquals(LoginRules.codeHash("anna@example.ch", "123456"), LoginRules.codeHash("Anna@example.ch", "123 456"));
        assertEquals(LoginRules.codeHash("anna@example.ch", "123456"), LoginRules.codeHash("anna@example.ch", "123-456"));
        assertNotEquals(LoginRules.codeHash("anna@example.ch", "123456"), LoginRules.codeHash("mia@example.ch", "123456"));
    }

    @Test
    void lgn09SessionValidity() {
        assertTrue(LoginRules.sessionValid(T0, T0, T0.plus(Duration.ofDays(89))));
        assertFalse(LoginRules.sessionValid(T0, T0, T0.plus(Duration.ofDays(90))));
        Instant used = T0.plus(Duration.ofDays(300));
        assertTrue(LoginRules.sessionValid(T0, used, T0.plus(Duration.ofDays(364))));
        assertFalse(LoginRules.sessionValid(T0, used, T0.plus(Duration.ofDays(365))));
    }

    @Test
    void lgn09LastUseIsWrittenAtMostHourly() {
        assertFalse(LoginRules.touchDue(T0, T0.plus(Duration.ofMinutes(59))));
        assertTrue(LoginRules.touchDue(T0, T0.plus(Duration.ofHours(1))));
    }

    @Test
    void lgn05LinkAndMessage() {
        String link = LoginRules.link("https://stv.example/", "Anna@example.ch", "012345");
        assertEquals("https://stv.example/anmelden?email=anna%40example.ch&code=012345", link);
        LoginMail.Message message = LoginRules.message("anna@example.ch", "012345", link);
        assertEquals("012345 ist dein Code für STV Bero", message.subject());
        assertTrue(message.text().contains("012345"));
        assertTrue(message.html().contains("email=anna%40example.ch&amp;code=012345"));
    }
}
