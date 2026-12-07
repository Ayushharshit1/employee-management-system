import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { ApiErrorPayload, ApiResponse, AuthResponse } from '../types/api';

const ACCESS_TOKEN_KEY = 'ems_access_token';
const REFRESH_TOKEN_KEY = 'ems_refresh_token';

let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:8080/api/v1';

export class ApiClientError extends Error {
  status: number;
  errorCode: string;
  fieldErrors: Record<string, string> | null;

  constructor(
    message: string,
    status: number,
    errorCode = 'API_ERROR',
    fieldErrors: Record<string, string> | null = null
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errorCode = errorCode;
    this.fieldErrors = fieldErrors;
  }
}

export function setAuthTokens(accessToken: string, refreshToken: string) {
  inMemoryAccessToken = accessToken;
  sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function getAccessToken(): string | null {
  if (inMemoryAccessToken) return inMemoryAccessToken;
  inMemoryAccessToken = sessionStorage.getItem(ACCESS_TOKEN_KEY);
  return inMemoryAccessToken;
}

export function getRefreshToken(): string | null {
  return sessionStorage.getItem(REFRESH_TOKEN_KEY);
}

export function clearAuthTokens() {
  inMemoryAccessToken = null;
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function registerUnauthorizedHandler(handler: () => void) {
  onUnauthorizedCallback = handler;
}

export function extractApiError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error;
  }
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<ApiErrorPayload>;
    const status = axiosErr.response?.status ?? 0;
    const payload = axiosErr.response?.data;

    if (payload && typeof payload.message === 'string') {
      return new ApiClientError(
        payload.message,
        status,
        payload.errorCode || 'API_ERROR',
        payload.fieldErrors ?? null
      );
    }

    if (status === 401) {
      return new ApiClientError('Your session has expired. Please sign in again.', 401, 'UNAUTHORIZED');
    }
    if (status === 403) {
      return new ApiClientError('You do not have permission to perform this action.', 403, 'FORBIDDEN');
    }
    if (status === 404) {
      return new ApiClientError('The requested resource was not found.', 404, 'NOT_FOUND');
    }
    if (status >= 500) {
      return new ApiClientError('Server error occurred. Please try again shortly.', status, 'SERVER_ERROR');
    }
    return new ApiClientError(
      axiosErr.message || 'Unable to connect to the backend API.',
      status,
      'NETWORK_ERROR'
    );
  }
  return new ApiClientError(
    error instanceof Error ? error.message : 'Unexpected error occurred',
    0,
    'UNKNOWN_ERROR'
  );
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

async function attemptTokenRefresh(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = axios
      .post<ApiResponse<AuthResponse>>(
        `${API_BASE_URL}/auth/refresh`,
        { refreshToken },
        { headers: { 'Content-Type': 'application/json' }, timeout: 10000 }
      )
      .then((res) => {
        const data = res.data?.data;
        if (!data?.accessToken || !data?.refreshToken) {
          throw new Error('Invalid refresh response');
        }
        setAuthTokens(data.accessToken, data.refreshToken);
        return data.accessToken;
      })
      .catch(() => {
        clearAuthTokens();
        onUnauthorizedCallback?.();
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorPayload>) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;
    const url = originalRequest?.url ?? '';

    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/refresh');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthAttempt) {
      originalRequest._retry = true;
      const newToken = await attemptTokenRefresh();
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      }
      clearAuthTokens();
      onUnauthorizedCallback?.();
    }

    return Promise.reject(extractApiError(error));
  }
);

export function unwrapData<T>(payload: ApiResponse<T>): T {
  if (!payload || typeof payload.success !== 'boolean' || payload.data === undefined) {
    throw new ApiClientError('Unexpected API response structure', 500, 'INVALID_RESPONSE');
  }
  return payload.data;
}
