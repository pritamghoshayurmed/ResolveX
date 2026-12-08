package com.resolvex.knowledge.embed;

import com.resolvex.common.json.Json;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import software.amazon.awssdk.core.SdkBytes;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.bedrockruntime.BedrockRuntimeClient;
import software.amazon.awssdk.services.bedrockruntime.model.InvokeModelRequest;
import software.amazon.awssdk.services.bedrockruntime.model.InvokeModelResponse;

/**
 * Amazon Titan Text Embeddings V2 through Bedrock InvokeModel. Titan embeds one text per call, so calls
 * run concurrently on virtual threads, bounded to avoid throttling. Credentials come from the default
 * AWS provider chain (env vars, profile, or instance/task role).
 */
public class BedrockTitanEmbeddingClient implements EmbeddingClient, AutoCloseable {

    private static final int MAX_CONCURRENCY = 8;
    private static final int MAX_INPUT_CHARS = 40_000;

    private final BedrockRuntimeClient client;
    private final String modelId;
    private final Semaphore permits = new Semaphore(MAX_CONCURRENCY);

    public BedrockTitanEmbeddingClient(String region, String modelId) {
        this.client = BedrockRuntimeClient.builder().region(Region.of(region)).build();
        this.modelId = modelId;
    }

    @Override
    public Result embed(List<String> texts) {
        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<Single>> futures = new ArrayList<>();
            for (String text : texts) {
                futures.add(executor.submit(() -> embedOne(text)));
            }
            List<float[]> vectors = new ArrayList<>(texts.size());
            long tokens = 0;
            for (Future<Single> future : futures) {
                Single single = future.get();
                vectors.add(single.vector());
                tokens += single.tokens();
            }
            return new Result(vectors, tokens);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Embedding interrupted", e);
        } catch (java.util.concurrent.ExecutionException e) {
            throw new IllegalStateException("Bedrock embedding failed: " + e.getCause().getMessage(), e.getCause());
        }
    }

    private record Single(float[] vector, long tokens) {
    }

    private Single embedOne(String text) throws InterruptedException {
        String input = text.length() > MAX_INPUT_CHARS ? text.substring(0, MAX_INPUT_CHARS) : text;
        String body = Json.write(Map.of("inputText", input, "dimensions", DIMENSIONS, "normalize", true));
        permits.acquire();
        try {
            InvokeModelResponse response = client.invokeModel(InvokeModelRequest.builder()
                    .modelId(modelId)
                    .contentType("application/json")
                    .accept("application/json")
                    .body(SdkBytes.fromUtf8String(body))
                    .build());
            TitanResponse parsed = Json.read(response.body().asUtf8String(), TitanResponse.class);
            float[] vector = new float[parsed.embedding().size()];
            for (int i = 0; i < vector.length; i++) {
                vector[i] = parsed.embedding().get(i).floatValue();
            }
            return new Single(vector, parsed.inputTextTokenCount() == null ? 0 : parsed.inputTextTokenCount());
        } finally {
            permits.release();
        }
    }

    /** Titan's response uses camelCase, so field names are mapped explicitly. */
    record TitanResponse(@com.fasterxml.jackson.annotation.JsonProperty("embedding") List<Double> embedding,
                         @com.fasterxml.jackson.annotation.JsonProperty("inputTextTokenCount") Long inputTextTokenCount) {
    }

    @Override
    public String model() {
        return modelId;
    }

    @Override
    public void close() {
        client.close();
    }
}
