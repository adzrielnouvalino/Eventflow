const rawBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:5000';

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly data: unknown;

  constructor(message: string, status: number, data: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Mengubah path aset publik backend (mis. `/uploads/banners/<uuid>.jpg`)
 * menjadi URL lengkap ke server API, sambil membiarkan URL absolut/blob/data utuh.
 */
export function resolveAssetUrl(pathOrUrl: string | null | undefined): string {
  if (!pathOrUrl) return '';
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return '';

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }

  const normalizedPath = trimmed.replace(/^\/+/, '');
  return `${API_BASE_URL}/${normalizedPath}`;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export async function apiRequestEnvelope<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<ApiEnvelope<T>> {
  const normalizedPath = path.replace(/^\/+/, '');
  const url = `${API_BASE_URL}/${normalizedPath}`;
  const isFormData = options.body instanceof FormData;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };

  let requestBody: BodyInit | undefined;
  if (options.body !== undefined) {
    if (isFormData) {
      requestBody = options.body as FormData;
    } else {
      headers['Content-Type'] = 'application/json';
      requestBody = JSON.stringify(options.body);
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers,
      body: requestBody,
      signal: options.signal,
    });
  } catch {
    throw new ApiError(
      'Tidak dapat terhubung ke server backend EventFlow. Pastikan server API sedang berjalan.',
      0,
      null
    );
  }

  let parsed: Partial<ApiEnvelope<T>> | null = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      parsed = (await response.json()) as Partial<ApiEnvelope<T>>;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok || !parsed || parsed.success === false) {
    const errorMessage =
      parsed?.message || `Permintaan gagal dengan kode status HTTP ${response.status}.`;
    throw new ApiError(errorMessage, response.status, parsed?.data ?? null);
  }

  return {
    success: true,
    message: parsed.message ?? 'OK',
    data: parsed.data as T,
  };
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const envelope = await apiRequestEnvelope<T>(path, options);
  return envelope.data;
}

function parseFilenameFromContentDisposition(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(headerValue);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = /filename="?([^";]+)"?/i.exec(headerValue);
  return plainMatch?.[1]?.trim() ?? null;
}

export async function apiFetchBlob(
  path: string,
  signal?: AbortSignal
): Promise<{ blob: Blob; contentType: string; filename: string | null }> {
  const normalizedPath = path.replace(/^\/+/, '');
  const url = `${API_BASE_URL}/${normalizedPath}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      signal,
    });
  } catch {
    throw new ApiError(
      'Tidak dapat terhubung ke server backend EventFlow.',
      0,
      null
    );
  }

  if (!response.ok) {
    let message = `Gagal mengambil file (HTTP ${response.status}).`;
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      try {
        const json = (await response.json()) as Partial<ApiEnvelope<unknown>>;
        if (json.message) message = json.message;
      } catch {
        // fallback ke pesan default
      }
    }
    throw new ApiError(message, response.status, null);
  }

  const blob = await response.blob();
  const contentType = response.headers.get('content-type') ?? blob.type ?? 'application/octet-stream';
  const filename = parseFilenameFromContentDisposition(
    response.headers.get('content-disposition')
  );

  return { blob, contentType, filename };
}
