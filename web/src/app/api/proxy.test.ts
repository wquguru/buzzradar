import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { GET, POST } = await import("./[...path]/route");

afterEach(() => vi.unstubAllGlobals());

describe("api proxy", () => {
  it("forwards path, query, auth and body to the server", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"ok":true}', { status: 201, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const req = new Request("http://web/api/radars?x=1", { method: "POST", body: '{"a":1}', headers: { authorization: "Bearer t", cookie: "secret" } });
    const res = await POST(req, { params: Promise.resolve({ path: ["radars"] }) });
    expect(res.status).toBe(201);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://127.0.0.1:8080/api/radars?x=1");
    expect(init.body).toBe('{"a":1}');
    expect(init.headers.get("authorization")).toBe("Bearer t");
    expect(init.headers.get("cookie")).toBeNull();
  });

  it("answers 502 when the server is down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    const res = await GET(new Request("http://web/api/board"), { params: Promise.resolve({ path: ["board"] }) });
    expect(res.status).toBe(502);
  });

  it("passes 204 through without a body", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    const res = await GET(new Request("http://web/api/auth"), { params: Promise.resolve({ path: ["auth"] }) });
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
  });
});
