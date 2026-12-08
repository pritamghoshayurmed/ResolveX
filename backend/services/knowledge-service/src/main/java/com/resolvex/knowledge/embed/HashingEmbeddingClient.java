package com.resolvex.knowledge.embed;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Deterministic, credential-free embeddings for local development and tests: feature hashing of word
 * unigrams, bigrams and character trigrams with sublinear term frequency. It captures lexical overlap,
 * not meaning - use Bedrock embeddings for real deployments.
 */
public class HashingEmbeddingClient implements EmbeddingClient {

    private static final Pattern WORD = Pattern.compile("[\\p{L}\\p{N}]+");
    private static final Set<String> STOP = Set.of("the", "a", "an", "and", "or", "of", "to", "in", "is", "it",
            "for", "on", "with", "as", "at", "by", "be", "this", "that", "are", "was", "i", "you", "my", "me",
            "do", "does", "can", "how", "what", "we", "our", "your", "from", "if", "will");

    @Override
    public Result embed(List<String> texts) {
        List<float[]> vectors = new ArrayList<>(texts.size());
        long tokens = 0;
        for (String text : texts) {
            List<String> words = words(text);
            tokens += words.size();
            vectors.add(vector(words));
        }
        return new Result(vectors, tokens);
    }

    @Override
    public String model() {
        return "local-hashing-v1";
    }

    static List<String> words(String text) {
        List<String> words = new ArrayList<>();
        Matcher m = WORD.matcher(text.toLowerCase(Locale.ROOT));
        while (m.find()) {
            String w = m.group();
            if (!STOP.contains(w)) {
                words.add(stem(w));
            }
        }
        return words;
    }

    /** Very light suffix stripping so "orders"/"ordered"/"ordering" share a feature. */
    private static String stem(String w) {
        if (w.length() > 5 && w.endsWith("ing")) {
            return w.substring(0, w.length() - 3);
        }
        if (w.length() > 4 && w.endsWith("ed")) {
            return w.substring(0, w.length() - 2);
        }
        if (w.length() > 3 && w.endsWith("s") && !w.endsWith("ss")) {
            return w.substring(0, w.length() - 1);
        }
        return w;
    }

    private static float[] vector(List<String> words) {
        Map<String, Integer> counts = new HashMap<>();
        for (int i = 0; i < words.size(); i++) {
            String w = words.get(i);
            counts.merge("w:" + w, 1, Integer::sum);
            if (i + 1 < words.size()) {
                counts.merge("b:" + w + "_" + words.get(i + 1), 1, Integer::sum);
            }
            String padded = "#" + w + "#";
            for (int j = 0; j + 3 <= padded.length(); j++) {
                counts.merge("c:" + padded.substring(j, j + 3), 1, Integer::sum);
            }
        }
        float[] v = new float[DIMENSIONS];
        for (Map.Entry<String, Integer> e : counts.entrySet()) {
            String key = e.getKey();
            // Whole words dominate; bigrams add phrase signal; trigrams give typo/inflection tolerance.
            double typeWeight = switch (key.charAt(0)) {
                case 'w' -> 1.0;
                case 'b' -> 0.6;
                default -> 0.15;
            };
            int h = murmur(key);
            int index = Math.floorMod(h, DIMENSIONS);
            float sign = ((h >>> 16) & 1) == 0 ? 1f : -1f;
            v[index] += sign * (float) (typeWeight * (1 + Math.log(e.getValue())));
        }
        double norm = 0;
        for (float x : v) {
            norm += x * x;
        }
        if (norm > 0) {
            float inv = (float) (1 / Math.sqrt(norm));
            for (int i = 0; i < v.length; i++) {
                v[i] *= inv;
            }
        }
        return v;
    }

    private static int murmur(String key) {
        byte[] data = key.getBytes(StandardCharsets.UTF_8);
        int h = 0x9747b28c;
        for (byte b : data) {
            h ^= b;
            h *= 0x5bd1e995;
            h ^= h >>> 15;
        }
        h ^= h >>> 13;
        h *= 0x5bd1e995;
        h ^= h >>> 15;
        return h;
    }
}
