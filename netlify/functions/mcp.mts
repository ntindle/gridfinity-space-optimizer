import { handleMcpRequest } from "../../src/mcp/handler";

interface FunctionContext {
  ip?: string;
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
  });
  return new Response(response.bodyText === "" ? null : response.bodyText, {
    status: response.status,
    headers: response.headers,
  });
};

export const config = { path: "/mcp" };
