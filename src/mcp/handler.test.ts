import { beforeEach, describe, expect, it } from "vitest";
import {
  MCP_MAX_BODY_BYTES,
  MCP_RATE_LIMIT,
  handleMcpRequest,
  resetRateLimiter,
} from "@/mcp/handler";
import { advisePitchTool } from "@/mcp/tools";
import { decodeShareSettings } from "@/utils/shareLayout";

const post = (payload: unknown, clientIp = "203.0.113.1") =>
  handleMcpRequest({
    method: "POST",
    bodyText: typeof payload === "string" ? payload : JSON.stringify(payload),
    clientIp,
  });

const rpc = (method: string, params?: unknown, id: unknown = 1) => ({
  jsonrpc: "2.0",
  id,
  method,
  ...(params === undefined ? {} : { params }),
});

const callTool = (name: string, args: Record<string, unknown> = {}) => {
  const response = post(rpc("tools/call", { name, arguments: args }));
  return { response, body: JSON.parse(response.bodyText) };
};

beforeEach(() => {
  resetRateLimiter();
});

describe("MCP protocol", () => {
  it("negotiates initialize and advertises tools", () => {
    const response = post(
      rpc("initialize", { protocolVersion: "2025-03-26", capabilities: {} }),
    );
    const body = JSON.parse(response.bodyText);
    expect(response.status).toBe(200);
    expect(body.result.protocolVersion).toBe("2025-03-26");
    expect(body.result.serverInfo.name).toBe("gridfinity-layout");
    expect(body.result.capabilities.tools).toEqual({ listChanged: false });
  });

  it("falls back to the latest protocol version", () => {
    const body = JSON.parse(
      post(rpc("initialize", { protocolVersion: "1999-01-01" })).bodyText,
    );
    expect(body.result.protocolVersion).toBe("2025-06-18");
  });

  it("answers ping and lists the six tools with schemas", () => {
    expect(JSON.parse(post(rpc("ping")).bodyText).result).toEqual({});
    const body = JSON.parse(post(rpc("tools/list")).bodyText);
    expect(body.result.tools.map((tool: { name: string }) => tool.name)).toEqual(
      [
        "plan_drawer",
        "bin_dimensions",
        "printer_fit",
        "list_printers",
        "advise_pitch",
        "send_feedback",
      ],
    );
    for (const tool of body.result.tools) {
      expect(tool.inputSchema.type).toBe("object");
    }
    for (const tool of body.result.tools.slice(0, 5)) {
      expect(tool.annotations.readOnlyHint).toBe(true);
    }
    expect(body.result.tools[5].annotations.readOnlyHint).toBe(false);
    expect(body.result.tools[5].inputSchema.required).toEqual([
      "feedback_type",
      "summary",
    ]);
  });

  it("accepts notifications with 202 and no body", () => {
    const response = post({
      jsonrpc: "2.0",
      method: "notifications/initialized",
    });
    expect(response.status).toBe(202);
    expect(response.bodyText).toBe("");
  });

  it("rejects GET with 405 and answers CORS preflight", () => {
    const get = handleMcpRequest({
      method: "GET",
      bodyText: "",
      clientIp: "203.0.113.1",
    });
    expect(get.status).toBe(405);
    expect(get.headers.Allow).toContain("POST");
    const options = handleMcpRequest({
      method: "OPTIONS",
      bodyText: "",
      clientIp: "203.0.113.1",
    });
    expect(options.status).toBe(204);
    expect(options.headers["Access-Control-Allow-Origin"]).toBe("*");
  });

  it("returns JSON-RPC errors for malformed input", () => {
    expect(JSON.parse(post("not json").bodyText).error.code).toBe(-32700);
    expect(JSON.parse(post([rpc("ping")]).bodyText).error.code).toBe(-32600);
    expect(JSON.parse(post(rpc("nope/nope")).bodyText).error.code).toBe(
      -32601,
    );
    expect(
      JSON.parse(post(rpc("tools/call", { name: "nope" })).bodyText).error
        .code,
    ).toBe(-32602);
    const tooLarge = post("x".repeat(MCP_MAX_BODY_BYTES + 1));
    expect(tooLarge.status).toBe(413);
  });

  it("rate limits a single client IP", () => {
    for (let i = 0; i < MCP_RATE_LIMIT; i += 1) {
      expect(post(rpc("ping", undefined, i)).status).toBe(200);
    }
    const limited = post(rpc("ping"));
    expect(limited.status).toBe(429);
    expect(limited.headers["Retry-After"]).toBe("60");
    expect(post(rpc("ping"), "203.0.113.2").status).toBe(200);
  });
});

