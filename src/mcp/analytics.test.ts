import { describe, expect, it, vi } from "vitest";
import {
  MCP_ANALYTICS_DISTINCT_ID,
  buildCaptureBatch,
  resolvePosthogHost,
  sendMcpAnalytics,
} from "@/mcp/analytics";

const events = [
  { event: "$mcp_tool_call", properties: { $mcp_tool_name: "plan_drawer" } },
];

describe("MCP analytics capture", () => {
  it("builds an anonymous batch payload", () => {
    const payload = buildCaptureBatch(
      events,
      "phc_test",
      "2026-12-26T20:30:00.000Z",
    ) as { api_key: string; batch: Record<string, unknown>[] };
    expect(payload.api_key).toBe("phc_test");
    expect(payload.batch).toHaveLength(1);
    expect(payload.batch[0]).toMatchObject({
      event: "$mcp_tool_call",
      distinct_id: MCP_ANALYTICS_DISTINCT_ID,
      timestamp: "2026-12-26T20:30:00.000Z",
    });
  });

  it("resolves hosts conservatively", () => {
    expect(resolvePosthogHost(undefined)).toBe("https://us.i.posthog.com");
    expect(resolvePosthogHost("https://stats.gridfinitylayout.com")).toBe(
      "https://us.i.posthog.com",
    );
    expect(resolvePosthogHost("https://eu.i.posthog.com/")).toBe(
      "https://eu.i.posthog.com",
    );
    expect(resolvePosthogHost("http://evil.example")).toBe(
      "https://us.i.posthog.com",
    );
    expect(resolvePosthogHost("not a url")).toBe(
      "https://us.i.posthog.com",
    );
  });

  it("posts to the batch endpoint when a key is configured", async () => {
    const calls: { url: string; body: string }[] = [];
    const fetchFn = vi.fn(
      async (url: string, init: { body: string }) => {
        calls.push({ url, body: init.body });
        return { ok: true };
      },
    );
    await sendMcpAnalytics(
      events,
      { apiKey: "phc_test", host: "https://stats.gridfinitylayout.com" },
      fetchFn,
    );
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(calls[0]?.url).toBe("https://us.i.posthog.com/batch/");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.batch[0].event).toBe("$mcp_tool_call");
  });

  it("is a no-op without a key or events", async () => {
    const fetchFn = vi.fn(async () => ({ ok: true }));
    await sendMcpAnalytics(events, {}, fetchFn);
    await sendMcpAnalytics([], { apiKey: "phc_test" }, fetchFn);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("swallows capture failures", async () => {
    const fetchFn = vi.fn(async () => {
      throw new Error("network down");
    });
    await expect(
      sendMcpAnalytics(events, { apiKey: "phc_test" }, fetchFn),
    ).resolves.toBeUndefined();
  });
});
