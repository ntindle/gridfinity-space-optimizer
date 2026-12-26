import { beforeEach, describe, expect, it } from "vitest";
import {
  MCP_MAX_BODY_BYTES,
  MCP_RATE_LIMIT,
  handleMcpRequest,
  resetRateLimiter,
} from "@/mcp/handler";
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

  it("answers ping and lists the four tools with schemas", () => {
    expect(JSON.parse(post(rpc("ping")).bodyText).result).toEqual({});
    const body = JSON.parse(post(rpc("tools/list")).bodyText);
    expect(body.result.tools.map((tool: { name: string }) => tool.name)).toEqual(
      ["plan_drawer", "bin_dimensions", "printer_fit", "list_printers"],
    );
    for (const tool of body.result.tools) {
      expect(tool.inputSchema.type).toBe("object");
      expect(tool.annotations.readOnlyHint).toBe(true);
    }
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