describe("plan_drawer", () => {
  it("plans a 15 x 12 inch drawer and returns a decodable share link", () => {
    const { body } = callTool("plan_drawer", {
      drawer_width: 15,
      drawer_depth: 12,
    });
    const result = body.result.structuredContent;
    expect(body.result.isError).toBe(false);
    expect(result.grid.columns).toBe(9);
    expect(result.grid.rows).toBe(7);
    expect(result.per_drawer.baseplate_count).toBeGreaterThan(0);
    expect(result.per_drawer.spacer_count).toBeGreaterThan(0);
    const share = new URL(result.share_url);
    expect(share.origin).toBe("https://gridfinitylayout.com");
    const decoded = decodeShareSettings(share.searchParams.get("share"));
    expect(decoded?.drawerSize).toEqual({ width: 15, height: 12 });
    expect(decoded?.selectedPrinter).toBe("Bambu Lab A1");
    expect(decoded?.useMm).toBe(false);
  });

  it("plans in millimetres and carries placed bins into the share link", () => {
    const { body } = callTool("plan_drawer", {
      drawer_width: 381,
      drawer_depth: 304.8,
      unit: "mm",
      num_drawers: 2,
      bins: [
        { x: 0, y: 0, width: 4, depth: 2, height: 6, label: "screws" },
        { x: 4, y: 0, width: 2, depth: 2 },
      ],
    });
    const result = body.result.structuredContent;
    expect(result.drawer.width_mm).toBe(381);
    expect(result.placed_bins).toBe(2);
    expect(result.totals.num_drawers).toBe(2);
    expect(result.totals.baseplate_count).toBe(
      result.per_drawer.baseplate_count * 2,
    );
    const decoded = decodeShareSettings(
      new URL(result.share_url).searchParams.get("share"),
    );
    expect(decoded?.useMm).toBe(true);
    expect(decoded?.numDrawers).toBe(2);
    expect(decoded?.bins).toHaveLength(2);
    expect(decoded?.bins[0]).toMatchObject({
      x: 0,
      y: 0,
      width: 84,
      depth: 42,
      height: 6,
      label: "screws",
    });
  });

  it("supports half-size grids and custom printers", () => {
    const { body } = callTool("plan_drawer", {
      drawer_width: 300,
      drawer_depth: 200,
      unit: "mm",
      use_half_size: true,
      custom_printer: { x_mm: 220, y_mm: 220, z_mm: 250 },
    });
    const result = body.result.structuredContent;
    expect(result.grid.cell_mm).toBe(21);
    expect(result.grid.columns).toBe(14);
    const decoded = decodeShareSettings(
      new URL(result.share_url).searchParams.get("share"),
    );
    expect(decoded?.selectedPrinter).toBe("Custom Printer");
    expect(decoded?.customPrinterSize).toEqual({ x: 220, y: 220, z: 250 });
    expect(decoded?.useHalfSize).toBe(true);
  });

  it("reports tool errors instead of throwing on hostile input", () => {
    const cases: Record<string, unknown>[] = [
      { drawer_width: -1, drawer_depth: 12 },
      { drawer_width: 15 },
      { drawer_width: "15", drawer_depth: 12 },
      { drawer_width: 15, drawer_depth: 12, unit: "cm" },
      { drawer_width: 15, drawer_depth: 12, printer: "Nope 3000" },
      { drawer_width: 15, drawer_depth: 12, num_drawers: 1.5 },
      {
        drawer_width: 15,
        drawer_depth: 12,
        use_half_size: true,
        prefer_half_size: true,
      },
      { drawer_width: 1, drawer_depth: 1 },
      {
        drawer_width: 15,
        drawer_depth: 12,
        bins: [{ x: 100, y: 0, width: 2, depth: 2 }],
      },
      {
        drawer_width: 15,
        drawer_depth: 12,
        bins: [
          { x: 0, y: 0, width: 4, depth: 4 },
          { x: 2, y: 2, width: 4, depth: 4 },
        ],
      },
      {
        drawer_width: 15,
        drawer_depth: 12,
        bins: [{ x: 0, y: 0, width: 2, depth: 2, label: "x".repeat(61) }],
      },
    ];
    for (const args of cases) {
      const { body } = callTool("plan_drawer", args);
      expect(body.result.isError).toBe(true);
      expect(body.result.content[0].text.length).toBeGreaterThan(0);
    }
  });
});

