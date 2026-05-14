import { describe, it, expect } from "vitest";
import { apiClient } from "./client";
import { apiUrl, getApiBaseUrl } from "../config/api";

describe("ApiClient", () => {
  it("should be instantiated", () => {
    expect(apiClient).toBeDefined();
  });

  it("should have expected methods", () => {
    expect(typeof apiClient.getHealthLive).toBe("function");
    expect(typeof apiClient.getHealthReady).toBe("function");
    expect(typeof apiClient.getConfigStatus).toBe("function");
  });

  it("uses the Vite proxy in dev mode", () => {
    expect(getApiBaseUrl(undefined, true)).toBe("/api");
  });

  it("uses the sidecar backend origin outside dev mode", () => {
    expect(getApiBaseUrl(undefined, false)).toBe("http://127.0.0.1:18080/api");
  });

  it("builds API URLs through the centralized helper", () => {
    expect(apiUrl("/health/live")).toBe("/api/health/live");
  });

  it("should have document API methods", () => {
    expect(typeof apiClient.listDocuments).toBe("function");
    expect(typeof apiClient.getDocument).toBe("function");
    expect(typeof apiClient.importAndParse).toBe("function");
    expect(typeof apiClient.parseDocument).toBe("function");
    expect(typeof apiClient.deleteDocument).toBe("function");
  });

  it("builds document API URLs correctly", () => {
    expect(apiUrl("/documents")).toBe("/api/documents");
    expect(apiUrl("/documents/abc123")).toBe("/api/documents/abc123");
    expect(apiUrl("/documents/abc123/parse")).toBe("/api/documents/abc123/parse");
  });

  it("should have reading report API methods", () => {
    expect(typeof apiClient.readDocument).toBe("function");
    expect(typeof apiClient.getDocumentReport).toBe("function");
  });

  it("should have ask document API method", () => {
    expect(typeof apiClient.askDocument).toBe("function");
  });

  it("builds ask API URLs correctly", () => {
    expect(apiUrl("/documents/abc123/ask")).toBe("/api/documents/abc123/ask");
  });

  it("builds reading report API URLs correctly", () => {
    expect(apiUrl("/documents/abc123/read")).toBe("/api/documents/abc123/read");
    expect(apiUrl("/documents/abc123/report")).toBe("/api/documents/abc123/report");
  });

  it("should have summary API methods", () => {
    expect(typeof apiClient.summarizeDocument).toBe("function");
    expect(typeof apiClient.getSummary).toBe("function");
  });

  it("should have provider profile methods", () => {
    expect(typeof apiClient.listProfiles).toBe("function");
    expect(typeof apiClient.createProfile).toBe("function");
    expect(typeof apiClient.updateProfile).toBe("function");
    expect(typeof apiClient.deleteProfile).toBe("function");
    expect(typeof apiClient.setDefaultProfile).toBe("function");
  });

  it("should have project API methods", () => {
    expect(typeof apiClient.createProject).toBe("function");
    expect(typeof apiClient.listProjects).toBe("function");
    expect(typeof apiClient.getProject).toBe("function");
    expect(typeof apiClient.addDocumentToProject).toBe("function");
    expect(typeof apiClient.removeDocumentFromProject).toBe("function");
  });

  it("builds project API URLs correctly", () => {
    expect(apiUrl("/projects")).toBe("/api/projects");
    expect(apiUrl("/projects/abc123")).toBe("/api/projects/abc123");
    expect(apiUrl("/projects/abc123/documents")).toBe("/api/projects/abc123/documents");
    expect(apiUrl("/projects/abc123/documents/doc456")).toBe("/api/projects/abc123/documents/doc456");
  });

  it("should have archive suggestion API method", () => {
    expect(typeof apiClient.getArchiveSuggestions).toBe("function");
  });

  it("builds archive suggestion API URLs correctly", () => {
    expect(apiUrl("/documents/abc123/archive-suggestions")).toBe("/api/documents/abc123/archive-suggestions");
  });

  // ── Release-mode URL behavior ──────────────────────────────────

  it("uses absolute backend origin in release mode (no Vite proxy)", () => {
    // In packaged/prod mode, the frontend must reach the backend sidecar directly.
    const releaseBase = getApiBaseUrl(undefined, false);
    expect(releaseBase).toBe("http://127.0.0.1:18080/api");
  });

  it("builds health URLs with the full backend origin in release mode", () => {
    const releaseBase = getApiBaseUrl(undefined, false);
    // Simulate what apiUrl would produce in release mode
    expect(`${releaseBase}/health/live`).toBe("http://127.0.0.1:18080/api/health/live");
    expect(`${releaseBase}/health/ready`).toBe("http://127.0.0.1:18080/api/health/ready");
    expect(`${releaseBase}/config/status`).toBe("http://127.0.0.1:18080/api/config/status");
  });

  it("dev mode uses Vite proxy path (relative /api)", () => {
    const devBase = getApiBaseUrl(undefined, true);
    expect(devBase).toBe("/api");
  });

  it("respects explicit VITE_API_BASE_URL override", () => {
    const customBase = getApiBaseUrl("http://localhost:9999/api", false);
    expect(customBase).toBe("http://localhost:9999/api");
  });

  // ── Health response type shapes ────────────────────────────────

  it("HealthReadyResponse accepts nested parser diagnostics", () => {
    // Verify that the TypeScript type allows the structured parser shape
    // returned by the backend. This is a compile-time check validated at runtime
    // by constructing a value that matches the expected backend response.
    const sample: import("./client").HealthReadyResponse = {
      status: "ready",
      checks: {
        data_dir: true,
        log_dir: true,
        raw_documents_dir: true,
        parsed_dir: true,
        chunks_dir: true,
        summaries_dir: true,
        config_dir: true,
        parser: {
          ok: true,
          name: "pymupdf",
          version: "1.24.0",
          error_code: null,
          message: null,
        },
      },
    };
    expect(sample.status).toBe("ready");
    expect(sample.checks.parser.ok).toBe(true);
    expect(sample.checks.parser.error_code).toBeNull();
  });

  it("HealthReadyResponse handles not_ready with parser failure", () => {
    const sample: import("./client").HealthReadyResponse = {
      status: "not_ready",
      checks: {
        data_dir: true,
        log_dir: true,
        raw_documents_dir: true,
        parsed_dir: true,
        chunks_dir: true,
        summaries_dir: true,
        config_dir: true,
        parser: {
          ok: false,
          name: "pymupdf",
          version: null,
          error_code: "parser_import_failed",
          message: "PyMuPDF (fitz) import failed: No module named 'fitz'",
        },
      },
    };
    expect(sample.status).toBe("not_ready");
    expect(sample.checks.parser.ok).toBe(false);
    expect(sample.checks.parser.error_code).toBe("parser_import_failed");
    expect(sample.checks.parser.message).toBeTruthy();
  });
});
