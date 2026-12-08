package com.resolvex.knowledge.ingest;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;

/** Plain-text extraction for the formats the knowledge base accepts. */
public final class TextExtractor {

    public record Extracted(String text, String mimeType) {
    }

    private TextExtractor() {
    }

    public static Extracted extract(byte[] bytes, String contentType, String filename) {
        String type = contentType == null ? "" : contentType.toLowerCase(Locale.ROOT);
        String name = filename == null ? "" : filename.toLowerCase(Locale.ROOT);
        try {
            if (type.contains("pdf") || name.endsWith(".pdf")) {
                try (PDDocument pdf = Loader.loadPDF(bytes)) {
                    return new Extracted(new PDFTextStripper().getText(pdf), "application/pdf");
                }
            }
            if (type.contains("html") || name.endsWith(".html") || name.endsWith(".htm")) {
                return new Extracted(html(new String(bytes, StandardCharsets.UTF_8)), "text/html");
            }
            if (type.startsWith("text/") || type.contains("json") || type.contains("csv") || type.contains("markdown")
                    || name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".csv") || name.endsWith(".json")
                    || type.isEmpty()) {
                return new Extracted(new String(bytes, StandardCharsets.UTF_8), type.isEmpty() ? "text/plain" : type);
            }
        } catch (IOException e) {
            throw new IllegalArgumentException("Could not read the file: " + e.getMessage(), e);
        }
        throw new IllegalArgumentException("Unsupported file type. Upload PDF, HTML, Markdown, CSV, JSON or plain text.");
    }

    public static String html(String html) {
        Document doc = Jsoup.parse(html);
        doc.select("script, style, noscript, nav, footer, header, svg, iframe, form").remove();
        // Keep block structure so the chunker can split on paragraphs.
        doc.select("br").after("\\n");
        doc.select("p, h1, h2, h3, h4, h5, h6, li, tr, div, section, article").after("\\n\\n");
        String text = doc.body() == null ? doc.text() : doc.body().text();
        return text.replace("\\n", "\n");
    }
}