describe("bin_dimensions and printer_fit", () => {
  it("computes nominal and outer bin sizes", () => {
    const { body } = callTool("bin_dimensions", {
      width_units: 2,
      depth_units: 1.5,
      height_units: 6,
    });
    const result = body.result.structuredContent;
    expect(result.nominal_mm).toEqual({ width: 84, depth: 63 });
    expect(result.outer_mm.width).toBe(83.5);
    expect(result.outer_mm.depth).toBe(62.5);
    expect(result.total_height_mm).toBeGreaterThan(42);
  });

  it("rejects non-half-unit bin sizes", () => {
    const { body } = callTool("bin_dimensions", {
      width_units: 1.25,
      depth_units: 1,
    });
    expect(body.result.isError).toBe(true);
  });

  it("checks bed and height fit", () => {
    const fits = callTool("printer_fit", {
      width_units: 5,
      depth_units: 1,
      height_units: 6,
    }).body.result.structuredContent;
    expect(fits.fits_bed).toBe(true);
    expect(fits.fits_height).toBe(true);
    const tooBig = callTool("printer_fit", {
      width_units: 8,
      depth_units: 8,
      printer: "Bambu Lab A1 Mini",
    }).body.result.structuredContent;
    expect(tooBig.fits_bed).toBe(false);
  });

  it("rejects unknown arguments instead of silently using defaults", () => {
    const typo = callTool("plan_drawer", {
      drawer_width: 15,
      drawer_depth: 12,
      num_drawer: 2,
    }).body;
    expect(typo.result.isError).toBe(true);
    expect(typo.result.content[0].text).toContain("num_drawer");
    const binKey = callTool("plan_drawer", {
      drawer_width: 15,
      drawer_depth: 12,
      bins: [{ x: 0, y: 0, width: 2, depth: 2, colour: "red" }],
    }).body;
    expect(binKey.result.isError).toBe(true);
    const none = callTool("list_printers", { verbose: true }).body;
    expect(none.result.isError).toBe(true);
  });

  it("warns when a bin extends past the grid or off alignment", () => {
    const past = callTool("plan_drawer", {
      drawer_width: 110,
      drawer_depth: 110,
      unit: "mm",
      bins: [{ x: 0, y: 0, width: 5, depth: 2 }],
    }).body.result.structuredContent;
    expect(past.warnings.join(" ")).toContain("spacer strip");
    const unaligned = callTool("plan_drawer", {
      drawer_width: 15,
      drawer_depth: 12,
      bins: [{ x: 1, y: 0, width: 2, depth: 2 }],
    }).body.result.structuredContent;
    expect(unaligned.warnings.join(" ")).toContain("not aligned");
  });

  it("warns when share-link length limits drop bin labels", () => {
    const bins = Array.from({ length: 120 }, (_, index) => ({
      x: (index % 12) * 2,
      y: Math.floor(index / 12) * 2,
      width: 2,
      depth: 2,
      label: "x".repeat(60),
    }));
    const result = callTool("plan_drawer", {
      drawer_width: 30,
      drawer_depth: 30,
      bins,
    }).body.result.structuredContent;
    expect(result.warnings.join(" ")).toContain("labels were dropped");
  });

  it("lists printer presets", () => {
    const { body } = callTool("list_printers");
    const result = body.result.structuredContent;
    expect(result.count).toBeGreaterThan(30);
    expect(
      result.printers.some(
        (printer: { name: string }) => printer.name === "Bambu Lab A1",
      ),
    ).toBe(true);
  });
});

