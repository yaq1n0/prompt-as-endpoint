/**
 * Shared HTTP client for calling prompt-as-endpoint demo routes.
 */

export function createClient(baseUrl: string) {
  return {
    async post<T>(path: string, body: unknown): Promise<T> {
      const res = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok)
        throw new Error(`HTTP ${res.status}: ${JSON.stringify(data)}`);

      return data as T;
    },
  };
}
