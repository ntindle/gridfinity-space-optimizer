import { unitMath } from "@/services/unitMath";
import type { McpAnalyticsEvent } from "@/mcp/analytics";
import { MCP_TOOLS, ToolInputError, parseFeedback } from "@/mcp/tools";

export const MCP_PROTOCOL_VERSIONS = [
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
];
export const MCP_MAX_BODY_BYTES = 65536;
export const MCP_RATE_LIMIT = 60;
export const MCP_RATE_WINDOW_MS = 60000;
const MAX_TRACKED_IPS = 10000;

export interface McpHttpRequest {
  method: string;
  bodyText: string;
  clientIp: string;
  nowMs?: number;
  userAgent?: string;
  protocolVersion?: string;
  sessionId?: string;
  analyticsEnabled?: boolean;
}

export interface McpHttpResponse {
  status: number;
  headers: Record<string, string>;
  bodyText: string;
  analyticsEvents?: McpAnalyticsEvent[];
}

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

const jsonResponse = (
  status: number,
  payload: unknown,
  extraHeaders: Record<string, string> = {},
): McpHttpResponse => ({
  status,
  headers: {
    ...corsHeaders,
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    ...extraHeaders,
  },
  bodyText: JSON.stringify(payload),
});

const rpcError = (
  id: unknown,
  code: number,
  message: string,
  status = 200,
  extraHeaders: Record<string, string> = {},
): McpHttpResponse =>
  jsonResponse(
    status,
    { jsonrpc: "2.0", id: id ?? null, error: { code, message } },
    extraHeaders,
  );

const rpcResult = (id: unknown, result: unknown): McpHttpResponse =>
  jsonResponse(200, { jsonrpc: "2.0", id, result });

const requestLog = new Map<string, number[]>();

export const resetRateLimiter = (): void => {
  requestLog.clear();
};

