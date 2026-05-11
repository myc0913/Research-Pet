const DEV_API_BASE_URL = "/api";
const RELEASE_BACKEND_ORIGIN = "http://127.0.0.1:18080";
const API_PATH_PREFIX = "/api";

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

export function getDefaultApiBaseUrl(isDev: boolean): string {
  return isDev
    ? DEV_API_BASE_URL
    : `${RELEASE_BACKEND_ORIGIN}${API_PATH_PREFIX}`;
}

export function getApiBaseUrl(
  envBaseUrl: string | undefined,
  isDev: boolean,
): string {
  const configuredBaseUrl = envBaseUrl?.trim();
  return trimTrailingSlash(
    configuredBaseUrl || getDefaultApiBaseUrl(isDev),
  );
}

export const API_CONFIG = {
  baseUrl: getApiBaseUrl(
    import.meta.env.VITE_API_BASE_URL,
    import.meta.env.DEV,
  ),
} as const;

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${API_CONFIG.baseUrl}${normalizedPath}`;
}
