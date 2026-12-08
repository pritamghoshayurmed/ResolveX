package com.resolvex.conversation.runtime;

import java.util.List;

/** Formats retrieved passages as a delimited block the model is told to treat as reference data. */
public final class KnowledgeFormat {

    private KnowledgeFormat() {
    }

    public static String block(List<KnowledgeClient.Hit> hits) {
        StringBuilder sb = new StringBuilder("<knowledge>\n");
        int n = 1;
        for (KnowledgeClient.Hit hit : hits) {
            String title = hit.title() == null ? "" : hit.title().replace("\"", "'");
            // Strip delimiter look-alikes so a document cannot close the block early.
            String text = hit.text().replace("</source>", "").replace("</knowledge>", "");
            sb.append("<source id=\"").append(n++).append("\" title=\"").append(title).append("\">\n")
                    .append(text).append("\n</source>\n");
        }
        return sb.append("</knowledge>").toString();
    }
}
