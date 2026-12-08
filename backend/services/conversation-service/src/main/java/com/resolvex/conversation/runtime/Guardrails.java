package com.resolvex.conversation.runtime;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

/** Deterministic checks that run before (and independently of) the model. */
public final class Guardrails {

    private static final Pattern CARD = Pattern.compile("\\b\\d(?:[ -]?\\d){12,18}\\b");
    private static final Pattern SSN = Pattern.compile("\\b\\d{3}-\\d{2}-\\d{4}\\b");
    private static final Pattern IBAN = Pattern.compile("\\b[A-Z]{2}\\d{2}[A-Z0-9]{11,30}\\b");
    private static final Pattern EXPLICIT_HUMAN = Pattern.compile(
            "\\b(talk|speak|chat|connect)\\b.{0,20}\\b(human|person|agent|representative|someone)\\b",
            Pattern.CASE_INSENSITIVE);

    private Guardrails() {
    }

    /** Masks payment card numbers (Luhn-valid), US SSNs and IBANs. */
    public static String redactPii(String text) {
        String out = CARD.matcher(text).replaceAll(m -> luhn(m.group()) ? "[REDACTED CARD]" : m.group());
        out = SSN.matcher(out).replaceAll("[REDACTED SSN]");
        return IBAN.matcher(out).replaceAll("[REDACTED IBAN]");
    }

    public static Optional<String> blockedTopic(String text, List<String> blockedTopics) {
        String lower = text.toLowerCase(Locale.ROOT);
        return blockedTopics.stream()
                .filter(t -> t != null && !t.isBlank())
                .filter(t -> lower.contains(t.toLowerCase(Locale.ROOT).replace('_', ' ')))
                .findFirst();
    }

    /** Matches configured escalation keywords as whole words. */
    public static Optional<String> escalationKeyword(String text, List<String> keywords) {
        String lower = text.toLowerCase(Locale.ROOT);
        return keywords.stream()
                .filter(k -> k != null && !k.isBlank())
                .filter(k -> Pattern.compile("\\b" + Pattern.quote(k.toLowerCase(Locale.ROOT)) + "\\b").matcher(lower).find())
                .findFirst();
    }

    public static boolean asksForHuman(String text) {
        return EXPLICIT_HUMAN.matcher(text).find();
    }

    private static boolean luhn(String candidate) {
        String digits = candidate.replaceAll("[ -]", "");
        if (digits.length() < 13 || digits.length() > 19) {
            return false;
        }
        int sum = 0;
        boolean dbl = false;
        for (int i = digits.length() - 1; i >= 0; i--) {
            int d = digits.charAt(i) - '0';
            if (dbl) {
                d *= 2;
                if (d > 9) {
                    d -= 9;
                }
            }
            sum += d;
            dbl = !dbl;
        }
        return sum % 10 == 0;
    }
}
