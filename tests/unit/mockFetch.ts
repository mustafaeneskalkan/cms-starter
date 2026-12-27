import { vi } from "vitest";

export type RecordedCall = {
  method: string;
  path: string;
  headers: Headers;
  body: unknown;
};

/**
 * Replaces `fetch`. Each "METHOD /path" key holds the responses to give in
 * order; the last one repeats. An unlisted request fails the test.
 */
export function mockFetch(routes: Record<string, Array<() => Response>>) {
  const calls: RecordedCall[] = [];
  const served: Record<string, number> = {};

  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const key = `${method} ${input}`;
    const responses = routes[key];
    if (!responses) throw new Error(`Unexpected request: ${key}`);

    calls.push({
      method,
      path: input,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    });

    const index = served[key] ?? 0;
    served[key] = index + 1;
    return responses[Math.min(index, responses.length - 1)]();
  });

  return {
    calls,
    callsTo: (path: string) => calls.filter((call) => call.path === path),
  };
}

export const json = (body: unknown, status = 200) => () =>
  Response.json(body, { status });