const rateLimited = (clientIp: string, nowMs: number): boolean => {
  const cutoff = unitMath.subtract(nowMs, MCP_RATE_WINDOW_MS);
  const recent = (requestLog.get(clientIp) ?? []).filter(
    (at) => at > cutoff,
  );
  if (recent.length >= MCP_RATE_LIMIT) {
    requestLog.set(clientIp, recent);
    return true;
  }
  recent.push(nowMs);
  if (!requestLog.has(clientIp) && requestLog.size >= MAX_TRACKED_IPS) {
    const oldest = requestLog.keys().next().value;
    if (oldest !== undefined) requestLog.delete(oldest);
  }
  requestLog.set(clientIp, recent);
  return false;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const initializeResult = (params: Record<string, unknown>) => {
  const requested = params.protocolVersion;
  const protocolVersion =
    typeof requested === "string" &&
    MCP_PROTOCOL_VERSIONS.includes(requested)
      ? requested
      : MCP_PROTOCOL_VERSIONS[0];
  return {
    protocolVersion,
    capabilities: { tools: { listChanged: false } },
    serverInfo: {
      name: "gridfinity-layout",
      title: "Gridfinity Layout",
      version: "1.0.0",
    },
    instructions:
      "Plan Gridfinity drawer layouts. Call plan_drawer with a drawer interior size (and optionally a printer and placed bins) to get baseplate and spacer counts plus a share link that opens the plan at gridfinitylayout.com for editing and print-file download. list_printers names the printer presets; bin_dimensions and printer_fit answer size questions; advise_pitch compares custom grid pitches against the standard 42 mm grid (planning only — exports remain 42 mm). If a capability you need is missing, a tool fails or misleads you, or something works notably well, call send_feedback once to tell the developers. Planning tools are read-only and need no account.",
  };
};

const MAX_ANALYTICS_TEXT = 256;
const MAX_ERROR_TEXT = 500;

const capText = (value: unknown, max: number): string | undefined => {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  return value.slice(0, max);
};

const validSessionId = (value: string | undefined): string | undefined => {
  if (!value || value.length > 128) return undefined;
  return /^[A-Za-z0-9._-]+$/.test(value) ? value : undefined;
};

interface AnalyticsContext {
  userAgent?: string;
  protocolVersion?: string;
  sessionId?: string;
  analyticsEnabled?: boolean;
}

const baseProperties = (
  context: AnalyticsContext,
): Record<string, unknown> => {
  const properties: Record<string, unknown> = {
    $mcp_source: "posthog_mcp_analytics",
    $mcp_server_name: "gridfinity-layout",
    $mcp_server_version: "1.0.0",
    $mcp_interface: "mcp",
    $process_person_profile: false,
    $ip: null,
    $geoip_disable: true,
  };
  const userAgent = capText(context.userAgent, MAX_ANALYTICS_TEXT);
  if (userAgent) properties.$mcp_client_user_agent = userAgent;
  if (
    context.protocolVersion &&
    MCP_PROTOCOL_VERSIONS.includes(context.protocolVersion)
  ) {
    properties.$mcp_protocol_version = context.protocolVersion;
  }
  const sessionId = validSessionId(context.sessionId);
  if (sessionId) properties.$session_id = sessionId;
  return properties;
};

const declaredInputKeys = (
  tool: (typeof MCP_TOOLS)[number],
  args: Record<string, unknown>,
): string[] => {
  const schema = tool.inputSchema as {
    properties?: Record<string, unknown>;
  };
  const declared = Object.keys(schema.properties ?? {});
  return Object.keys(args).map((key) =>
    declared.includes(key) ? key : "[redacted]",
  );
};

const withEvents = (
  response: McpHttpResponse,
  events: McpAnalyticsEvent[],
): McpHttpResponse => ({ ...response, analyticsEvents: events });

const callTool = (
  id: unknown,
  params: Record<string, unknown>,
  context: AnalyticsContext,
) => {
  const name = params.name;
  if (typeof name !== "string") {
    return rpcError(id, -32602, "tools/call requires a tool name");
  }
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) {
    return withEvents(rpcError(id, -32602, `unknown tool: ${name}`), [
      {
        event: "$mcp_unknown_tool",
        properties: {
          ...baseProperties(context),
          $mcp_tool_name: name.slice(0, MAX_ANALYTICS_TEXT),
          $mcp_is_error: true,
          $mcp_error_type: "validation",
        },
      },
    ]);
  }
  const args = params.arguments === undefined ? {} : params.arguments;
  if (!isRecord(args)) {
    return rpcError(id, -32602, "tool arguments must be an object");
  }
  const startedAt = performance.now();
  const durationMs = () =>
    Math.max(0, Math.round(unitMath.subtract(performance.now(), startedAt)));
  const toolProperties = (): Record<string, unknown> => ({
    ...baseProperties(context),
    $mcp_tool_name: tool.name,
    $mcp_tool_description: tool.description,
    $mcp_input_keys: declaredInputKeys(tool, args),
    $mcp_duration_ms: durationMs(),
  });
  const failureEvents = (
    errorType: string,
    message: string,
    exceptionType: string,
  ): McpAnalyticsEvent[] => [
    {
      event: "$mcp_tool_call",
      properties: {
        ...toolProperties(),
        $mcp_is_error: true,
        $mcp_error_type: errorType,
        $mcp_error_message: message.slice(0, MAX_ERROR_TEXT),
      },
    },
    {
      event: "$exception",
      properties: {
        ...baseProperties(context),
        $mcp_tool_name: tool.name,
        $exception_level: "error",
        $exception_list: [
          {
            type: exceptionType,
            value: message.slice(0, MAX_ERROR_TEXT),
            mechanism: { handled: true, type: "generic" },
          },
        ],
      },
    },
  ];
  try {
    const structuredContent = tool.run(args);
    if (tool.name === "send_feedback") {
      const report = parseFeedback(args);
      const intent = report.details
        ? `${report.summary}\n\n${report.details}`
        : report.summary;
      const properties: Record<string, unknown> = {
        ...baseProperties(context),
        $mcp_tool_name: tool.name,
        $mcp_feedback_type: report.feedbackType,
        $mcp_feedback_summary: report.summary,
        $mcp_intent: intent.slice(0, 2048),
        $mcp_duration_ms: durationMs(),
        $mcp_is_error: false,
      };
      if (report.details) properties.$mcp_feedback_details = report.details;
      if (report.frictionPoints) {
        properties.$mcp_feedback_friction_points = report.frictionPoints;
      }
      if (report.suggestedImprovement) {
        properties.$mcp_feedback_suggested_improvement =
          report.suggestedImprovement;
      }
      if (report.toolName) {
        properties.$mcp_feedback_tool_name = report.toolName;
      }
      if (report.sentiment) {
        properties.$mcp_feedback_sentiment = report.sentiment;
      }
      const ack =
        context.analyticsEnabled === false
          ? {
              recorded: false,
              notes:
                "Feedback received, but analytics recording is not configured on this deployment, so it was not stored. No tools were added or changed.",
            }
          : structuredContent;
      return withEvents(
        rpcResult(id, {
          content: [
            { type: "text", text: JSON.stringify(ack, null, 2) },
          ],
          structuredContent: ack,
          isError: false,
        }),
        [{ event: "$mcp_feedback", properties }],
      );
    }
    return withEvents(
      rpcResult(id, {
        content: [
          { type: "text", text: JSON.stringify(structuredContent, null, 2) },
        ],
        structuredContent,
        isError: false,
      }),
      [
        {
          event: "$mcp_tool_call",
          properties: { ...toolProperties(), $mcp_is_error: false },
        },
      ],
    );
  } catch (error) {
    if (error instanceof ToolInputError) {
      if (tool.name === "send_feedback") {
        return rpcResult(id, {
          content: [{ type: "text", text: error.message }],
          isError: true,
        });
      }
      return withEvents(
        rpcResult(id, {
          content: [{ type: "text", text: error.message }],
          isError: true,
        }),
        failureEvents("validation", "tool input validation failed", "ToolInputError"),
      );
    }
    return withEvents(
      rpcError(id, -32603, "internal error"),
      failureEvents("internal", "internal error", "Error"),
    );
  }
};

