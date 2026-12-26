import { beforeEach, describe, expect, it } from "vitest";
import {
  handleSlantRequest,
  resetSlantRateLimits,
  type FetchFn,
} from "@/slant/handler";

const toolSchemas = {
  quote_upload_part: {
    properties: {
      file_name: {},
      file_url: {},
      file_content: {},
      material: {},
      color: {},
      filament_id: {},
      quote_id: {},
    },
    required: ["file_name"],
  },
  quote_set_quantity: {
    properties: { quote_id: {}, quantity: {} },
    required: ["quote_id", "quantity"],
  },
  quote_shipping_options: {
    properties: {
      quote_id: {},
      name: {},
      street1: {},
      street2: {},
      city: {},
      state: {},
      postal_code: {},
      country: {},
      phone: {},
      email: {},
    },
    required: ["quote_id", "name", "street1", "city", "state", "postal_code"],
  },
  quote_checkout: {
    properties: {
      quote_id: {},
      email: {},
      shipping_option_id: {},
      quantity: {},
    },
    required: ["quote_id", "email", "shipping_option_id"],
  },
  list_materials: { properties: {}, required: [] },
};

const rpcResult = (result: unknown) =>
  JSON.stringify({ jsonrpc: "2.0", id: 1, result });

const toolText = (value: unknown) =>
  rpcResult({ content: [{ type: "text", text: JSON.stringify(value) }] });

interface RecordedCall {
  method: string;
  tool?: string;
  args?: Record<string, unknown>;
}

const mockFetch = (
  calls: RecordedCall[],
  overrides: Record<
    string,
    (args?: Record<string, unknown>) => { status: number; body: string }
  > = {},
  schemas: typeof toolSchemas = toolSchemas
): FetchFn =>
  async (_url, init) => {
    const payload = JSON.parse(init.body) as {
      method: string;
      params?: { name?: string; arguments?: Record<string, unknown> };
    };
    const tool = payload.params?.name;
    calls.push({ method: payload.method, tool, args: payload.params?.arguments });
    const respond = (status: number, body: string) => ({
      status,
      headers: { get: () => null },
      text: async () => body,
    });
    if (payload.method === "initialize") {
      return respond(200, rpcResult({ protocolVersion: "2025-03-26" }));
    }
    if (payload.method === "notifications/initialized") {
      return respond(202, "");
    }
    if (payload.method === "tools/list") {
      return respond(
        200,
        rpcResult({
          tools: Object.entries(schemas).map(([name, inputSchema]) => ({
            name,
            inputSchema: { type: "object", ...inputSchema },
          })),
        })
      );
    }
    if (tool && overrides[tool]) {
      const override = overrides[tool](payload.params?.arguments);
      return respond(override.status, override.body);
    }
    const echoQuoteId =
      typeof payload.params?.arguments?.quote_id === "string"
        ? payload.params.arguments.quote_id
        : "q-123";
    switch (tool) {
      case "list_materials":
        return respond(
          200,
          toolText({
            materials: [
              { material: "PLA", color: "Black", id: "pla-black" },
              { material: "PETG", color: "White", id: "petg-white" },
            ],
          })
        );
      case "quote_upload_part":
        return respond(
          200,
          toolText({
            quote_id: "q-123",
            parts: [{ name: "bin-1x1-3u.stl", price_usd: 2.5 }],
            set_price_usd: 2.5,
            volume_pricing: [
              { quantity: 1, unit_price_usd: 2.5, subtotal_usd: 2.5 },
              { quantity: 100, unit_price_usd: 2.25, subtotal_usd: 375 },
            ],
          })
        );
      case "quote_set_quantity":
        return respond(
          200,
          toolText({
            quote_id: echoQuoteId,
            parts: [{ name: "bin-1x1-3u.stl", price_usd: 2.5 }],
            set_price_usd: 2.5,
            selected: {
              quantity: 3,
              unit_price_usd: 2.5,
              parts_subtotal_usd: 7.5,
              setup_fee_usd: 0,
              subtotal_usd: 7.5,
              lead_time: "1-3 days",
            },
            volume_pricing: [
              { quantity: 1, unit_price_usd: 2.5, subtotal_usd: 2.5 },
              { quantity: 100, unit_price_usd: 2.25, subtotal_usd: 375 },
            ],
          })
        );
      case "quote_shipping_options":
        return respond(
          200,
          toolText({
            quote_id: echoQuoteId,
            boxes: 1,
            shipping_options: [
              {
                shipping_option_id: "ups-ground",
                carrier: "UPS",
                service: "Ground",
                rate_usd: 9.99,
                delivery_days: 4,
              },
              {
                shipping_option_id: "usps-priority",
                carrier: "USPS",
                service: "Priority",
                rate_usd: 12.5,
                delivery_days: 2,
              },
            ],
          })
        );
      case "quote_checkout":
        return respond(
          200,
          toolText({ checkout_url: "https://checkout.stripe.com/c/pay/cs_test_123" })
        );
      default:
        return respond(200, toolText({}));
    }
  };

