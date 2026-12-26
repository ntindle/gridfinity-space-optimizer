export interface McpAnalyticsEvent {
  event: string;
  properties: Record<string, unknown>;
}

export interface McpAnalyticsConfig {
  apiKey?: string;
  host?: string;
}

export type McpAnalyticsFetch = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: string;
    signal?: AbortSignal;
  },
) => Promise<unknown>;

export const MCP_ANALYTICS_DISTINCT_ID = "gridfinity-mcp-server";
export const MCP_ANALYTICS_TIMEOUT_MS = 2000;
const DEFAULT_POSTHOG_HOST = "https://us.i.posthog.com";

export const resolvePosthogHost = (host: string | undefined): string => {
  if (!host) return DEFAULT_POSTHOG_HOST;
  let parsed: URL;
  try {
    parsed = new URL(host);
  } catch {
    return DEFAULT_POSTHOG_HOST;
  }
  if (parsed.protocol !== "https:") return DEFAULT_POSTHOG_HOST;
  if (parsed.hostname === "eu.i.posthog.com") return parsed.origin;
  return DEFAULT_POSTHOG_HOST;
};

export const buildCaptureBatch = (
  events: McpAnalyticsEvent[],
  apiKey: string,
  timestamp: string,
): Record<string, unknown> => ({
  api_key: apiKey,
  batch: events.map((entry) => ({
    event: entry.event,
    distinct_id: MCP_ANALYTICS_DISTINCT_ID,
    properties: entry.properties,
    timestamp,
  })),
});

export const sendMcpAnalytics = async (
  events: McpAnalyticsEvent[],
  config: McpAnalyticsConfig,
  fetchFn: McpAnalyticsFetch = fetch as McpAnalyticsFetch,
): Promise<void> => {
  if (events.length === 0 || !config.apiKey) return;
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    MCP_ANALYTICS_TIMEOUT_MS,
  );
  try {
    await fetchFn(`${resolvePosthogHost(config.host)}/batch/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        buildCaptureBatch(events, config.apiKey, new Date().toISOString()),
      ),
      signal: controller.signal,
    });
  } catch {
    return;
  } finally {
    clearTimeout(timer);
  }
};
