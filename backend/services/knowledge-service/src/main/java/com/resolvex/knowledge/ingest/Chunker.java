package com.resolvex.knowledge.ingest;

import java.util.ArrayList;
import java.util.List;

/**
 * Splits text into overlapping chunks on natural boundaries: paragraphs first, then sentences, then a
 * hard cut for pathological input. Overlap carries the tail of the previous chunk forward so answers that
 * straddle a boundary are still retrievable.
 */
public final class Chunker {

    public static final int MAX_CHUNKS = 5_000;

    private final int size;
    private final int overlap;

    public Chunker(int size, int overlap) {
        if (size < 200 || overlap < 0 || overlap >= size / 2) {
            throw new IllegalArgumentException("Invalid chunk settings: size=" + size + ", overlap=" + overlap);
        }
        this.size = size;
        this.overlap = overlap;
    }

    public List<String> chunk(String text) {
        String normalized = text.replace("\r\n", "\n").replaceAll("[ \\t\\x0B\\f]+", " ").replaceAll("\n{3,}", "\n\n").trim();
        List<String> pieces = new ArrayList<>();
        for (String paragraph : normalized.split("\n\\s*\n")) {
            String p = paragraph.trim();
            if (p.isEmpty()) {
                continue;
            }
            if (p.length() <= size) {
                pieces.add(p);
            } else {
                pieces.addAll(splitLong(p));
            }
        }

        List<String> chunks = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        for (String piece : pieces) {
            if (current.length() > 0 && current.length() + 2 + piece.length() > size) {
                chunks.add(current.toString());
                String carry = tail(current.toString());
                current.setLength(0);
                if (!carry.isEmpty()) {
                    current.append(carry).append(' ');
                }
            }
            if (current.length() > 0 && !current.toString().endsWith(" ")) {
                current.append("\n\n");
            }
            current.append(piece);
            if (chunks.size() >= MAX_CHUNKS) {
                break;
            }
        }
        if (current.length() > 0 && chunks.size() < MAX_CHUNKS) {
            chunks.add(current.toString().trim());
        }
        return chunks;
    }

    private List<String> splitLong(String paragraph) {
        List<String> out = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        for (String sentence : paragraph.split("(?<=[.!?])\\s+")) {
            if (sentence.length() > size) {
                if (current.length() > 0) {
                    out.add(current.toString());
                    current.setLength(0);
                }
                for (int i = 0; i < sentence.length(); i += size - overlap) {
                    out.add(sentence.substring(i, Math.min(sentence.length(), i + size)));
                }
                continue;
            }
            if (current.length() + 1 + sentence.length() > size) {
                out.add(current.toString());
                current.setLength(0);
            }
            if (current.length() > 0) {
                current.append(' ');
            }
            current.append(sentence);
        }
        if (current.length() > 0) {
            out.add(current.toString());
        }
        return out;
    }

    private String tail(String chunk) {
        if (overlap == 0 || chunk.length() <= overlap) {
            return overlap == 0 ? "" : chunk;
        }
        String tail = chunk.substring(chunk.length() - overlap);
        int space = tail.indexOf(' ');
        return space > 0 ? tail.substring(space + 1) : tail;
    }

    /** Rough token estimate (≈4 characters per token) for usage metering. */
    public static int estimateTokens(String text) {
        return Math.max(1, text.length() / 4);
    }
}