describe("advise_pitch", () => {
  it("advises 44.4 mm for a 500 x 400 mm drawer against the 42 mm baseline", () => {
    const { body } = callTool("advise_pitch", {
      drawer_width: 500,
      drawer_depth: 400,
      unit: "mm",
    });
    const result = body.result.structuredContent;
    expect(body.result.isError).toBe(false);
    expect(result.drawer).toMatchObject({ width_mm: 500, depth_mm: 400 });
    expect(result.best).toEqual({
      pitch_mm: 44.4,
      columns: 11,
      rows: 9,
      leftover_width_mm: 11.6,
      leftover_depth_mm: 0.4,
      waste_percent: 2.42,
    });
    expect(result.baseline_42mm.pitch_mm).toBe(42);
    expect(result.baseline_42mm.columns).toBe(11);
    expect(result.baseline_42mm.rows).toBe(9);
    expect(result.baseline_42mm.waste_percent).toBe(12.68);
    expect(result.improves).toBe(true);
    expect(result.notes).toContain("Planning only");
    expect(result.notes).toContain("remain on the standard 42 mm grid");
  });

  it("keeps 42 mm for an exact-fit drawer", () => {
    const result = callTool("advise_pitch", {
      drawer_width: 378,
      drawer_depth: 294,
      unit: "mm",
    }).body.result.structuredContent;
    expect(result.best.pitch_mm).toBe(42);
    expect(result.best.columns).toBe(9);
    expect(result.best.rows).toBe(7);
    expect(result.best.waste_percent).toBe(0);
    expect(result.improves).toBe(false);
  });

  it("accepts inch input by default", () => {
    const result = callTool("advise_pitch", {
      drawer_width: 15,
      drawer_depth: 12,
    }).body.result.structuredContent;
    expect(result.drawer).toMatchObject({
      width_mm: 381,
      depth_mm: 304.8,
      width_in: 15,
      depth_in: 12,
    });
    expect(result.best.pitch_mm).toBe(42.3);
    expect(result.best.columns).toBe(9);
    expect(result.best.rows).toBe(7);
    expect(result.improves).toBe(true);
  });

  it("rejects invalid and non-finite input", () => {
    for (const args of [
      { drawer_width: 500, unit: "mm" },
      { drawer_width: "500", drawer_depth: 400, unit: "mm" },
      { drawer_width: 500, drawer_depth: 400, unit: "cm" },
      { drawer_width: -500, drawer_depth: 400, unit: "mm" },
      { drawer_width: 500, drawer_depth: 400, unit: "mm", printer: "x" },
      { drawer_width: 30, drawer_depth: 400, unit: "mm" },
    ]) {
      expect(callTool("advise_pitch", args).body.result.isError).toBe(true);
    }
    expect(() =>
      advisePitchTool({
        drawer_width: Number.POSITIVE_INFINITY,
        drawer_depth: 400,
        unit: "mm",
      }),
    ).toThrow("finite");
    expect(() =>
      advisePitchTool({ drawer_width: Number.NaN, drawer_depth: 400 }),
    ).toThrow("finite");
  });
});

