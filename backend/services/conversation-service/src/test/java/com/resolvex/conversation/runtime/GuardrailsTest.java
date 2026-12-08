package com.resolvex.conversation.runtime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class GuardrailsTest {

    @Test
    void redactsLuhnValidCardsKeepingSurroundingText() {
        assertEquals("my card is [REDACTED CARD] can you check",
                Guardrails.redactPii("my card is 4111 1111 1111 1111 can you check"));
        assertEquals("card [REDACTED CARD].", Guardrails.redactPii("card 4111-1111-1111-1111."));
    }

    @Test
    void leavesNonCardNumbersAlone() {
        // Order numbers that fail the Luhn check must survive.
        assertEquals("order 1234567890123 shipped", Guardrails.redactPii("order 1234567890123 shipped"));
        assertEquals("call 555 0100", Guardrails.redactPii("call 555 0100"));
    }

    @Test
    void redactsSsnAndIban() {
        assertEquals("ssn [REDACTED SSN]", Guardrails.redactPii("ssn 123-45-6789"));
        assertEquals("iban [REDACTED IBAN] ok", Guardrails.redactPii("iban GB82WEST12345698765432 ok"));
    }

    @Test
    void blockedTopicsMatchCaseInsensitivelyWithUnderscores() {
        assertEquals(Optional.of("competitor_pricing"),
                Guardrails.blockedTopic("What is your Competitor Pricing like?", List.of("competitor_pricing")));
        assertTrue(Guardrails.blockedTopic("hello", List.of("salaries")).isEmpty());
    }

    @Test
    void escalationKeywordsMatchWholeWordsOnly() {
        assertEquals(Optional.of("agent"), Guardrails.escalationKeyword("let me speak to an agent", List.of("agent")));
        assertTrue(Guardrails.escalationKeyword("the user agentic flow", List.of("agent")).isEmpty());
    }

    @Test
    void detectsExplicitHumanRequests() {
        assertTrue(Guardrails.asksForHuman("Can I talk to a real person?"));
        assertTrue(Guardrails.asksForHuman("connect me with someone"));
        assertFalse(Guardrails.asksForHuman("How do I talk to the API?"));
    }
}
