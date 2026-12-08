package com.resolvex.knowledge.embed;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

class HashingEmbeddingClientTest {

    private final HashingEmbeddingClient client = new HashingEmbeddingClient();

    @Test
    void vectorsAreUnitLength() {
        float[] v = client.embed(List.of("Robotic arms include a 24-month warranty")).vectors().getFirst();
        assertEquals(EmbeddingClient.DIMENSIONS, v.length);
        assertEquals(1.0, dot(v, v), 1e-4);
    }

    @Test
    void relatedTextScoresHigherThanUnrelatedText() {
        List<float[]> v = client.embed(List.of(
                "how long is the warranty",
                "All robotic arms include a 24-month limited warranty covering manufacturing defects.",
                "Orders ship within 5 business days and returns are accepted within 30 days.")).vectors();
        double related = dot(v.get(0), v.get(1));
        double unrelated = dot(v.get(0), v.get(2));
        assertTrue(related > 0.05, "related score should be clearly positive, was " + related);
        assertTrue(related > unrelated + 0.05, "related " + related + " vs unrelated " + unrelated);
    }

    @Test
    void inflectionsShareFeatures() {
        List<float[]> v = client.embed(List.of("calibrate joints", "calibrating the joint")).vectors();
        assertTrue(dot(v.get(0), v.get(1)) > 0.3);
    }

    @Test
    void deterministic() {
        float[] a = client.embed(List.of("same text")).vectors().getFirst();
        float[] b = client.embed(List.of("same text")).vectors().getFirst();
        assertEquals(1.0, dot(a, b), 1e-6);
    }

    private static double dot(float[] a, float[] b) {
        double sum = 0;
        for (int i = 0; i < a.length; i++) {
            sum += a[i] * b[i];
        }
        return sum;
    }
}
