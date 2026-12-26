import { handleSlantRequest } from "../../src/slant/handler";

interface FunctionContext {
  ip?: string;
}

export default async (
  request: Request,
  context: FunctionContext
): Promise<Response> => {
  const clientIp = context.ip || "unknown";
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 6_000_000) {
    return new Response(
      JSON.stringify({
        error:
          "The model files for this plan are too large to send for a quote.",
      }),
      { status: 413, headers: { "content-type": "application/json" } }
    );
  }
  const bodyText = request.method === "POST" ? await request.text() : "";
  const response = await handleSlantRequest({
    method: request.method,
    bodyText,
    clientIp,
  });
  return new Response(response.bodyText, {
    status: response.status,
    headers: response.headers,
  });
};

export const config = { path: "/api/slant-quote" };