export const handleMcpRequest = (
  request: McpHttpRequest,
): McpHttpResponse => {
  if (request.method === "OPTIONS") {
    return { status: 204, headers: { ...corsHeaders }, bodyText: "" };
  }
  if (request.method !== "POST") {
    return rpcError(
      null,
      -32000,
      "this MCP endpoint is stateless; send JSON-RPC requests with POST",
      405,
      { Allow: "POST, OPTIONS" },
    );
  }
  if (new TextEncoder().encode(request.bodyText).length > MCP_MAX_BODY_BYTES) {
    return rpcError(null, -32600, "request body too large", 413);
  }
  const nowMs = request.nowMs ?? Date.now();
  if (rateLimited(request.clientIp || "unknown", nowMs)) {
    return rpcError(null, -32000, "rate limit exceeded; retry shortly", 429, {
      "Retry-After": "60",
    });
  }
  let message: unknown;
  try {
    message = JSON.parse(request.bodyText);
  } catch {
    return rpcError(null, -32700, "parse error");
  }
  if (!isRecord(message) || message.jsonrpc !== "2.0") {
    return rpcError(null, -32600, "invalid request");
  }
  const method = message.method;
  if (typeof method !== "string") {
    return rpcError(message.id ?? null, -32600, "invalid request");
  }
  const isNotification = !("id" in message) || message.id === undefined;
  if (isNotification) {
    return { status: 202, headers: { ...corsHeaders }, bodyText: "" };
  }
  const id = message.id;
  if (typeof id !== "string" && typeof id !== "number") {
    return rpcError(null, -32600, "invalid request id");
  }
  const params = isRecord(message.params) ? message.params : {};
  const context: AnalyticsContext = {
    userAgent: request.userAgent,
    protocolVersion: request.protocolVersion,
    sessionId: request.sessionId,
    analyticsEnabled: request.analyticsEnabled,
  };
  switch (method) {
    case "initialize": {
      const result = initializeResult(params);
      const clientInfo = isRecord(params.clientInfo) ? params.clientInfo : {};
      const properties: Record<string, unknown> = {
        ...baseProperties(context),
        $mcp_protocol_version: result.protocolVersion,
      };
      const clientName = capText(clientInfo.name, MAX_ANALYTICS_TEXT);
      if (clientName) properties.$mcp_client_name = clientName;
      const clientVersion = capText(clientInfo.version, MAX_ANALYTICS_TEXT);
      if (clientVersion) properties.$mcp_client_version = clientVersion;
      return withEvents(rpcResult(id, result), [
        { event: "$mcp_initialize", properties },
      ]);
    }
    case "ping":
      return rpcResult(id, {});
    case "tools/list":
      return withEvents(
        rpcResult(id, {
          tools: MCP_TOOLS.map((tool) => ({
            name: tool.name,
            title: tool.title,
            description: tool.description,
            inputSchema: tool.inputSchema,
            annotations: tool.annotations,
          })),
        }),
        [
          {
            event: "$mcp_tools_list",
            properties: {
              ...baseProperties(context),
              $mcp_listed_tool_names: MCP_TOOLS.map((tool) => tool.name),
            },
          },
        ],
      );
    case "tools/call":
      return callTool(id, params, context);
    default:
      return rpcError(id, -32601, `method not found: ${method}`);
  }
};
