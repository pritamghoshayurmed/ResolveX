package com.resolvex.common.web;

/** Normalises 1-based {@code page}/{@code per_page} query parameters used across the API. */
public final class Paging {

    public static final int MAX_PER_PAGE = 200;

    private Paging() {
    }

    public static int page(Integer page) {
        return page == null || page < 1 ? 1 : page;
    }

    public static int perPage(Integer perPage, int defaultValue) {
        if (perPage == null || perPage < 1) {
            return defaultValue;
        }
        return Math.min(perPage, MAX_PER_PAGE);
    }

    public static int offset(int page, int perPage) {
        return (page - 1) * perPage;
    }

    public static int pages(long total, int perPage) {
        return (int) Math.max(1, (total + perPage - 1) / perPage);
    }

    public record PageMeta(int page, int perPage, long total, int pages) {
        public static PageMeta of(int page, int perPage, long total) {
            return new PageMeta(page, perPage, total, Paging.pages(total, perPage));
        }
    }
}
