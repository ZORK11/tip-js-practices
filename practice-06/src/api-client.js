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

const ALLOWED_METHODS = new Set(["GET", "POST", "PATCH", "DELETE"]);

// Соединяет абсолютный baseUrl, путь и непустые query-параметры.
export function buildUrl(baseUrl, path, query = {}) {
  const base = String(baseUrl);
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const relativePath = String(path).replace(/^\/+/, "");
  const url = new URL(relativePath, normalizedBase);

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.append(key, String(value));
  }

  return url.href;
}

// requestJson(path, { method, query, body, signal, timeoutMs } = {})
// поддерживает GET, POST, PATCH и DELETE; ответ 204 преобразуется в null.
export function createApiClient({
  baseUrl,
  fetchFn = globalThis.fetch,
  timeoutMs = 3000,
} = {}) {
  if (typeof baseUrl !== "string") {
    throw new TypeError("baseUrl должен быть строкой.");
  }

  let parsedBaseUrl;
  try {
    parsedBaseUrl = new URL(baseUrl);
  } catch {
    throw new TypeError("baseUrl должен быть абсолютным URL.");
  }

  if (!["http:", "https:"].includes(parsedBaseUrl.protocol)) {
    throw new TypeError("baseUrl должен использовать http или https.");
  }

  if (parsedBaseUrl.search || parsedBaseUrl.hash) {
    throw new TypeError("baseUrl не должен содержать query или hash.");
  }

  if (typeof fetchFn !== "function") {
    throw new TypeError("fetchFn должен быть функцией.");
  }

  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new TypeError("timeoutMs должен быть положительным числом.");
  }

  const normalizedBaseUrl = parsedBaseUrl.href.replace(/\/$/, "");

  async function requestJson(path, {
    method = "GET",
    query = {},
    body,
    signal,
    timeoutMs: requestTimeoutMs,
  } = {}) {
    const upperMethod = String(method).toUpperCase();

    if (!ALLOWED_METHODS.has(upperMethod)) {
      throw new TypeError(`Метод ${method} не поддерживается.`);
    }

    if (upperMethod === "GET" && body !== undefined) {
      throw new TypeError("GET-запрос не должен содержать тело.");
    }

    const currentTimeoutMs = requestTimeoutMs === undefined ? timeoutMs : requestTimeoutMs;

    if (!Number.isFinite(currentTimeoutMs) || currentTimeoutMs <= 0) {
      throw new TypeError("timeoutMs должен быть положительным числом.");
    }

    if (signal !== undefined && signal !== null && !(signal instanceof AbortSignal)) {
      throw new TypeError("signal должен быть AbortSignal.");
    }

    const url = buildUrl(normalizedBaseUrl, path, query);

    if (signal?.aborted) {
      throw new ApiError("Запрос отменён.", {
        kind: "aborted",
        url,
        cause: signal.reason,
      });
    }

    const headers = { Accept: "application/json" };
    let serializedBody;

    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      serializedBody = JSON.stringify(body);
    }

    const controller = new AbortController();
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort(new DOMException("Timeout", "TimeoutError"));
    }, currentTimeoutMs);

    const onAbort = () => {
      controller.abort(signal.reason ?? new DOMException("Aborted", "AbortError"));
    };

    if (signal) {
      signal.addEventListener("abort", onAbort, { once: true });
    }

    try {
      let response;

      try {
        response = await fetchFn(url, {
          method: upperMethod,
          headers,
          body: serializedBody,
          signal: controller.signal,
        });
      } catch (error) {
        if (timedOut) {
          throw new ApiError("Сервер не ответил вовремя.", {
            kind: "timeout",
            url,
            cause: error,
          });
        }

        if (signal?.aborted) {
          throw new ApiError("Запрос отменён.", {
            kind: "aborted",
            url,
            cause: error,
          });
        }

        throw new ApiError("Нет соединения с сервером.", {
          kind: "network",
          url,
          cause: error,
        });
      }

      if (response.status === 204) {
        return null;
      }

      if (!response.ok) {
        let payload = null;

        try {
          const text = await response.text();
          if (text) payload = JSON.parse(text);
        } catch {
          // Тело ошибки может быть не-JSON. Статус важнее.
        }

        const info = payload && typeof payload === "object" ? payload.error : null;

        throw new ApiError(
          info?.message || `Сервер вернул ошибку ${response.status}.`,
          {
            kind: "http",
            status: response.status,
            code: info?.code ?? null,
            details: info?.details ?? null,
            url,
          },
        );
      }

      const contentType = response.headers.get("content-type") ?? "";

      if (!/^application\/json\b/i.test(contentType)) {
        throw new ApiError("Сервер вернул не JSON.", {
          kind: "invalid-response",
          status: response.status,
          url,
        });
      }

      try {
        return await response.json();
      } catch (error) {
        throw new ApiError("Сервер вернул некорректный JSON.", {
          kind: "invalid-response",
          status: response.status,
          url,
          cause: error,
        });
      }
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onAbort);
    }
  }

  return { requestJson };
}