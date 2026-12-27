import { describe, expect, it, vi } from "vitest";
import { apiFetch, BACKEND_UNAVAILABLE_MESSAGE } from "@/lib/backend/api";
import { json, mockFetch } from "./mockFetch";

describe("apiFetch", () => {
  it("returns the parsed body on success", async () => {
    mockFetch({ "GET /api/thing": [json({ id: 1 })] });

    expect(await apiFetch("/api/thing")).toEqual({ ok: true, data: { id: 1 } });
  });

  it("returns the backend's error message and status", async () => {
    mockFetch({ "GET /api/thing": [json({ error: "Nope" }, 422)] });

    expect(await apiFetch("/api/thing")).toMatchObject({
      ok: false,
      status: 422,
      message: "Nope",
    });
  });

  it("reports a network failure as status 0", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));

    expect(await apiFetch("/api/thing")).toEqual({
      ok: false,
      status: 0,
      message: expect.stringMatching(/\S/),
    });
  });

  it("sends the CSRF cookie as a header on writes but not on reads", async () => {
    document.cookie = "XSRF-TOKEN=from-cookie";
    const backend = mockFetch({
      "GET /api/thing": [json({})],
      "POST /api/thing": [json({})],
    });

    await apiFetch("/api/thing");
    await apiFetch("/api/thing", { method: "POST" });

    const [read, write] = backend.calls;
    expect(read.headers.has("x-xsrf-token")).toBe(false);
    expect(write.headers.get("x-xsrf-token")).toBe("from-cookie");
  });

  it("retries a write once with a new token when the CSRF token is invalid", async () => {
    const backend = mockFetch({
      "POST /api/thing": [json({ code: "CSRF_INVALID" }, 403), json({ id: 1 })],
      "GET /csrf-token": [json({ csrfToken: "fresh" })],
    });

    const result = await apiFetch("/api/thing", {
      method: "POST",
      headers: { "x-xsrf-token": "stale" },
    });

    expect(result).toEqual({ ok: true, data: { id: 1 } });
    expect(
      backend.callsTo("/api/thing").map((c) => c.headers.get("x-xsrf-token")),
    ).toEqual(["stale", "fresh"]);
  });

  it("does not retry other 403 responses", async () => {
    const backend = mockFetch({
      "POST /api/thing": [json({ error: "Forbidden" }, 403)],
    });

    expect(await apiFetch("/api/thing", { method: "POST" })).toMatchObject({
      status: 403,
    });
    expect(backend.calls).toHaveLength(1);
  });

  it("refreshes the access token on 401 and repeats the request", async () => {
    document.cookie = "XSRF-TOKEN=csrf";
    const backend = mockFetch({
      "GET /api/thing": [json({}, 401), json({ id: 1 })],
      "POST /api/users/refresh-token": [json({})],
    });

    expect(await apiFetch("/api/thing")).toEqual({ ok: true, data: { id: 1 } });
    expect(backend.callsTo("/api/users/refresh-token")).toHaveLength(1);
  });

  it("gives up after one refresh when the request is still unauthorized", async () => {
    document.cookie = "XSRF-TOKEN=csrf";
    const backend = mockFetch({
      "GET /api/thing": [json({}, 401)],
      "POST /api/users/refresh-token": [json({})],
    });

    expect(await apiFetch("/api/thing")).toMatchObject({ status: 401 });
    expect(backend.callsTo("/api/thing")).toHaveLength(2);
    expect(backend.callsTo("/api/users/refresh-token")).toHaveLength(1);
  });

  it("adds the backend's details to the error message", async () => {
    mockFetch({
      "GET /api/text": [json({ error: "Invalid password", details: "Too short" }, 400)],
      "GET /api/list": [json({ error: "Validation failed", details: ["A", "B"] }, 400)],
    });

    expect(await apiFetch("/api/text")).toMatchObject({
      message: "Invalid password: Too short",
    });
    expect(await apiFetch("/api/list")).toMatchObject({
      message: "Validation failed: A; B",
    });
  });

  it("does not show the text of a 5xx response", async () => {
    mockFetch({
      "GET /api/thing": [json({ error: "connect ECONNREFUSED" }, 500)],
    });

    expect(await apiFetch("/api/thing")).toMatchObject({
      status: 500,
      message: BACKEND_UNAVAILABLE_MESSAGE,
    });
  });
});
