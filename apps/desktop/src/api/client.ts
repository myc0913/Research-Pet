import { apiUrl } from "../config/api";

export interface HealthLiveResponse {
  status: string;
}

export interface ParserCheck {
  ok: boolean;
  name: string;
  version: string | null;
  error_code: string | null;
  message: string | null;
}

export interface HealthReadyChecks {
  data_dir: boolean;
  log_dir: boolean;
  raw_documents_dir: boolean;
  parsed_dir: boolean;
  chunks_dir: boolean;
  summaries_dir: boolean;
  config_dir: boolean;
  parser: ParserCheck;
}

export interface HealthReadyResponse {
  status: string;
  checks: HealthReadyChecks;
}

export interface ConfigStatusResponse {
  app_env: string;
  backend_host: string;
  backend_port: number;
  data_dir: string;
  log_dir: string;
  log_level: string;
}

// Document types

export interface DocumentListItem {
  document_id: string;
  title: string;
  file_name: string;
  status: "imported" | "parsed" | "error";
  page_count: number;
  chunk_count: number;
  file_size: number;
  created_at: string;
}

export interface DocumentListResponse {
  documents: DocumentListItem[];
}

export interface DocumentImportResponse {
  document_id: string;
  title: string;
  file_name: string;
  status: string;
  page_count?: number;
  chunk_count?: number;
  file_size: number;
  file_sha256: string;
  created_at: string;
}

export interface DocumentDetailResponse {
  document_id: string;
  title: string;
  file_name: string;
  status: string;
  created_at: string;
  updated_at: string;
  page_count: number;
  chunk_count: number;
  file_size: number;
  file_sha256: string;
  text_preview: string;
}

export interface ParseResponse {
  document_id: string;
  title: string;
  status: string;
  page_count: number;
  chunk_count: number;
}

export interface DeleteResponse {
  document_id: string;
  deleted: boolean;
}

// Provider types

export interface ProviderTestRequest {
  provider_name: string;
  model: string;
  base_url: string;
  api_key: string;
}

export interface ProviderTestResponse {
  success: boolean;
  message: string;
  model: string;
  latency_ms: number;
  error_code: string | null;
}

// Provider profile types (never contain api_key)

