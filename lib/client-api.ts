import { requestOfflineJson } from "@/lib/offline-api";

let offlineFallbackActive = false;

export function enableOfflineFallback() {
  offlineFallbackActive = true;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("placeprep:offline"));
  }
}

export async function requestJson<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  if (offlineFallbackActive) {
    return requestOfflineJson<T>(path, init);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        "content-type": "application/json",
        ...init?.headers,
      },
      cache: "no-store",
    });
  } catch (error) {
    throw new Error(
      error instanceof Error ? error.message : "Could not reach the application server.",
    );
  }

  let result: { error?: string } & T;
  try {
    result = (await response.json()) as { error?: string } & T;
  } catch {
    throw new Error(`The application returned an invalid response (${response.status}).`);
  }

  if (!response.ok) {
    const message = result.error || `Request failed with status ${response.status}.`;
    if (/Missing (?:DATABASE_URL|GEMINI_API_KEY)/i.test(message)) {
      enableOfflineFallback();
      return requestOfflineJson<T>(path, init);
    }
    throw new Error(message);
  }

  return result;
}

export function queryString(values: Record<string, string | number>) {
  return new URLSearchParams(
    Object.entries(values).map(([key, value]) => [key, String(value)]),
  ).toString();
}
