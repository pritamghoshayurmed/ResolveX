package com.resolvex.knowledge.web;

import com.resolvex.knowledge.KnowledgeService;
import com.resolvex.knowledge.api.Dtos.InternalSearchRequest;
import com.resolvex.knowledge.api.Dtos.SearchHit;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Retrieval endpoint for the chat and voice runtimes. */
@RestController
public class InternalKnowledgeController {

    private final KnowledgeService service;

    public InternalKnowledgeController(KnowledgeService service) {
        this.service = service;
    }

    @PostMapping("/internal/search")
    public List<SearchHit> search(@Valid @RequestBody InternalSearchRequest request) {
        return service.search(request.orgId(), request.kbIds(), request.query(), request.topK(), request.minScore(),
                request.source() == null ? "runtime" : request.source());
    }
}
