export interface ValidationErrorDetails {
  formErrors: string[];
  fieldErrors: Record<string, string[]>;
}

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isValidationError(): boolean {
    return this.statusCode === 422 || this.code === "VALIDATION_ERROR";
  }

  get fieldErrors(): Record<string, string[]> | undefined {
    if (
      this.details &&
      typeof this.details === "object" &&
      "fieldErrors" in this.details
    ) {
      return (this.details as ValidationErrorDetails).fieldErrors;
    }
    return undefined;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  params?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
}

/**
 * Base HTTP API client for HTech PMS.
 * Calls through the secure Next.js proxy route /api/proxy/* which automatically
 * attaches the httpOnly JWT session cookie, protecting the app against XSS.
 */
export async function apiClient<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { params, method = "GET", body, headers: customHeaders, ...rest } = options;

  // build query string if params are present
  const queryParams = new URLSearchParams();
  if (params) {
    for (const [key, val] of Object.entries(params)) {
      if (val !== undefined && val !== null && val !== "") {
        queryParams.set(key, String(val));
      }
    }
  }

  const queryString = queryParams.toString() ? `?${queryParams.toString()}` : "";
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint.slice(1) : endpoint;

  // route through proxy so cookie is securely forwarded
  const targetUrl = `/api/proxy/${cleanEndpoint}${queryString}`;

  const headers = new Headers(customHeaders);
  if (!headers.has("Content-Type") && body !== undefined && !(body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const fetchOptions: RequestInit = {
    ...rest,
    method,
    headers,
    body: body !== undefined
      ? (body instanceof FormData ? body : JSON.stringify(body))
      : undefined,
  };

  let res: Response;
  try {
    res = await fetch(targetUrl, fetchOptions);
  } catch (netErr: unknown) {
    const msg =
      netErr instanceof Error ? netErr.message : "Unable to connect to PMS server";
    throw new ApiError(503, "NETWORK_ERROR", msg, netErr);
  }

  let data: Record<string, unknown> | null = null;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const errorPayload = (data?.error as Record<string, unknown> | undefined) || {};
    const errorCode =
      typeof errorPayload.code === "string" ? errorPayload.code : `HTTP_${res.status}`;
    const errorMessage =
      typeof errorPayload.message === "string"
        ? errorPayload.message
        : typeof data?.message === "string"
          ? data.message
          : `Request failed with status ${res.status}`;
    const errorDetails = errorPayload.details ?? data?.details;

    // handle session expiry on browser
    if (res.status === 401 && typeof window !== "undefined") {
      if (!window.location.pathname.startsWith("/staff/login")) {
        window.location.assign(
          `/staff/login?redirect=${encodeURIComponent(window.location.pathname)}`,
        );
      }
    }

    throw new ApiError(res.status, errorCode, errorMessage, errorDetails);
  }

  // handle standard backend envelope: { success: true, data: T }
  if (data && typeof data === "object" && "success" in data && "data" in data) {
    // if backend returned pagination alongside data, combine them
    if ("pagination" in data) {
      return {
        data: data.data,
        pagination: data.pagination,
      } as unknown as T;
    }
    return data.data as T;
  }

  return data as T;
}

export const api = {
  get: <T>(endpoint: string, options?: Omit<ApiRequestOptions, "method">) =>
    apiClient<T>(endpoint, { ...options, method: "GET" }),

  post: <T>(
    endpoint: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">
  ) => apiClient<T>(endpoint, { ...options, method: "POST", body }),

  patch: <T>(
    endpoint: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">
  ) => apiClient<T>(endpoint, { ...options, method: "PATCH", body }),

  put: <T>(
    endpoint: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">
  ) => apiClient<T>(endpoint, { ...options, method: "PUT", body }),

  delete: <T>(endpoint: string, options?: Omit<ApiRequestOptions, "method">) =>
    apiClient<T>(endpoint, { ...options, method: "DELETE" }),
};