describe("MCP analytics events", () => {
  it("emits initialize and tools-list events with client identity", () => {
    const init = handleMcpRequest({
      method: "POST",
      bodyText: JSON.stringify(
        rpc("initialize", {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "test-agent", version: "2.0" },
        }),
      ),
      clientIp: "203.0.113.1",
      userAgent: "test-agent/2.0",
    });
    expect(init.analyticsEvents).toHaveLength(1);
    expect(init.analyticsEvents?.[0].event).toBe("$mcp_initialize");
    expect(init.analyticsEvents?.[0].properties).toMatchObject({
      $mcp_source: "posthog_mcp_analytics",
      $mcp_client_name: "test-agent",
      $mcp_client_version: "2.0",
      $mcp_protocol_version: "2025-03-26",
      $process_person_profile: false,
    });
    const listed = post(rpc("tools/list"));
    expect(listed.analyticsEvents?.[0].event).toBe("$mcp_tools_list");
    expect(
      listed.analyticsEvents?.[0].properties.$mcp_listed_tool_names,
    ).toContain("send_feedback");
  });

  it("emits tool-call events with input keys only, never values", () => {
    const { response } = callTool("plan_drawer", {
      drawer_width: 15,
      drawer_depth: 12,
      bins: [{ x: 0, y: 0, width: 2, depth: 2, label: "secret-label" }],
    });
    expect(response.analyticsEvents).toHaveLength(1);
    const event = response.analyticsEvents?.[0];
    expect(event?.event).toBe("$mcp_tool_call");
    expect(event?.properties).toMatchObject({
      $mcp_tool_name: "plan_drawer",
      $mcp_is_error: false,
      $mcp_input_keys: ["drawer_width", "drawer_depth", "bins"],
    });
    expect(typeof event?.properties.$mcp_duration_ms).toBe("number");
    const serialized = JSON.stringify(response.analyticsEvents);
    expect(serialized).not.toContain("secret-label");
    expect(serialized).not.toContain("share_url");
    expect(serialized).not.toContain("$mcp_parameters");
    expect(serialized).not.toContain("$mcp_response");
  });

  it("redacts undeclared input keys and emits exception on validation failure", () => {
    const { response, body } = callTool("plan_drawer", {
      drawer_width: 15,
      drawer_depth: 12,
      surprise: "surprise-secret-value",
    });
    expect(body.result.isError).toBe(true);
    expect(response.analyticsEvents?.map((entry) => entry.event)).toEqual([
      "$mcp_tool_call",
      "$exception",
    ]);
    expect(response.analyticsEvents?.[0].properties).toMatchObject({
      $mcp_is_error: true,
      $mcp_error_type: "validation",
      $mcp_input_keys: ["drawer_width", "drawer_depth", "[redacted]"],
    });
    expect(JSON.stringify(response.analyticsEvents)).not.toContain(
      "surprise-secret-value",
    );
  });

  it("emits unknown-tool events without a tool call", () => {
    const response = post(rpc("tools/call", { name: "teleport_bins" }));
    expect(JSON.parse(response.bodyText).error.code).toBe(-32602);
    expect(response.analyticsEvents?.map((entry) => entry.event)).toEqual([
      "$mcp_unknown_tool",
    ]);
    expect(response.analyticsEvents?.[0].properties.$mcp_tool_name).toBe(
      "teleport_bins",
    );
  });

  it("records vibe feedback as $mcp_feedback only", () => {
    const { response, body } = callTool("send_feedback", {
      feedback_type: "missing_capability",
      summary: "No tool to export a whole drawer as STEP.",
      details: "plan_drawer returns a share link only.",
      sentiment: "negative",
    });
    expect(body.result.isError).toBe(false);
    expect(body.result.structuredContent.recorded).toBe(true);
    expect(response.analyticsEvents?.map((entry) => entry.event)).toEqual([
      "$mcp_feedback",
    ]);
    expect(response.analyticsEvents?.[0].properties).toMatchObject({
      $mcp_feedback_type: "missing_capability",
      $mcp_feedback_summary: "No tool to export a whole drawer as STEP.",
      $mcp_feedback_sentiment: "negative",
    });
    expect(
      String(response.analyticsEvents?.[0].properties.$mcp_intent),
    ).toContain("share link only");
  });

  it("rejects invalid feedback without emitting events", () => {
    for (const args of [
      { feedback_type: "rant", summary: "x" },
      { feedback_type: "praise" },
      { feedback_type: "praise", summary: "  " },
      { feedback_type: "praise", summary: "x".repeat(2049) },
      { feedback_type: "praise", summary: "ok", sentiment: "ecstatic" },
      { feedback_type: "praise", summary: "ok", extra: 1 },
    ]) {
      const { response, body } = callTool("send_feedback", args);
      expect(body.result.isError).toBe(true);
      expect(response.analyticsEvents).toBeUndefined();
    }
  });

  it("keeps a valid client session id and drops a hostile one", () => {
    const good = handleMcpRequest({
      method: "POST",
      bodyText: JSON.stringify(rpc("tools/list")),
      clientIp: "203.0.113.1",
      sessionId: "sess-123_abc",
    });
    expect(good.analyticsEvents?.[0].properties.$session_id).toBe(
      "sess-123_abc",
    );
    const bad = handleMcpRequest({
      method: "POST",
      bodyText: JSON.stringify(rpc("tools/list")),
      clientIp: "203.0.113.1",
      sessionId: "bad session with spaces and ?share=secret",
    });
    expect(bad.analyticsEvents?.[0].properties.$session_id).toBeUndefined();
    expect(JSON.stringify(bad.analyticsEvents)).not.toContain("secret");
  });
});

