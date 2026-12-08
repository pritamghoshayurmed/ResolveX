package com.resolvex.common.security;

import java.util.List;

/**
 * Permission keys carried in the access token's {@code perms} claim. {@code *} grants everything and a
 * {@code :manage} permission implies the matching {@code :read}.
 */
public final class Permissions {

    public static final String ALL = "*";

    public static final String TEAM_READ = "team:read";
    public static final String TEAM_MANAGE = "team:manage";
    public static final String AGENTS_READ = "agents:read";
    public static final String AGENTS_MANAGE = "agents:manage";
    public static final String KB_READ = "kb:read";
    public static final String KB_MANAGE = "kb:manage";
    public static final String CONVERSATIONS_READ = "conversations:read";
    public static final String CONVERSATIONS_MANAGE = "conversations:manage";
    public static final String CALLS_READ = "calls:read";
    public static final String CALLS_MANAGE = "calls:manage";
    public static final String ANALYTICS_READ = "analytics:read";
    public static final String SETTINGS_MANAGE = "settings:manage";
    public static final String BILLING_MANAGE = "billing:manage";

    public record Definition(String key, String category, String description) {
    }

    public static final List<Definition> CATALOG = List.of(
            new Definition(TEAM_READ, "Team", "View team members, roles, and departments"),
            new Definition(TEAM_MANAGE, "Team", "Invite, update, and remove team members"),
            new Definition(AGENTS_READ, "AI Agents", "View AI agent configurations and analytics"),
            new Definition(AGENTS_MANAGE, "AI Agents", "Create, edit, publish, and toggle AI agents"),
            new Definition(KB_READ, "Knowledge Base", "Search and view knowledge base documents"),
            new Definition(KB_MANAGE, "Knowledge Base", "Upload, edit, and index knowledge documents"),
            new Definition(CONVERSATIONS_READ, "Support", "View conversations, handoffs, and tickets"),
            new Definition(CONVERSATIONS_MANAGE, "Support", "Reply to, take over, and resolve conversations"),
            new Definition(CALLS_READ, "Voice", "View call logs and transcripts"),
            new Definition(CALLS_MANAGE, "Voice", "Start test and outbound calls"),
            new Definition(ANALYTICS_READ, "Analytics", "View usage and performance analytics"),
            new Definition(SETTINGS_MANAGE, "Settings", "Modify organization and security settings"),
            new Definition(BILLING_MANAGE, "Settings", "Manage plan and billing"));

    private Permissions() {
    }

    public static boolean isKnown(String key) {
        return ALL.equals(key) || CATALOG.stream().anyMatch(d -> d.key().equals(key));
    }

    public static boolean grants(java.util.Collection<String> granted, String required) {
        if (granted.contains(ALL) || granted.contains(required)) {
            return true;
        }
        if (required.endsWith(":read")) {
            return granted.contains(required.substring(0, required.length() - ":read".length()) + ":manage");
        }
        return false;
    }
}