export interface ProviderProfile {
  profile_id: string;
  name: string;
  provider: string;
  base_url: string;
  model: string;
  is_default: boolean;
  has_api_key: boolean;
  last_test_status: string | null;
  last_tested_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProviderProfileCreate {
  name: string;
  provider: string;
  base_url: string;
  model: string;
  is_default: boolean;
  has_api_key: boolean;
}

export interface ProviderProfileUpdate {
  name?: string;
  provider?: string;
  base_url?: string;
  model?: string;
  is_default?: boolean;
  has_api_key?: boolean;
  last_test_status?: string;
  last_tested_at?: string;
}

// Summary types

export interface SummarizeRequest {
  provider_name: string;
  model: string;
  base_url: string;
  api_key: string;
}

export interface QuickSummary {
  document_id: string;
  version_id: string;
  title_or_filename: string;
  one_sentence_summary: string;
  research_problem: string;
  method_overview: string;
  key_contributions: string[];
  limitations: string[];
  confidence_note: string;
  provider: string;
  model: string;
  token_usage: Record<string, unknown>;
  created_at: string;
}

export interface SummarizeResponse {
  summary: QuickSummary | null;
  diagnostics: Record<string, unknown>;
}

// Reading report types

export interface EvidenceRef {
  evidence_id: string;
  document_id: string;
  version_id: string;
  chunk_id: string | null;
  page: number | null;
  page_start: number | null;
  page_end: number | null;
  element_type: string;
  excerpt: string;
  bbox: Record<string, unknown> | null;
  source_api: string | null;
  source_url: string | null;
  doi: string | null;
}

export type ClaimType = "direct_fact" | "grounded_summary" | "model_inference" | "external_result" | "user_note";
export type ConfidenceLabel = "verified" | "ai_generated" | "external" | "uncertain" | "invalid";
export type ValidationStatus = "valid" | "weak" | "invalid";
export type ReportStatus = "ready" | "partial" | "failed";

export interface ReportClaim {
  claim_id: string;
  text: string;
  claim_type: ClaimType;
  confidence_label: ConfidenceLabel;
  evidence_refs: EvidenceRef[];
  validation_status: ValidationStatus;
  user_visible: boolean;
}

export interface ImportantTerm {
  term: string;
  definition: string;
  evidence_ids: string[];
}

export interface ResearchReadingReport {
  report_id: string;
  document_id: string;
  version_id: string;
  title: string;
  paper_type: string;
  pet_summary: string;
  one_sentence_contribution: string;
  research_problem: string;
  method_overview: string;
  key_contributions: ReportClaim[];
  experiments_and_results: ReportClaim[];
  limitations: ReportClaim[];
  open_questions: ReportClaim[];
  important_terms: ImportantTerm[];
  recommended_reading_order: string[];
  evidence_summary: string;
  confidence_overview: Record<string, unknown>;
  status: ReportStatus;
  provider: string;
  model: string;
  generated_at: string;
  diagnostics: Record<string, unknown>;
}

export interface ReadRequest {
  provider_name: string;
  model: string;
  base_url: string;
  api_key: string;
}

export interface ReadResponse {
  report: ResearchReadingReport | null;
  diagnostics: Record<string, unknown>;
}

// Ask This Paper types

export interface AskRequest {
  question: string;
  provider_name: string;
  model: string;
  base_url: string;
  api_key: string;
  version_id?: string;
  max_context_chunks?: number;
  debug?: boolean;
}

export interface CitedChunk {
  evidence_id: string;
  chunk_id: string;
  page_start: number;
  page_end: number;
  excerpt: string;
}

export type AnswerStatus = "answered" | "insufficient_evidence" | "failed";

export interface AskResponse {
  document_id: string;
  version_id: string;
  question: string;
  answer: string;
  answer_status: AnswerStatus;
  evidence_refs: EvidenceRef[];
  cited_chunks: CitedChunk[];
  user_message: string;
  pet_message: string;
  diagnostics?: Record<string, unknown>;
}

// Project types

export interface ProjectCreate {
  name: string;
  description?: string;
}

export interface Project {
  project_id: string;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
  document_ids: string[];
}

export interface ProjectListItem {
  project_id: string;
  name: string;
  description: string;
  document_count: number;
  created_at: string;
}

export interface ProjectDocumentEntry {
  document_id: string;
  title: string;
  file_name: string;
  status: string;
  created_at: string;
}

export interface ProjectDetailResponse {
  project: Project;
  documents: ProjectDocumentEntry[];
}

export interface ProjectListResponse {
  projects: Project[];
}

export interface AddDocumentToProjectResponse {
  project_id: string;
  document_id: string;
  added: boolean;
  status: "added" | "already_present";
  message: string;
}

export interface RemoveDocumentFromProjectResponse {
  project_id: string;
  document_id: string;
  removed: boolean;
}

// Archive suggestion types

export interface ArchiveSuggestionItem {
  project_id: string;
  project_name: string;
  reason: string;
  confidence: "high" | "medium" | "low";
  score: number;
  already_added: boolean;
  matched_signals: string[];
}

export type SuggestionStatus = "suggested" | "no_projects" | "no_signal" | "already_archived" | "failed";

export interface ArchiveSuggestionResponse {
  document_id: string;
  suggestions: ArchiveSuggestionItem[];
  suggestion_count: number;
  status: SuggestionStatus;
  user_message: string;
  no_signal_reason?: string;
  diagnostics?: Record<string, unknown>;
}

class ApiClient {
  private async request<T>(path: string, options?: RequestInit): Promise<T> {
    const res = await fetch(apiUrl(path), options);
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      throw new Error(detail.detail || `API error: ${res.status}`);
    }
    return res.json() as Promise<T>;
  }

  // Health / Config

  getHealthLive(): Promise<HealthLiveResponse> {
    return this.request<HealthLiveResponse>("/health/live");
  }

  getHealthReady(): Promise<HealthReadyResponse> {
    return this.request<HealthReadyResponse>("/health/ready");
  }

  getConfigStatus(): Promise<ConfigStatusResponse> {
    return this.request<ConfigStatusResponse>("/config/status");
  }

  // Documents

  listDocuments(): Promise<DocumentListResponse> {
    return this.request<DocumentListResponse>("/documents");
  }

