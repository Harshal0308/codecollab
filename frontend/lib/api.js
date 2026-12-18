function resolveApiBaseUrl() {
  const configured = process.env.NEXT_PUBLIC_API_URL;
  if (configured === "same-origin" || configured === "") {
    return "";
  }

  if (typeof window !== "undefined") {
    const isLocalHost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    const isStandaloneDevPort = window.location.port === "3000";
    const pointsToLocalBackend =
      !configured ||
      configured.includes("localhost") ||
      configured.includes("127.0.0.1");

    if (pointsToLocalBackend && (!isLocalHost || !isStandaloneDevPort)) {
      return "";
    }
  }

  return (configured || "http://localhost:4000").replace(/\/+$/, "");
}

export function getApiUrl(path) {
  const baseUrl = resolveApiBaseUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${baseUrl}${normalizedPath}`;
}

export async function apiFetch(
  path,
  { method = "GET", body, token, headers = {} } = {}
) {
  const requestHeaders = { ...headers };
  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }
  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  return fetch(getApiUrl(path), {
    method,
    headers: requestHeaders,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}
