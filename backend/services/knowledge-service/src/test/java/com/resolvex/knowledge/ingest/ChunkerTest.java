package com.resolvex.knowledge.ingest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

class ChunkerTest {

    @Test
    void shortTextIsOneChunk() {
        assertEquals(List.of("Hello world."), new Chunker(500, 50).chunk("  Hello world.  "));
    }

    @Test
    void chunksRespectSizeAndCoverAllText() {
        String paragraph = "The quick brown fox jumps over the lazy dog. ".repeat(12).trim();
        String text = String.join("\n\n", paragraph, paragraph, paragraph, paragraph);
        List<String> chunks = new Chunker(600, 80).chunk(text);
        assertTrue(chunks.size() > 1);
        for (String chunk : chunks) {
            assertTrue(chunk.length() <= 600 + 80 + 2, "chunk too long: " + chunk.length());
        }
        assertTrue(String.join(" ", chunks).contains("lazy dog"));
    }

    @Test
    void overlongSentenceIsHardSplit() {
        String blob = "x".repeat(2_500);
        List<String> chunks = new Chunker(1000, 100).chunk(blob);
        assertTrue(chunks.size() >= 3);
        assertTrue(chunks.stream().allMatch(c -> c.length() <= 1000 + 100 + 2));
    }

    @Test
    void rejectsInvalidSettings() {
        assertThrows(IllegalArgumentException.class, () -> new Chunker(100, 10));
        assertThrows(IllegalArgumentException.class, () -> new Chunker(1000, 600));
    }
}
