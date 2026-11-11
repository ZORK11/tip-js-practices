export class ApiError extends Error {
  constructor(message, {
    kind,
    status = null,
    code = null,
    details = null,
    url = null,
    cause,
  } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.details = details;
    this.url = url;
  }
}

function assertBaseUrl(baseUrl) {
  if (typeof baseUrl !== "string" || baseUrl.trim() === "") {
    throw new TypeError("baseUrl должен быть непустой строкой");
  }
  let parsed;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new TypeError("baseUrl должен быть абсолютным URL");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new TypeError("baseUrl должен использовать http или https");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new TypeError("baseUrl не должен содержать query или hash");
  }
}

// Создаёт URL относительно baseUrl и добавляет непустые параметры query.
// Значения кодируются средствами URL и URLSearchParams, а не вручную.
export function buildUrl(baseUrl, path, query = {}) {
  assertBaseUrl(baseUrl);
  if (typeof path !== "string" || path.trim() === "") {
    throw new TypeError("path должен быть непустой строкой");
  }
  if (query === null || typeof query !== "object" || Array.isArray(query)) {
    throw new TypeError("query должен быть объектом");
  }

  const url = new URL(baseUrl);
  const basePath = url.pathname.replace(/\/+$/, "");
  const cleanPath = path.replace(/^\/+/, "").replace(/\/+$/, "");
  if (cleanPath === "") {
    throw new TypeError("path не должен быть пустым");
  }
  url.pathname = `${basePath}/${cleanPath}`;

  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }

  return url.toString();
}

async function readErrorPayload(response) {
  const fallback = { message: `HTTP ${response.status}`, code: null, details: null };
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return fallback;
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    return fallback;
  }
  if (!payload || typeof payload !== "object") return fallback;
  const error = payload.error;
  if (!error || typeof error !== "object") return fallback;
  return {
    message: typeof error.message === "string" && error.message.trim() !== ""
      ? error.message
      : fallback.message,
    code: typeof error.code === "string" ? error.code : null,
    details: error.details !== undefined ? error.details : null,
  };
}

function classifyFetchError(error, { url, timeoutSignal, externalSignal }) {
  if (externalSignal && externalSignal.aborted) {
    return new ApiError("Запрос отменён", {
      kind: "aborted",
      url,
      cause: error,
    });
  }
  if (timeoutSignal && timeoutSignal.aborted) {
    return new ApiError("Время ожидания запроса истекло", {
      kind: "timeout",
      url,
      cause: error,
    });
  }
  return new ApiError(
    `Сетевая ошибка: ${error instanceof Error ? error.message : String(error)}`,
    { kind: "network", url, cause: error },
  );
}

// fetchFn передаётся явно, чтобы модуль можно было проверить без реальной сети.
export function createApiClient({
  baseUrl,
  fetchFn = globalThis.fetch,
  timeoutMs = 2000,
} = {}) {
  assertBaseUrl(baseUrl);
  if (typeof fetchFn !== "function") {
    throw new TypeError("fetchFn должен быть функцией");
  }
  if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
    throw new TypeError("timeoutMs должен быть положительным целым числом");
  }

  const normalizedBase = baseUrl.replace(/\/+$/, "");

  async function requestJson(path, { query, signal, timeoutMs: callTimeoutMs } = {}) {
    const effectiveTimeout = callTimeoutMs ?? timeoutMs;
    if (!Number.isInteger(effectiveTimeout) || effectiveTimeout <= 0) {
      throw new TypeError("timeoutMs должен быть положительным целым числом");
    }

    const url = buildUrl(normalizedBase, path, query);
    const timeoutSignal = AbortSignal.timeout(effectiveTimeout);
    const combinedSignal = signal
      ? AbortSignal.any([signal, timeoutSignal])
      : timeoutSignal;

    let response;
    try {
      response = await fetchFn(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: combinedSignal,
      });
    } catch (error) {
      throw classifyFetchError(error, { url, timeoutSignal, externalSignal: signal });
    }

    if (!(response instanceof Response)) {
      throw new ApiError("Ответ не является объектом Response", {
        kind: "invalid-response",
        url,
      });
    }

    if (!response.ok) {
      const info = await readErrorPayload(response);
      throw new ApiError(info.message, {
        kind: "http",
        status: response.status,
        code: info.code,
        details: info.details,
        url,
      });
    }

    if (response.status === 204) {
      return null;
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      throw new ApiError(
        `Ожидался JSON, получен ${contentType || "неизвестный Content-Type"}`,
        { kind: "invalid-response", url },
      );
    }

    try {
      return await response.json();
    } catch (error) {
      throw new ApiError("Не удалось разобрать JSON ответа", {
        kind: "invalid-response",
        url,
        cause: error,
      });
    }
  }

  return { requestJson };
}