const post = (body: unknown, fetchFn: FetchFn, clientIp = "203.0.113.9") =>
  handleSlantRequest(
    { method: "POST", bodyText: JSON.stringify(body), clientIp },
    fetchFn
  );

const quoteBody = {
  action: "quote",
  material: "PLA",
  color: "Black",
  address: {
    name: "Test Person",
    line1: "123 Secret Lane",
    line2: "",
    city: "Denton",
    state: "TX",
    postalCode: "76201",
    country: "US",
    email: "test@example.com",
  },
  parts: [
    {
      label: "Bin 1 × 1 · 3u",
      stem: "bin-1x1-3u",
      count: 3,
      stlBase64: "A".repeat(400),
    },
  ],
};

beforeEach(() => {
  resetSlantRateLimits();
});

describe("slant quote handler", () => {
  it("lists materials from Slant", async () => {
    const calls: RecordedCall[] = [];
    const response = await post({ action: "materials" }, mockFetch(calls));
    expect(response.status).toBe(200);
    const body = JSON.parse(response.bodyText);
    expect(body.materials).toHaveLength(2);
    expect(body.materials[0]).toMatchObject({ material: "PLA", color: "Black" });
  });

  it("quotes parts, rates shipping, and normalizes the result", async () => {
    const calls: RecordedCall[] = [];
    const response = await post(quoteBody, mockFetch(calls));
    expect(response.status).toBe(200);
    const body = JSON.parse(response.bodyText);
    expect(body.quotes).toHaveLength(1);
    expect(body.quotes[0].quoteId).toBe("q-123");
    expect(body.quotes[0].setQuantity).toBe(3);
    expect(body.subtotal).toBe(7.5);
    expect(body.lines[0]).toMatchObject({ count: 3, unitPrice: 2.5, lineTotal: 7.5 });
    expect(body.quotes[0].shippingOptions).toHaveLength(2);
    expect(body.quotes[0].shippingOptions[0]).toMatchObject({
      id: "ups-ground",
      label: "UPS Ground",
      price: 9.99,
      transit: "4 days",
    });
    const upload = calls.find((call) => call.tool === "quote_upload_part");
    expect(upload?.args).toMatchObject({
      file_name: "bin-1x1-3u.stl",
      file_content: "A".repeat(400),
      material: "PLA",
      color: "Black",
    });
    expect(upload?.args).not.toHaveProperty("quantity");
    const setQuantity = calls.find((call) => call.tool === "quote_set_quantity");
    expect(setQuantity?.args).toMatchObject({ quote_id: "q-123", quantity: 3 });
    const shipping = calls.find((call) => call.tool === "quote_shipping_options");
    expect(shipping?.args).toMatchObject({
      quote_id: "q-123",
      street1: "123 Secret Lane",
      country: "US",
    });
    expect(response.bodyText).not.toContain("Secret Lane");
  });

  it("returns a trusted checkout link only", async () => {
    const calls: RecordedCall[] = [];
    const response = await post(
      { action: "checkout", quoteId: "q-123", email: "test@example.com", shippingOptionId: "ups-ground", quantity: 63 },
      mockFetch(calls)
    );
    expect(response.status).toBe(200);
    expect(JSON.parse(response.bodyText).checkoutUrl).toContain(
      "checkout.stripe.com"
    );
    const checkout = calls.find((call) => call.tool === "quote_checkout");
    expect(checkout?.args).toMatchObject({
      quote_id: "q-123",
      email: "test@example.com",
      shipping_option_id: "ups-ground",
      quantity: 63,
    });

    const evil = await post(
      { action: "checkout", quoteId: "q-123", email: "test@example.com", shippingOptionId: "ups-ground", quantity: 63 },
      mockFetch([], {
        quote_checkout: () => ({
          status: 200,
          body: toolText({ checkout_url: "https://evil.example/pay" }),
        }),
      })
    );
    expect(evil.status).toBe(502);
  });

  it("rejects hostile input before calling Slant", async () => {
    const calls: RecordedCall[] = [];
    const badCountry = await post(
      {
        ...quoteBody,
        address: { ...quoteBody.address, country: "USA" },
      },
      mockFetch(calls)
    );
    expect(badCountry.status).toBe(400);
    const badStl = await post(
      {
        ...quoteBody,
        parts: [{ ...quoteBody.parts[0], stlBase64: "not base64!!" }],
      },
      mockFetch(calls)
    );
    expect(badStl.status).toBe(400);
    const tooMany = await post(
      {
        ...quoteBody,
        parts: [{ ...quoteBody.parts[0], count: 501 }],
      },
      mockFetch(calls)
    );
    expect(tooMany.status).toBe(400);
    expect(calls.filter((call) => call.tool === "quote_upload_part")).toHaveLength(0);
  });

  it("degrades gracefully when Slant is blocked or down", async () => {
    const blocked: FetchFn = async () => ({
      status: 403,
      headers: { get: () => null },
      text: async () => "<html>blocked</html>",
    });
    const response = await post(quoteBody, blocked);
    expect(response.status).toBe(502);
    expect(response.bodyText).toContain("download the print files");
    expect(response.bodyText).not.toContain("Secret Lane");

    const down: FetchFn = async () => {
      throw new Error("network down");
    };
    const downResponse = await post({ action: "materials" }, down);
    expect(downResponse.status).toBe(502);
  });

  it("redacts the address from Slant error messages", async () => {
    const response = await post(
      quoteBody,
      mockFetch([], {
        quote_shipping_options: () => ({
          status: 200,
          body: rpcResult({
            isError: true,
            content: [
              {
                type: "text",
                text: "Cannot rate 123 Secret Lane in Denton",
              },
            ],
          }),
        }),
      })
    );
    expect(response.status).toBe(502);
    expect(response.bodyText).not.toContain("Secret Lane");
    expect(response.bodyText).toContain("[redacted]");
  });

  it("does not hang on a streaming response body that stays open", async () => {
    const streaming: FetchFn = async (_url, init) => {
      const payload = JSON.parse(init.body) as { method: string };
      const body =
        payload.method === "initialize"
          ? rpcResult({ protocolVersion: "2025-03-26" })
          : payload.method === "tools/list"
            ? rpcResult({ tools: [] })
            : toolText({
                materials: [{ material: "PLA", color: "Black", id: "x" }],
              });
      const bytes = new TextEncoder().encode(body);
      let sent = false;
      return {
        status: 200,
        headers: { get: () => null },
        text: async () => new Promise<string>(() => undefined),
        body: {
          getReader: () => ({
            read: async () => {
              if (sent) return new Promise(() => undefined);
              sent = true;
              return { done: false, value: bytes };
            },
            cancel: async () => undefined,
          }),
        },
      };
    };
    const response = await post({ action: "materials" }, streaming);
    expect(response.status).toBe(200);
    expect(JSON.parse(response.bodyText).materials).toHaveLength(1);
  });

  it("maps filament_id and nested address schema variants", async () => {
    const calls: RecordedCall[] = [];
    const variant = {
      ...toolSchemas,
      quote_upload_part: {
        properties: {
          quote_id: {},
          stl_base64: {},
          file_name: {},
          filament_id: {},
          quantity: {},
        },
        required: ["stl_base64", "filament_id"],
      },
      quote_shipping_options: {
        properties: {
          quote_id: {},
          address: {
            type: "object",
            properties: {
              street: {},
              city: {},
              state: {},
              zip: {},
              country_code: {},
            },
          },
        },
        required: ["quote_id", "address"],
      },
    };
    const response = await post(
      { ...quoteBody, filamentId: "petg-white" },
      mockFetch(calls, {}, variant as unknown as typeof toolSchemas)
    );
    expect(response.status).toBe(200);
    const upload = calls.find((call) => call.tool === "quote_upload_part");
    expect(upload?.args).toMatchObject({ filament_id: "petg-white", quantity: 3 });
    const shipping = calls.find((call) => call.tool === "quote_shipping_options");
    expect(shipping?.args?.address).toMatchObject({
      street: "123 Secret Lane",
      city: "Denton",
      zip: "76201",
      country_code: "US",
    });
  });

  it("groups differing per-part quantities into one Slant quote per count", async () => {
    const calls: RecordedCall[] = [];
    const uploadQuoteIds: Record<string, string> = {
      "bin-1x1-3u.stl": "q-63",
      "baseplate-3x1.stl": "q-1",
      "spacer-1.stl": "q-1",
    };
    const response = await post(
      {
        ...quoteBody,
        parts: [
          { ...quoteBody.parts[0], count: 63 },
          { ...quoteBody.parts[0], stem: "baseplate-3x1", label: "Baseplate 3 × 1", count: 1 },
          { ...quoteBody.parts[0], stem: "spacer-1", label: "Spacer", count: 1 },
        ],
      },
      mockFetch(calls, {
        quote_upload_part: (args) => {
          const quoteId = uploadQuoteIds[String(args?.file_name)];
          return {
            status: 200,
            body: toolText({ quote_id: quoteId, parts: [{ name: "x.stl", price_usd: 2.5 }], set_price_usd: 2.5 }),
          };
        },
      })
    );
    expect(response.status).toBe(200);
    const body = JSON.parse(response.bodyText);
    expect(body.quotes).toHaveLength(2);
    expect(body.quotes[0]).toMatchObject({ setQuantity: 63 });
    expect(body.quotes[0].lines).toHaveLength(1);
    expect(body.quotes[1]).toMatchObject({ setQuantity: 1 });
    expect(body.quotes[1].lines).toHaveLength(2);
    const setQuantities = calls
      .filter((call) => call.tool === "quote_set_quantity")
      .map((call) => call.args?.quantity);
    expect([...setQuantities].sort((a, b) => Number(a) - Number(b))).toEqual([1, 63]);
    expect(
      calls
        .filter((call) => call.tool === "quote_set_quantity")
        .map((call) => call.args?.quote_id)
    ).toEqual(expect.arrayContaining(["q-63", "q-1"]));
    expect(
      calls.filter((call) => call.tool === "quote_shipping_options")
    ).toHaveLength(2);
  });

  it("fails honestly when a required Slant field cannot be filled", async () => {
    const requiredFilament = {
      ...toolSchemas,
      quote_upload_part: {
        properties: {
          quote_id: {},
          stl_base64: {},
          file_name: {},
          material: {},
          color: {},
          quantity: {},
          filament_id: {},
        },
        required: ["stl_base64", "filament_id"],
      },
    };
    const response = await post(
      quoteBody,
      mockFetch([], {}, requiredFilament as unknown as typeof toolSchemas)
    );
    expect(response.status).toBe(502);
    expect(response.bodyText).toContain("filament_id");
  });

  it("rate limits repeated quote requests per IP", async () => {
    const fetchFn = mockFetch([]);
    let lastStatus = 200;
    for (let index = 0; index < 14; index += 1) {
      const response = await post(quoteBody, fetchFn, "198.51.100.7");
      lastStatus = response.status;
    }
    expect(lastStatus).toBe(429);
  });
});

