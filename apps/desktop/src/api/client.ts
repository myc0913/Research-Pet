import { API_CONFIG } from "../config/api";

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

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`);
    if (!res.ok) {
      throw new Error(`API error: ${res.status} ${res.statusText}`);
    }
    return res.json() as Promise<T>;
  }

  getHealthLive(): Promise<HealthLiveResponse> {
    return this.request<HealthLiveResponse>("/health/live");
  }

  getHealthReady(): Promise<HealthReadyResponse> {
    return this.request<HealthReadyResponse>("/health/ready");
  }

  getConfigStatus(): Promise<ConfigStatusResponse> {
    return this.request<ConfigStatusResponse>("/config/status");
  }
}

export const apiClient = new ApiClient(API_CONFIG.baseUrl);
