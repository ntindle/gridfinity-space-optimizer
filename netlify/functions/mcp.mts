import { sendMcpAnalytics } from "../../src/mcp/analytics";
import { handleMcpRequest } from "../../src/mcp/handler";

interface FunctionContext {
  ip?: string;
  waitUntil?: (promise: Promise<unknown>) => void;
}

export default async (
  request: Request,
  context: FunctionContext,
): Promise<Response> => {
  const forwardedFor = request.headers.get("x-forwarded-for") ?? "";
  const clientIp =
    context.ip || forwardedFor.split(",")[0].trim() || "unknown";
  const bodyText = request.method === "POST" ? await request.text() : "";
  const response = handleMcpRequest({
    method: request.method,
    bodyText,
    clientIp,
    userAgent: request.headers.get("user-agent") ?? undefined,
    protocolVersion:
      request.headers.get("mcp-protocol-version") ?? undefined,
    sessionId: request.headers.get("mcp-session-id") ?? undefined,
    analyticsEnabled: Boolean(process.env.POSTHOG_KEY),
  });
  const events = response.analyticsEvents ?? [];
  if (events.length > 0) {
    const sending = sendMcpAnalytics(events, {
      apiKey: process.env.POSTHOG_KEY,
      host: process.env.POSTHOG_HOST,
    });
    if (context.waitUntil) {
      try {
        context.waitUntil(sending);
      } catch {
        await sending;
      }
    } else {
      await sending;
    }
  }
  return new Response(response.bodyText === "" ? null : response.bodyText, {
    status: response.status,
    headers: response.headers,
  });
};

export const config = { path: "/mcp" };
