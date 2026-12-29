import { afterEach, describe, expect, it, vi } from "vitest";
import { applicationId } from "@/server/db/applications";
import { clientIp, createRateLimiter } from "@/server/rate-limit";
import { searchSchools } from "@/server/schools";
import { verifyTurnstile } from "@/server/turnstile";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("gives the same ID to the same address however it is typed", () => {
  expect(applicationId(" Ada@Example.edu ")).toBe(
    applicationId("ada@example.edu"),
  );
  expect(applicationId("ada@example.edu")).toMatch(/^[0-9a-f]{64}$/);
});

it("limits each key and resets after the window", () => {
  let now = 0;
  const allow = createRateLimiter({ limit: 2, windowMs: 100, now: () => now });
  expect([allow("a"), allow("a"), allow("a"), allow("b")]).toEqual([
    true,
    true,
    false,
    true,
  ]);
  now = 100;
  expect(allow("a")).toBe(true);
});

it("suggests schools, best matches first", () => {
  expect(searchSchools("augustana")[0]).toMatch(/^Augustana/);
  expect(searchSchools("dakota SOUTH university")).toContain(
    "University of South Dakota",
  );
  expect(searchSchools("a")).toEqual([]);
  expect(searchSchools("university")).toHaveLength(10);
});

it("ignores forged X-Forwarded-For entries", () => {
  const headers = new Headers({ "x-forwarded-for": "forged, 1.1.1.1, 2.2.2.2" });
  expect(clientIp(headers, 0)).toBe("2.2.2.2");
  expect(clientIp(headers, 1)).toBe("1.1.1.1");
  expect(clientIp(new Headers(), 0)).toBe("unknown");
});

describe("Turnstile", () => {
  const respond = (body: unknown, status = 200) =>
    vi.stubGlobal("fetch", async () => Response.json(body, { status }));

  it("reports good and bad tokens", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    respond({ success: true });
    expect(await verifyTurnstile("t")).toBe(true);
    respond({ success: false, "error-codes": ["invalid-input-response"] });
    expect(await verifyTurnstile("t")).toBe(false);
  });

  it("throws when it can't check", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    await expect(verifyTurnstile("t")).rejects.toThrow("not set");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "wrong");
    respond({ success: false, "error-codes": ["invalid-input-secret"] });
    await expect(verifyTurnstile("t")).rejects.toThrow("rejected");
    respond({}, 500);
    await expect(verifyTurnstile("t")).rejects.toThrow("500");
  });
});
