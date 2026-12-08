package com.resolvex.accounts.org;

import java.util.List;
import java.util.Map;

/** Plan catalog. Billing integration is out of scope; plans only drive seat limits and feature flags. */
public final class Plans {

    public record Plan(String key, Integer seatsLimit, List<String> features) {
    }

    private static final Map<String, Plan> PLANS = Map.of(
            "trial", new Plan("trial", 5, List.of(
                    "1 chat agent & 1 voice agent",
                    "Website chat widget",
                    "Knowledge base with 50 documents",
                    "Human handoff inbox")),
            "growth", new Plan("growth", 25, List.of(
                    "1 chat agent & 1 voice agent",
                    "Website chat widget",
                    "Unlimited knowledge base documents",
                    "Phone numbers via Twilio + LiveKit",
                    "Usage analytics")),
            "enterprise", new Plan("enterprise", null, List.of(
                    "Unlimited AI chat & voice agents",
                    "Custom LiveKit voice pipelines",
                    "Enterprise SSO & audit logs",
                    "Dedicated knowledge base indexing")));

    private Plans() {
    }

    public static Plan of(String key) {
        return PLANS.getOrDefault(key, PLANS.get("trial"));
    }
}
