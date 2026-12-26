import { unitMath } from "@/services/unitMath";
import { MCP_TOOLS, ToolInputError } from "@/mcp/tools";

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
}

export interface McpHttpResponse {
  status: number;
  headers: Record<string, string>;
  bodyText: string;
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
      "Plan Gridfinity drawer layouts. Call plan_drawer with a drawer interior size (and optionally a printer and placed bins) to get baseplate and spacer counts plus a share link that opens the plan at gridfinitylayout.com for editing and print-file download. list_printers names the printer presets; bin_dimensions and printer_fit answer size questions. All tools are read-only and need no account.",
  };
};

const callTool = (id: unknown, params: Record<string, unknown>) => {
  const name = params.name;
  if (typeof name !== "string") {
    return rpcError(id, -32602, "tools/call requires a tool name");
  }
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) {
    return rpcError(id, -32602, `unknown tool: ${name}`);
  }
  const args = params.arguments === undefined ? {} : params.arguments;
  if (!isRecord(args)) {
    return rpcError(id, -32602, "tool arguments must be an object");
  }
  try {
    const structuredContent = tool.run(args);
    return rpcResult(id, {
      content: [
        { type: "text", text: JSON.stringify(structuredContent, null, 2) },
      ],
      structuredContent,
      isError: false,
    });
  } catch (error) {
    if (error instanceof ToolInputError) {
      return rpcResult(id, {
        content: [{ type: "text", text: error.message }],
        isError: true,
      });
    }
    return rpcError(id, -32603, "internal error");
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
  switch (method) {
    case "initialize":
      return rpcResult(id, initializeResult(params));
    case "ping":
      return rpcResult(id, {});
    case "tools/list":
      return rpcResult(id, {
        tools: MCP_TOOLS.map((tool) => ({
          name: tool.name,
          title: tool.title,
          description: tool.description,
          inputSchema: tool.inputSchema,
          annotations: tool.annotations,
        })),
      });
    case "tools/call":
      return callTool(id, params);
    default:
      return rpcError(id, -32601, `method not found: ${method}`);
  }
};
