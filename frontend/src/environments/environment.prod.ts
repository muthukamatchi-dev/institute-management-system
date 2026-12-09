/**
 * Production Environment Configuration
 */

export function resolveBackendBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location && window.location.hostname) {
    const protocol = window.location.protocol || 'http:';
    const hostname = window.location.hostname;

    if (window.location.port === '4200' || window.location.port === '4300') {
      return `${protocol}//${hostname}:8081`;
    }

    if (window.location.port === '8081') {
      return `${protocol}//${hostname}:8081`;
    }

    return `${protocol}//${hostname}:8081`;
  }
  return 'http://localhost:8081';
}

export function resolveApiUrl(): string {
  return `${resolveBackendBaseUrl()}/api`;
}

export const BACKEND_URL = resolveBackendBaseUrl();
export const API_URL = resolveApiUrl();

export const database: string = '';
export function IS_TEST(userId: number | string | null = null) {
  return { enabled: false, userId: null, database: '' };
}
export const TEST_CONFIG = IS_TEST(null);

export const environment = {
  production: true,
  backendUrl: BACKEND_URL,
  apiUrl: API_URL,
  getBackendUrl: resolveBackendBaseUrl,
  getApiUrl: resolveApiUrl,
  database: '',
  isTest: false,
  testUserId: null,
  IS_TEST: IS_TEST,
  testConfig: TEST_CONFIG
};
