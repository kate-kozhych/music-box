export type RecordedCall = {
  url: string;
  query: URLSearchParams;
  method: string;
  authorization: string | null;
  csrf: string | null;
  body: string | null;
  contentType: string | null;
};

export type Handler = (call: RecordedCall) => Response | Promise<Response>;

export const calls: RecordedCall[] = [];

export function json(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function jwt(subject: string): string {
  const payload = btoa(JSON.stringify({ sub: subject })).replace(/=+$/, "");
  return `header.${payload}.signature`;
}

export function serve(handler: Handler): void {
  calls.length = 0;
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : null;
    const location = new URL(request?.url ?? String(input), "http://localhost");
    const headers = new Headers(request?.headers ?? init?.headers);
    const body = request === null ? (init?.body ?? null) : await request.clone().text();
    const contentType = headers.get("Content-Type");
    const call: RecordedCall = {
      url: location.pathname,
      query: location.searchParams,
      method: request?.method ?? init?.method ?? "GET",
      authorization: headers.get("Authorization"),
      csrf: headers.get("X-CSRF"),
      body: typeof body === "string" && body !== "" ? body : null,
      contentType,
    };
    calls.push(call);
    return handler(call);
  });
}

export function callsTo(url: string): RecordedCall[] {
  return calls.filter((call) => call.url === url);
}
