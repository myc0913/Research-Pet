import { apiUrl } from "../config/api";

export interface HealthLiveResponse {
  status: string;
}

export interface HealthReadyResponse {
  status: string;
  checks: Record<string, boolean>;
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
}

export const apiClient = new ApiClient();
