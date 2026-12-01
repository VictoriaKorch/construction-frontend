import {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { Api } from './Api';
import { API_ORIGIN, IS_TAURI } from '../native/config';

async function tauriAxiosAdapter(
  config: InternalAxiosRequestConfig
): Promise<AxiosResponse> {
  const base = (config.baseURL || API_ORIGIN).replace(/\/$/, '');
  const rawUrl = config.url || '';
  const fullPath = rawUrl.startsWith('http')
    ? rawUrl
    : `${base}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;

  const urlObj = new URL(fullPath);

  if (config.params && typeof config.params === 'object') {
    Object.entries(config.params as Record<string, unknown>).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        urlObj.searchParams.append(key, String(value));
      }
    });
  }

  const headers: Record<string, string> = {};
  if (config.headers) {
    Object.entries(config.headers).forEach(([key, value]) => {
      if (typeof value === 'string' && key.toLowerCase() !== 'content-length') {
        headers[key] = value;
      }
    });
  }

  const response = await tauriFetch(urlObj.toString(), {
    method: (config.method || 'GET').toUpperCase(),
    headers,
    body:
      config.data !== undefined && config.data !== null
        ? typeof config.data === 'string'
          ? config.data
          : JSON.stringify(config.data)
        : undefined,
  });

  const text = await response.text();
  let parsedData: unknown = null;
  if (text) {
    try {
      parsedData = JSON.parse(text);
    } catch {
      parsedData = text;
    }
  }

  const responseHeaders = new AxiosHeaders();
  response.headers.forEach((value, key) => {
    responseHeaders.set(key, value);
  });

  const axiosResponse: AxiosResponse = {
    data: parsedData,
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
    config,
  };

  if (!response.ok) {
    throw new AxiosError(
      response.statusText || `Request failed with status code ${response.status}`,
      String(response.status),
      config,
      undefined,
      axiosResponse
    );
  }

  return axiosResponse;
}

export const api = new Api({
  baseURL: IS_TAURI ? API_ORIGIN : '',
  withCredentials: !IS_TAURI,
  ...(IS_TAURI ? { adapter: tauriAxiosAdapter } : {}),
});