describe("MCP analytics privacy hardening", () => {
  it("never echoes client strings from error messages into analytics", () => {
    const secretKey = "https://gridfinitylayout.com/?share=SECRETKEY";
    const byKey = callTool("plan_drawer", {
      drawer_width: 15,
      drawer_depth: 12,
      [secretKey]: 1,
    });
    expect(JSON.stringify(byKey.response.analyticsEvents)).not.toContain(
      "SECRETKEY",
    );
    const byPrinter = callTool("plan_drawer", {
      drawer_width: 15,
      drawer_depth: 12,
      printer: "SECRETPRINTER",
    });
    expect(byPrinter.body.result.isError).toBe(true);
    expect(
      JSON.stringify(byPrinter.response.analyticsEvents),
    ).not.toContain("SECRETPRINTER");
    expect(
      byPrinter.response.analyticsEvents?.[0].properties.$mcp_error_message,
    ).toBe("tool input validation failed");
  });

  it("redacts emails, IPs, and share payloads from feedback", () => {
    const { response } = callTool("send_feedback", {
      feedback_type: "issue",
      summary: "Mail me at agent@example.com from 203.0.113.9",
      details: "Link was https://gridfinitylayout.com/?share=SECRETPAYLOAD",
      tool_name: "plan_drawer",
    });
    const serialized = JSON.stringify(response.analyticsEvents);
    expect(serialized).not.toContain("agent@example.com");
    expect(serialized).not.toContain("203.0.113.9");
    expect(serialized).not.toContain("SECRETPAYLOAD");
    expect(serialized).toContain("[redacted]");
  });

  it("rejects feedback about unknown tools and validates protocol header", () => {
    const { body } = callTool("send_feedback", {
      feedback_type: "issue",
      summary: "x",
      tool_name: "teleport_bins",
    });
    expect(body.result.isError).toBe(true);
    const listed = handleMcpRequest({
      method: "POST",
      bodyText: JSON.stringify(rpc("tools/list")),
      clientIp: "203.0.113.1",
      protocolVersion: "evil-version",
    });
    expect(
      listed.analyticsEvents?.[0].properties.$mcp_protocol_version,
    ).toBeUndefined();
    expect(listed.analyticsEvents?.[0].properties.$ip).toBeNull();
    expect(listed.analyticsEvents?.[0].properties.$geoip_disable).toBe(true);
  });

  it("does not claim feedback was recorded when analytics is disabled", () => {
    const response = handleMcpRequest({
      method: "POST",
      bodyText: JSON.stringify(
        rpc("tools/call", {
          name: "send_feedback",
          arguments: { feedback_type: "praise", summary: "Fast." },
        }),
      ),
      clientIp: "203.0.113.1",
      analyticsEnabled: false,
    });
    const body = JSON.parse(response.bodyText);
    expect(body.result.structuredContent.recorded).toBe(false);
  });
});