describe("slant checkout quantity guard", () => {
  it("fails honestly when checkout cannot map quantity", async () => {
    const calls: RecordedCall[] = [];
    const noQuantity = {
      ...toolSchemas,
      quote_checkout: {
        properties: { quote_id: {}, email: {}, shipping_option_id: {} },
        required: ["quote_id", "email", "shipping_option_id"],
      },
    };
    const response = await post(
      {
        action: "checkout",
        quoteId: "q-123",
        email: "test@example.com",
        shippingOptionId: "ups-ground",
        quantity: 63,
      },
      mockFetch(calls, {}, noQuantity as unknown as typeof toolSchemas)
    );
    expect(response.status).toBe(502);
    expect(response.bodyText).toContain("quantity");
    expect(calls.filter((call) => call.tool === "quote_checkout")).toHaveLength(0);
  });

  it("fails honestly when a later upload returns a different quote id", async () => {
    const ids = ["q-a", "q-b"];
    let index = 0;
    const response = await post(
      {
        ...quoteBody,
        parts: [
          { ...quoteBody.parts[0], count: 1 },
          { ...quoteBody.parts[0], stem: "bin-2x1", count: 1 },
        ],
      },
      mockFetch([], {
        quote_upload_part: () => {
          const quoteId = ids[index];
          index += 1;
          return {
            status: 200,
            body: toolText({ quote_id: quoteId, parts: [{ name: "x.stl", price_usd: 2.5 }], set_price_usd: 2.5 }),
          };
        },
      })
    );
    expect(response.status).toBe(502);
    expect(response.bodyText).toContain("different quote reference");
  });
  it("allocates line totals from per-part prices so they sum to the parts subtotal", async () => {
    const response = await post(
      {
        ...quoteBody,
        parts: [
          { label: "Bin A", stem: "bin-a", count: 2, stlBase64: "A".repeat(400) },
          { label: "Bin B", stem: "bin-b", count: 2, stlBase64: "B".repeat(400) },
        ],
      },
      mockFetch([], {
        quote_set_quantity: () => ({
          status: 200,
          body: toolText({
            quote_id: "q-123",
            parts: [
              { name: "bin-a.stl", price_usd: 2.72 },
              { name: "bin-b.stl", price_usd: 11.8 },
            ],
            set_price_usd: 14.52,
            selected: {
              quantity: 2,
              unit_price_usd: 13.07,
              parts_subtotal_usd: 26.14,
              setup_fee_usd: 0,
              subtotal_usd: 26.14,
              lead_time: "1-3 days",
            },
            volume_pricing: [
              { quantity: 1, unit_price_usd: 14.52, subtotal_usd: 14.52 },
            ],
          }),
        }),
      })
    );
    expect(response.status).toBe(200);
    const body = JSON.parse(response.bodyText);
    const lines = body.quotes[0].lines;
    expect(lines[0].lineTotal).toBeCloseTo(4.9, 2);
    expect(lines[1].lineTotal).toBeCloseTo(21.24, 2);
    expect(lines[0].lineTotal + lines[1].lineTotal).toBeCloseTo(
      body.quotes[0].partsSubtotal,
      2
    );
    expect(body.quotes[0].shippingOptions[0].id).toBe("ups-ground");
  });

  it("quotes distinct-count groups concurrently", async () => {
    const inner = mockFetch([]);
    let inFlight = 0;
    let maxInFlight = 0;
    const delayed: FetchFn = async (url, init) => {
      const payload = JSON.parse(init.body) as {
        params?: { name?: string };
      };
      if (payload.params?.name !== "quote_upload_part") return inner(url, init);
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 30));
      try {
        return await inner(url, init);
      } finally {
        inFlight -= 1;
      }
    };
    const response = await post(
      {
        ...quoteBody,
        parts: [
          { label: "Bin A", stem: "bin-a", count: 63, stlBase64: "A".repeat(400) },
          { label: "Bin B", stem: "bin-b", count: 3, stlBase64: "B".repeat(400) },
          { label: "Bin C", stem: "bin-c", count: 1, stlBase64: "C".repeat(400) },
        ],
      },
      delayed
    );
    expect(response.status).toBe(200);
    expect(JSON.parse(response.bodyText).quotes).toHaveLength(3);
    expect(maxInFlight).toBeGreaterThan(1);
  });
  it("keeps setup fee out of line allocation and nulls lines on missing prices", async () => {
    const priced = (parts: unknown) => ({
      status: 200,
      body: toolText({
        quote_id: "q-123",
        parts,
        selected: {
          quantity: 100,
          unit_price_usd: 5,
          parts_subtotal_usd: 500,
          setup_fee_usd: 150,
          subtotal_usd: 650,
          lead_time: "1-5 days",
        },
      }),
    });
    const withFee = await post(
      { ...quoteBody, parts: [{ ...quoteBody.parts[0], count: 100 }] },
      mockFetch([], {
        quote_set_quantity: () =>
          priced([{ name: "bin-1x1-3u.stl", price_usd: 5.56 }]),
      })
    );
    const feeBody = JSON.parse(withFee.bodyText);
    expect(feeBody.quotes[0].lines[0].lineTotal).toBe(500);
    expect(feeBody.quotes[0].partsSubtotal).toBe(500);
    expect(feeBody.quotes[0].subtotal).toBe(650);
    expect(feeBody.quotes[0].setupFee).toBe(150);

    const missing = await post(
      {
        ...quoteBody,
        parts: [
          { label: "Bin A", stem: "bin-a", count: 2, stlBase64: "A".repeat(400) },
          { label: "Bin B", stem: "bin-b", count: 2, stlBase64: "B".repeat(400) },
        ],
      },
      mockFetch([], {
        quote_set_quantity: () =>
          priced([{ name: "bin-a.stl", price_usd: 2.72 }]),
      })
    );
    const missingBody = JSON.parse(missing.bodyText);
    expect(
      missingBody.quotes[0].lines.every(
        (line: { lineTotal: number | null }) => line.lineTotal === null
      )
    ).toBe(true);
  });
  it("does not promote a generic priced array to shipping options", async () => {
    const response = await post(
      quoteBody,
      mockFetch([], {
        quote_shipping_options: () => ({
          status: 200,
          body: toolText({
            quote_id: "q-123",
            shipping_options: [{ shipping_option_id: "x", service: "Ground" }],
            addons: [{ name: "Gift wrap", price: 4.99 }],
          }),
        }),
      })
    );
    expect(response.status).toBe(200);
    expect(JSON.parse(response.bodyText).quotes[0].shippingOptions).toEqual([]);
  });
});
