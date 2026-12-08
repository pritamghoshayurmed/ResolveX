package com.resolvex.knowledge.embed;

import java.util.List;

/** Turns text into L2-normalised vectors of {@link #DIMENSIONS} floats. */
public interface EmbeddingClient {

    int DIMENSIONS = 1024;

    record Result(List<float[]> vectors, long inputTokens) {
    }

    Result embed(List<String> texts);

    String model();
}
