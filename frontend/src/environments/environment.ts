/**
 * Global Environment & Dynamic URL Configuration
 *
 * Automatically resolves backend base URL and API URL from the current
 * browser location (supports localhost, *.localhost, *.nip.io, LAN IPs, and production domains).
 */

export function resolveBackendBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location && window.location.hostname) {
    const protocol = window.location.protocol || 'http:';
    const hostname = window.location.hostname;
    const port = window.location.port;

    // When running the frontend dev server (port 4200 or 4300),
    // the backend is on port 8081 of the same hostname/IP.
    if (port === '4200' || port === '4300') {
      return `${protocol}//${hostname}:8081`;
    }

    if (port === '8081') {
      return `${protocol}//${hostname}:8081`;
    }

    // Standard HTTP/HTTPS production deployment (reverse proxy / Spring Boot on 80/443)
    if (!port || port === '80' || port === '443') {
      return `${protocol}//${hostname}${port ? ':' + port : ''}`;
    }

    // Default to port 8081 for other ports
    return `${protocol}//${hostname}:8081`;
  }
  return 'http://localhost:8081';
}

export function resolveApiUrl(): string {
  return `${resolveBackendBaseUrl()}/api`;
}

// Global exported URL variables
export const BACKEND_URL = resolveBackendBaseUrl();
export const API_URL = resolveApiUrl();

/**
 * Developer Test & Auto-Login Configuration
 * 
 * To auto-login without entering credentials, simply configure:
 *   database = 'any database'; // e.g. 'institute_db', 'bright_academy_bright_academy', 'classivo_shared_tenants'
 *   IS_TEST(user_id);          // e.g. IS_TEST(1)
 *
 * To disable test auto-login, set IS_TEST(null)
 */
export const database: string = 'institute_db';

export function IS_TEST(userId: number | string | null = 1) {
  return {
    enabled: userId !== null && userId !== undefined,
    userId: userId || 1,
    database: database
  };
}

export const TEST_CONFIG = IS_TEST(1);

export const environment = {
  production: false,
  backendUrl: BACKEND_URL,
  apiUrl: API_URL,
  getBackendUrl: resolveBackendBaseUrl,
  getApiUrl: resolveApiUrl,
  database: database,
  isTest: TEST_CONFIG.enabled,
  testUserId: TEST_CONFIG.userId,
  IS_TEST: IS_TEST,
  testConfig: TEST_CONFIG
};
