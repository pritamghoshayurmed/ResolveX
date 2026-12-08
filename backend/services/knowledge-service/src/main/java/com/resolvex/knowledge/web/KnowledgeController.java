package com.resolvex.knowledge.web;

import com.resolvex.common.security.CurrentUser;
import com.resolvex.knowledge.KnowledgeService;
import com.resolvex.knowledge.api.Dtos.CreateDocumentRequest;
import com.resolvex.knowledge.api.Dtos.CreateKnowledgeBaseRequest;
import com.resolvex.knowledge.api.Dtos.DocumentDto;
import com.resolvex.knowledge.api.Dtos.IndexResult;
import com.resolvex.knowledge.api.Dtos.KnowledgeBaseDto;
import com.resolvex.knowledge.api.Dtos.SearchHit;
import com.resolvex.knowledge.api.Dtos.SearchRequest;
import com.resolvex.knowledge.api.Dtos.UpdateKnowledgeBaseRequest;
import jakarta.validation.Valid;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
public class KnowledgeController {

    private final KnowledgeService service;

    public KnowledgeController(KnowledgeService service) {
        this.service = service;
    }

    @GetMapping("/v1/knowledge-bases")
    @PreAuthorize("@perm.has('kb:read')")
    public List<KnowledgeBaseDto> list() {
        return service.list(CurrentUser.get().orgId());
    }

    @PostMapping("/v1/knowledge-bases")
    @PreAuthorize("@perm.has('kb:manage')")
    @ResponseStatus(HttpStatus.CREATED)
    public KnowledgeBaseDto create(@Valid @RequestBody CreateKnowledgeBaseRequest request) {
        return service.create(CurrentUser.get(), request.name(), request.description());
    }

    @GetMapping("/v1/knowledge-bases/{kbId}")
    @PreAuthorize("@perm.has('kb:read')")
    public KnowledgeBaseDto get(@PathVariable UUID kbId) {
        return service.get(CurrentUser.get().orgId(), kbId);
    }

    @PatchMapping("/v1/knowledge-bases/{kbId}")
    @PreAuthorize("@perm.has('kb:manage')")
    public KnowledgeBaseDto update(@PathVariable UUID kbId, @Valid @RequestBody UpdateKnowledgeBaseRequest request) {
        return service.update(CurrentUser.get(), kbId, request.name(), request.description());
    }

    @DeleteMapping("/v1/knowledge-bases/{kbId}")
    @PreAuthorize("@perm.has('kb:manage')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID kbId) {
        service.delete(CurrentUser.get(), kbId);
    }

    @GetMapping("/v1/knowledge-bases/{kbId}/documents")
    @PreAuthorize("@perm.has('kb:read')")
    public List<DocumentDto> documents(@PathVariable UUID kbId) {
        return service.documents(CurrentUser.get().orgId(), kbId);
    }

    @PostMapping(path = "/v1/knowledge-bases/{kbId}/documents", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("@perm.has('kb:manage')")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public DocumentDto addDocument(@PathVariable UUID kbId, @Valid @RequestBody CreateDocumentRequest request) {
        return service.addDocument(CurrentUser.get(), kbId, request);
    }

    @PostMapping(path = "/v1/knowledge-bases/{kbId}/documents/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("@perm.has('kb:manage')")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public DocumentDto upload(@PathVariable UUID kbId, @RequestPart("file") MultipartFile file,
                              @RequestParam(required = false) String title) {
        return service.upload(CurrentUser.get(), kbId, file, title);
    }

    @PostMapping("/v1/knowledge-bases/{kbId}/search")
    @PreAuthorize("@perm.has('kb:read')")
    public List<SearchHit> search(@PathVariable UUID kbId, @Valid @RequestBody SearchRequest request) {
        List<UUID> kbIds = new ArrayList<>(request.kbIds() == null ? List.of() : request.kbIds());
        if (kbIds.isEmpty()) {
            kbIds.add(kbId);
        }
        return service.search(CurrentUser.get().orgId(), kbIds, request.query(), request.topK(), request.minScore(),
                "dashboard");
    }

    @GetMapping("/v1/documents/{documentId}")
    @PreAuthorize("@perm.has('kb:read')")
    public DocumentDto document(@PathVariable UUID documentId) {
        return service.document(CurrentUser.get().orgId(), documentId);
    }

    @PostMapping("/v1/documents/{documentId}/index")
    @PreAuthorize("@perm.has('kb:manage')")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public IndexResult reindex(@PathVariable UUID documentId) {
        return service.reindex(CurrentUser.get(), documentId);
    }

    @DeleteMapping("/v1/documents/{documentId}")
    @PreAuthorize("@perm.has('kb:manage')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDocument(@PathVariable UUID documentId) {
        service.deleteDocument(CurrentUser.get(), documentId);
    }
}