  getDocument(documentId: string): Promise<DocumentDetailResponse> {
    return this.request<DocumentDetailResponse>(`/documents/${documentId}`);
  }

  async importAndParse(file: File): Promise<DocumentImportResponse> {
    const formData = new FormData();
    formData.append("file", file);
    return this.request<DocumentImportResponse>("/documents/import-and-parse", {
      method: "POST",
      body: formData,
    });
  }

  async parseDocument(documentId: string): Promise<ParseResponse> {
    return this.request<ParseResponse>(`/documents/${documentId}/parse`, {
      method: "POST",
    });
  }

  async deleteDocument(documentId: string): Promise<DeleteResponse> {
    return this.request<DeleteResponse>(`/documents/${documentId}`, {
      method: "DELETE",
    });
  }

  // Providers

  async testProvider(req: ProviderTestRequest): Promise<ProviderTestResponse> {
    return this.request<ProviderTestResponse>("/providers/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
  }

  // Provider profiles

  async listProfiles(): Promise<ProviderProfile[]> {
    return this.request<ProviderProfile[]>("/providers/profiles");
  }

  async createProfile(data: ProviderProfileCreate): Promise<ProviderProfile> {
    return this.request<ProviderProfile>("/providers/profiles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  }

  async updateProfile(profileId: string, data: ProviderProfileUpdate): Promise<ProviderProfile> {
    return this.request<ProviderProfile>(`/providers/profiles/${profileId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  }

  async deleteProfile(profileId: string): Promise<{ profile_id: string; deleted: boolean }> {
    return this.request<{ profile_id: string; deleted: boolean }>(`/providers/profiles/${profileId}`, {
      method: "DELETE",
    });
  }

  async setDefaultProfile(profileId: string): Promise<ProviderProfile> {
    return this.request<ProviderProfile>(`/providers/profiles/${profileId}/set-default`, {
      method: "POST",
    });
  }

  // Summaries

  async summarizeDocument(
    documentId: string,
    req: SummarizeRequest,
  ): Promise<SummarizeResponse> {
    return this.request<SummarizeResponse>(
      `/documents/${documentId}/summarize`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req),
      },
    );
  }

  async getSummary(documentId: string): Promise<QuickSummary> {
    return this.request<QuickSummary>(`/documents/${documentId}/summary`);
  }

  // Ask This Paper

  async askDocument(
    documentId: string,
    req: AskRequest,
  ): Promise<AskResponse> {
    return this.request<AskResponse>(
      `/documents/${documentId}/ask`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req),
      },
    );
  }

  // Projects

  async createProject(data: ProjectCreate): Promise<Project> {
    return this.request<Project>("/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  }

  async listProjects(): Promise<ProjectListResponse> {
    return this.request<ProjectListResponse>("/projects");
  }

  async getProject(projectId: string): Promise<ProjectDetailResponse> {
    return this.request<ProjectDetailResponse>(`/projects/${projectId}`);
  }

  async addDocumentToProject(
    projectId: string,
    documentId: string,
  ): Promise<AddDocumentToProjectResponse> {
    return this.request<AddDocumentToProjectResponse>(
      `/projects/${projectId}/documents`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ document_id: documentId }),
      },
    );
  }

  async removeDocumentFromProject(
    projectId: string,
    documentId: string,
  ): Promise<RemoveDocumentFromProjectResponse> {
    return this.request<RemoveDocumentFromProjectResponse>(
      `/projects/${projectId}/documents/${documentId}`,
      { method: "DELETE" },
    );
  }

  // Archive suggestions

  async getArchiveSuggestions(documentId: string): Promise<ArchiveSuggestionResponse> {
    return this.request<ArchiveSuggestionResponse>(
      `/documents/${documentId}/archive-suggestions`,
    );
  }

  // Reading reports

  async readDocument(
    documentId: string,
    req: ReadRequest,
  ): Promise<ReadResponse> {
    return this.request<ReadResponse>(
      `/documents/${documentId}/read`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req),
      },
    );
  }

  async getDocumentReport(documentId: string): Promise<ResearchReadingReport> {
    return this.request<ResearchReadingReport>(`/documents/${documentId}/report`);
  }
}

export const apiClient = new ApiClient();
