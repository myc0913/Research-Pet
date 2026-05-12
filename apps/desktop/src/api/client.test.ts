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
});
