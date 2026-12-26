export const SLANT_MCP_URL = "https://www.slant3d.com/mcp";
export const MAX_SLANT_BODY_BYTES = 6_000_000;

type JsonObject = Record<string, unknown>;

export interface SlantHandlerInput {
  method: string;
  bodyText: string;
  clientIp: string;
}

export interface SlantHandlerOutput {
  status: number;
  bodyText: string;
  headers: Record<string, string>;
}

export type FetchFn = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: string;
    signal: AbortSignal;
  }
) => Promise<{
  status: number;
  headers: { get: (name: string) => string | null };
  text: () => Promise<string>;
  body?: {
    getReader: () => {
      read: () => Promise<{ done: boolean; value?: Uint8Array }>;
      cancel: () => Promise<void>;
    };
  } | null;
}>;

const defaultFetch: FetchFn = (url, init) => fetch(url, init);

const jsonResponse = (status: number, value: unknown): SlantHandlerOutput => ({
  status,
  bodyText: JSON.stringify(value),
  headers: { "content-type": "application/json" },
});

const errorResponse = (status: number, message: string): SlantHandlerOutput =>
  jsonResponse(status, { error: message });

const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asString = (value: unknown, maxLength: number): string | null =>
  typeof value === "string" && value.trim().length > 0 && value.length <= maxLength
    ? value.trim()
    : null;

const rateBuckets = new Map<string, number[]>();

const rateLimited = (key: string, limit: number, windowMs: number): boolean => {
  const now = Date.now();
  if (rateBuckets.size > 5000) {
    for (const [bucketKey, times] of rateBuckets) {
      if (times.every((time) => now - time >= 600_000)) {
        rateBuckets.delete(bucketKey);
      }
    }
    if (rateBuckets.size > 5000) rateBuckets.clear();
  }
  const recent = (rateBuckets.get(key) ?? []).filter(
    (time) => now - time < windowMs
  );
  if (recent.length >= limit) {
    rateBuckets.set(key, recent);
    return true;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  return false;
};

export const resetSlantRateLimits = (): void => {
  rateBuckets.clear();
};

class SlantError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface ToolSchema {
  properties: Record<string, JsonObject>;
  required: string[];
}

const parseRpcBody = (text: string): JsonObject | null => {
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return isObject(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  let found: JsonObject | null = null;
  for (const line of trimmed.split(/\r?\n/)) {
    if (!line.startsWith("data:")) continue;
    try {
      const parsed: unknown = JSON.parse(line.slice(5).trim());
      if (isObject(parsed) && ("result" in parsed || "error" in parsed)) {
        found = parsed;
      }
    } catch {
      continue;
    }
  }
  return found;
};

const toolResultValue = (rpc: JsonObject): unknown => {
  const result = rpc.result;
  if (!isObject(result)) return null;
  if (result.isError === true) {
    const content = Array.isArray(result.content) ? result.content : [];
    const text = content
      .filter(isObject)
      .map((entry) => (typeof entry.text === "string" ? entry.text : ""))
      .join(" ")
      .slice(0, 300);
    throw new SlantError(502, text || "Slant 3D rejected the request.");
  }
  if (result.structuredContent !== undefined) return result.structuredContent;
  const content = Array.isArray(result.content) ? result.content : [];
  const texts = content
    .filter(isObject)
    .map((entry) => (typeof entry.text === "string" ? entry.text : ""))
    .filter((entry) => entry.length > 0);
  for (const text of texts) {
    try {
      const parsed: unknown = JSON.parse(text);
      if (isObject(parsed) || Array.isArray(parsed)) return parsed;
    } catch {
      continue;
    }
  }
  return texts.join("\n");
};

class SlantClient {
  private fetchFn: FetchFn;
  private deadline = Date.now() + 25_000;
  private sessionId: string | null = null;
  private protocolVersion = "2025-03-26";
  private nextId = 1;
  private schemas = new Map<string, ToolSchema>();

  constructor(fetchFn: FetchFn) {
    this.fetchFn = fetchFn;
  }

  private async readBody(
    response: Awaited<ReturnType<FetchFn>>,
    timeoutMs: number
  ): Promise<string> {
    const reader = response.body?.getReader?.();
    if (!reader) {
      return Promise.race([
        response.text(),
        new Promise<string>((_resolve, reject) =>
          setTimeout(() => reject(new Error("read timeout")), timeoutMs)
        ),
      ]);
    }
    const decoder = new TextDecoder();
    let text = "";
    const deadline = Date.now() + timeoutMs;
    try {
      for (;;) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) throw new Error("read timeout");
        const chunk = await Promise.race([
          reader.read(),
          new Promise<never>((_resolve, reject) =>
            setTimeout(() => reject(new Error("read timeout")), remaining)
          ),
        ]);
        if (chunk.done) break;
        if (chunk.value) text += decoder.decode(chunk.value, { stream: true });
        if (parseRpcBody(text)) break;
        if (text.length > 2_000_000) break;
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
    return text;
  }

  private async rpc(
    method: string,
    params: JsonObject,
    timeoutMs = 20_000
  ): Promise<JsonObject> {
    const remaining = this.deadline - Date.now();
    if (remaining <= 0) {
      throw new SlantError(
        502,
        "The Slant 3D quote took too long and was stopped. Try again, or download the print files instead."
      );
    }
    const callDeadline = Date.now() + Math.min(timeoutMs, remaining);
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      Math.max(0, callDeadline - Date.now())
    );
    let response;
    try {
      response = await this.fetchFn(SLANT_MCP_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          "mcp-protocol-version": this.protocolVersion,
          ...(this.sessionId ? { "mcp-session-id": this.sessionId } : {}),
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: this.nextId++,
          method,
          params,
        }),
        signal: controller.signal,
      });
    } catch {
      throw new SlantError(
        502,
        "Slant 3D could not be reached for a quote. Try again in a few minutes, or download the print files instead."
      );
    } finally {
      clearTimeout(timer);
    }
    const session = response.headers.get("mcp-session-id");
    if (session) this.sessionId = session;
    let text: string;
    try {
      text = await this.readBody(response, Math.max(0, callDeadline - Date.now()));
    } catch {
      throw new SlantError(
        502,
        "Slant 3D's quote service did not answer in time. Try again later, or download the print files instead."
      );
    }
    if (response.status >= 400) {
      throw new SlantError(
        502,
        `Slant 3D's quote service returned an error (HTTP ${response.status}). Try again later, or download the print files instead.`
      );
    }
    const rpc = parseRpcBody(text);
    if (!rpc) {
      throw new SlantError(502, "Slant 3D returned an unreadable quote response.");
    }
    if (isObject(rpc.error)) {
      const message =
        typeof rpc.error.message === "string"
          ? rpc.error.message.slice(0, 300)
          : "Slant 3D rejected the request.";
      throw new SlantError(502, message);
    }
    return rpc;
  }

  async connect(): Promise<void> {
    const rpc = await this.rpc("initialize", {
      protocolVersion: this.protocolVersion,
      capabilities: {},
      clientInfo: { name: "gridfinity-layout", version: "1.0.0" },
    });
    const result = isObject(rpc.result) ? rpc.result : {};
    if (typeof result.protocolVersion === "string") {
      this.protocolVersion = result.protocolVersion;
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(),
        Math.max(0, Math.min(5_000, this.deadline - Date.now()))
      );
      await this.fetchFn(SLANT_MCP_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          "mcp-protocol-version": this.protocolVersion,
          ...(this.sessionId ? { "mcp-session-id": this.sessionId } : {}),
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          method: "notifications/initialized",
        }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
    } catch {
      return;
    }
  }

  async loadSchemas(): Promise<void> {
    try {
      const rpc = await this.rpc("tools/list", {}, 12_000);
      const result = isObject(rpc.result) ? rpc.result : {};
      const tools = Array.isArray(result.tools) ? result.tools : [];
      for (const tool of tools.filter(isObject)) {
        if (typeof tool.name !== "string") continue;
        const schema = isObject(tool.inputSchema) ? tool.inputSchema : {};
        const properties = isObject(schema.properties) ? schema.properties : {};
        const required = Array.isArray(schema.required)
          ? schema.required.filter(
              (entry): entry is string => typeof entry === "string"
            )
          : [];
        this.schemas.set(tool.name, {
          properties: Object.fromEntries(
            Object.entries(properties).filter((entry) => isObject(entry[1]))
          ) as Record<string, JsonObject>,
          required,
        });
      }
    } catch {
      this.schemas.clear();
    }
  }

  schemaSummary(): Record<string, { properties: string[]; required: string[] }> {
    return Object.fromEntries(
      [...this.schemas.entries()].map(([name, schema]) => [
        name,
        {
          properties: Object.keys(schema.properties),
          required: schema.required,
        },
      ])
    );
  }

  private pick(tool: string, candidates: string[]): string | null {
    const schema = this.schemas.get(tool);
    if (!schema) return candidates[0] ?? null;
    return candidates.find((name) => name in schema.properties) ?? null;
  }

  buildArgs(
    tool: string,
    fields: Record<string, { candidates: string[]; value: unknown }>
  ): JsonObject {
    const args: JsonObject = {};
    for (const field of Object.values(fields)) {
      if (field.value === undefined || field.value === null || field.value === "") {
        continue;
      }
      const name = this.pick(tool, field.candidates);
      if (name) args[name] = field.value;
    }
    return args;
  }

  hasField(tool: string, candidates: string[]): boolean {
    const schema = this.schemas.get(tool);
    if (!schema) return false;
    return candidates.some((name) => name in schema.properties);
  }

  assertRequired(tool: string, args: JsonObject): void {
    const schema = this.schemas.get(tool);
    if (!schema) return;
    const missing = schema.required.filter(
      (name) => args[name] === undefined || args[name] === null || args[name] === ""
    );
    if (missing.length > 0) {
      throw new SlantError(
        502,
        `Slant 3D's quote interface changed in a way this site cannot map yet (missing ${missing.join(", ")}). No order was placed; download the print files instead.`
      );
    }
  }

  nestedProperties(tool: string, field: string): Record<string, JsonObject> | null {
    const schema = this.schemas.get(tool);
    const property = schema?.properties[field];
    if (!property || property.type !== "object") return null;
    return isObject(property.properties)
      ? (Object.fromEntries(
          Object.entries(property.properties).filter((entry) => isObject(entry[1]))
        ) as Record<string, JsonObject>)
      : {};
  }

  async call(tool: string, args: JsonObject): Promise<unknown> {
    this.assertRequired(tool, args);
    const rpc = await this.rpc(
      "tools/call",
      { name: tool, arguments: args },
      30_000
    );
    return toolResultValue(rpc);
  }
}

const deepFind = (
  value: unknown,
  matches: (key: string, entry: unknown) => boolean,
  depth = 0
): unknown => {
  if (depth > 6 || value === null || typeof value !== "object") return undefined;
  if (Array.isArray(value)) {
    for (const entry of value) {
      const found = deepFind(entry, matches, depth + 1);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  for (const [key, entry] of Object.entries(value as JsonObject)) {
    if (matches(key, entry)) return entry;
  }
  for (const entry of Object.values(value as JsonObject)) {
    const found = deepFind(entry, matches, depth + 1);
    if (found !== undefined) return found;
  }
  return undefined;
};

const findString = (value: unknown, pattern: RegExp): string | null => {
  const found = deepFind(
    value,
    (key, entry) => pattern.test(key) && typeof entry === "string" && entry.length > 0
  );
  return typeof found === "string" ? found : null;
};

const findNumber = (value: unknown, pattern: RegExp): number | null => {
  const found = deepFind(
    value,
    (key, entry) =>
      pattern.test(key) &&
      (typeof entry === "number" ||
        (typeof entry === "string" && /^-?\d+(\.\d+)?$/.test(entry)))
  );
  if (typeof found === "number") return found;
  if (typeof found === "string") return Number(found);
  return null;
};

const findCheckoutUrl = (value: unknown): string | null => {
  const candidates: string[] = [];
  const walk = (entry: unknown, depth: number) => {
    if (depth > 6 || entry === null) return;
    if (typeof entry === "string") {
      const urls = entry.match(/https:\/\/[^\s"'<>]+/g) ?? [];
      candidates.push(...urls);
      return;
    }
    if (typeof entry === "object") {
      for (const nested of Object.values(entry as JsonObject)) {
        walk(nested, depth + 1);
      }
    }
  };
  walk(value, 0);
  const trusted = candidates.find((url) => {
    try {
      const host = new URL(url).hostname;
      return (
        host === "checkout.stripe.com" ||
        host.endsWith(".stripe.com") ||
        host === "slant3d.com" ||
        host.endsWith(".slant3d.com")
      );
    } catch {
      return false;
    }
  });
  return trusted ?? null;
};

interface ShippingOption {
  id: string;
  label: string;
  price: number | null;
  transit: string | null;
}

const extractShippingOptions = (value: unknown): ShippingOption[] => {
  const named =
    isObject(value) && Array.isArray(value.shipping_options)
      ? value.shipping_options
      : isObject(value) && Array.isArray(value.options)
        ? value.options
        : null;
  const arrays: unknown[][] = named ? [named] : [];
  const walk = (entry: unknown, depth: number) => {
    if (depth > 6 || entry === null || typeof entry !== "object") return;
    if (Array.isArray(entry)) {
      if (entry.length > 0 && entry.every(isObject)) arrays.push(entry);
      entry.forEach((nested) => walk(nested, depth + 1));
      return;
    }
    Object.values(entry as JsonObject).forEach((nested) => walk(nested, depth + 1));
  };
  walk(value, 0);
  for (const array of arrays) {
    const options = (array as JsonObject[]).map((entry, index) => {
      const service = findString(entry, /^(service|name|label|description|title)$/i);
      const carrier = findString(entry, /^carrier$/i);
      const label =
        service && carrier && !service.toLowerCase().includes(carrier.toLowerCase())
          ? `${carrier} ${service}`
          : (service ?? carrier ?? findString(entry, /service|carrier/i));
      const price =
        findNumber(entry, /^(rate_usd|shipping_usd)$/i) ??
        findNumber(entry, /^(price|cost|amount|total|rate)$/i);
      const numericId = findNumber(
        entry,
        /^(shipping_option_id|id|option_id|service_id|rate_id|code)$/i
      );
      const id =
        findString(
          entry,
          /^(shipping_option_id|id|option_id|service_id|rate_id|code)$/i
        ) ??
        (numericId === null ? null : String(numericId)) ??
        label ??
        String(index);
      const transit =
        findString(entry, /transit|delivery|eta/i) ??
        (() => {
          const days = findNumber(entry, /^(delivery_days|transit_days|days)$/i);
          return days === null ? null : `${days} days`;
        })();
      return { id, label: label ?? `Shipping option ${index + 1}`, price, transit };
    });
    const shippingish = (array as JsonObject[]).some(
      (entry) =>
        "shipping_option_id" in entry || "carrier" in entry || "rate_usd" in entry
    );
    if (
      options.some((option) => option.price !== null) &&
      (array === named || shippingish)
    ) {
      return options;
    }
  }
  return [];
};

interface QuotePartInput {
  label: string;
  stem: string;
  count: number;
  stlBase64: string;
}

interface AddressInput {
  name: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  email: string;
}

const redact = (message: string, address: AddressInput | null): string => {
  if (!address) return message;
  let result = message;
  for (const value of Object.values(address)) {
    if (value.length >= 3) result = result.split(value).join("[redacted]");
  }
  return result;
};

const validateQuoteInput = (
  body: JsonObject
 ): {
  parts: QuotePartInput[];
  material: string;
  color: string;
  filamentId: string;
  address: AddressInput;
} => {
  const rawParts = Array.isArray(body.parts) ? body.parts : [];
  if (rawParts.length === 0 || rawParts.length > 40) {
    throw new SlantError(400, "A quote needs between 1 and 40 distinct part types.");
  }
  let total = 0;
  const parts = rawParts.map((raw) => {
    if (!isObject(raw)) throw new SlantError(400, "Each part must be an object.");
    const label = asString(raw.label, 160);
    const stem = asString(raw.stem, 120);
    const count = raw.count;
    const stlBase64 = raw.stlBase64;
    if (!label || !stem) throw new SlantError(400, "Each part needs a label.");
    if (
      typeof count !== "number" ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > 500
    ) {
      throw new SlantError(400, "Part quantities must be whole numbers from 1 to 500.");
    }
    if (
      typeof stlBase64 !== "string" ||
      stlBase64.length < 100 ||
      stlBase64.length > 6_000_000 ||
      !/^[A-Za-z0-9+/=]+$/.test(stlBase64)
    ) {
      throw new SlantError(400, "Each part needs a valid STL model.");
    }
    total += count;
    return { label, stem, count, stlBase64 };
  });
  if (total > 500) {
    throw new SlantError(400, "Ordering is capped at 500 parts for now.");
  }
  const material = asString(body.material, 40) ?? "PLA";
  const color = asString(body.color, 60) ?? "Black";
  const filamentId = asString(body.filamentId, 120) ?? "";
  const rawAddress = isObject(body.address) ? body.address : {};
  const address: AddressInput = {
    name: asString(rawAddress.name, 120) ?? "",
    line1: asString(rawAddress.line1, 160) ?? "",
    line2: asString(rawAddress.line2, 160) ?? "",
    city: asString(rawAddress.city, 100) ?? "",
    state: asString(rawAddress.state, 100) ?? "",
    postalCode: asString(rawAddress.postalCode, 24) ?? "",
    country: (asString(rawAddress.country, 2) ?? "").toUpperCase(),
    email: asString(rawAddress.email, 160) ?? "",
  };
  if (
    !address.name ||
    !address.line1 ||
    !address.city ||
    !address.state ||
    !address.postalCode ||
    !address.email
  ) {
    throw new SlantError(
      400,
      "Name, street address, city, state, postal code, and email are needed to rate shipping and create the Slant 3D checkout."
    );
  }
  if (!/^[A-Z]{2}$/.test(address.country)) {
    throw new SlantError(400, "Country must be a 2-letter code such as US, CA, or GB.");
  }
  if (address.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address.email)) {
    throw new SlantError(400, "That email address does not look valid.");
  }
  return { parts, material, color, filamentId, address };
};

const ADDRESS_CANDIDATES: Record<keyof AddressInput, string[]> = {
  name: ["name", "full_name", "recipient_name", "customer_name"],
  line1: ["street1", "address_line1", "address1", "line1", "street", "street_address", "address"],
  line2: ["street2", "address_line2", "address2", "line2"],
  city: ["city"],
  state: ["state", "region", "province", "state_code"],
  postalCode: ["postal_code", "zip", "zip_code", "postcode", "postal"],
  country: ["country", "country_code"],
  email: ["email", "customer_email"],
};

const addressFields = (
  client: SlantClient,
  tool: string,
  address: AddressInput
): JsonObject => {
  const nested = client.nestedProperties(tool, "address");
  if (nested) {
    const inner: JsonObject = {};
    for (const [field, candidates] of Object.entries(ADDRESS_CANDIDATES)) {
      const value = address[field as keyof AddressInput];
      if (!value) continue;
      const name = candidates.find((candidate) => candidate in nested);
      if (name) inner[name] = value;
    }
    const essentials: (keyof AddressInput)[] = ["line1", "city", "postalCode", "country"];
    const mapped = essentials.every((field) =>
      ADDRESS_CANDIDATES[field].some((candidate) => candidate in inner)
    );
    if (!mapped) {
      throw new SlantError(
        502,
        "Slant 3D's shipping interface changed in a way this site cannot map yet. No order was placed; download the print files instead."
      );
    }
    return { address: inner };
  }
  const flat = client.buildArgs(tool, {
    name: {
      candidates: ["name", "full_name", "recipient_name", "customer_name"],
      value: address.name,
    },
    line1: {
      candidates: [
        "street1",
        "address_line1",
        "address1",
        "line1",
        "street",
        "street_address",
        "address",
      ],
      value: address.line1,
    },
    line2: {
      candidates: ["street2", "address_line2", "address2", "line2"],
      value: address.line2,
    },
    city: { candidates: ["city"], value: address.city },
    state: {
      candidates: ["state", "region", "province", "state_code"],
      value: address.state,
    },
    postalCode: {
      candidates: ["postal_code", "zip", "zip_code", "postcode", "postal"],
      value: address.postalCode,
    },
    country: {
      candidates: ["country", "country_code"],
      value: address.country,
    },
    email: { candidates: ["email", "customer_email"], value: address.email },
  });
  const essentials: (keyof AddressInput)[] = ["line1", "city", "postalCode", "country"];
  const mapped = essentials.every((field) =>
    ADDRESS_CANDIDATES[field].some((candidate) => candidate in flat)
  );
  if (!mapped) {
    throw new SlantError(
      502,
      "Slant 3D's shipping interface changed in a way this site cannot map yet. No order was placed; download the print files instead."
    );
  }
  return flat;
};

const quoteAction = async (
  client: SlantClient,
  body: JsonObject
): Promise<JsonObject> => {
  const { parts, material, color, filamentId, address } = validateQuoteInput(body);
  const quantityCandidates = [
    "quantity",
    "qty",
    "count",
    "units",
    "copies",
    "part_quantity",
    "unit_count",
  ];
  const hasQuantity = client.hasField("quote_upload_part", quantityCandidates);
  const hasMaterial =
    client.hasField("quote_upload_part", ["material"]) ||
    client.hasField("quote_upload_part", ["filament_id", "filamentId", "filament"]);
  if (!hasMaterial) {
    throw new SlantError(
      502,
      "Slant 3D's quote interface does not accept a material choice in a way this site can map yet. No order was placed; download the print files instead."
    );
  }
  const groups: { setQuantity: number; parts: QuotePartInput[] }[] = hasQuantity
    ? [{ setQuantity: 1, parts }]
    : [...new Set(parts.map((part) => part.count))]
        .sort((a, b) => b - a)
        .map((count) => ({
          setQuantity: count,
          parts: parts.filter((part) => part.count === count),
        }));
  try {
    const uploadPart = async (
      part: QuotePartInput,
      withQuoteId: string | null
    ): Promise<unknown> => {
      const args = client.buildArgs("quote_upload_part", {
        quoteId: { candidates: ["quote_id", "quoteId"], value: withQuoteId },
        stl: {
          candidates: [
            "file_content",
            "stl_base64",
            "file_base64",
            "base64",
            "file_data",
            "stl",
            "file",
            "data",
            "model_base64",
          ],
          value: part.stlBase64,
        },
        fileName: {
          candidates: ["file_name", "filename", "name", "part_name"],
          value: `${part.stem}.stl`,
        },
        material: { candidates: ["material"], value: material },
        color: { candidates: ["color", "colour"], value: color },
        filamentId: {
          candidates: ["filament_id", "filamentId", "filament"],
          value: filamentId,
        },
        quantity: {
          candidates: quantityCandidates,
          value: hasQuantity ? part.count : undefined,
        },
      });
      return client.call("quote_upload_part", args);
    };
    const quoteGroup = async (group: {
      setQuantity: number;
      parts: QuotePartInput[];
    }): Promise<JsonObject> => {
      const first = await uploadPart(group.parts[0], null);
      const quoteId = findString(first, /^quote_?id$/i);
      if (!quoteId) {
        throw new SlantError(
          502,
          "Slant 3D did not return a quote reference, so shipping cannot be rated. Try again later."
        );
      }
      const rest = group.parts.slice(1);
      for (let start = 0; start < rest.length; start += 8) {
        const batch = rest.slice(start, start + 8);
        const results = await Promise.all(
          batch.map((part) => uploadPart(part, quoteId))
        );
        for (const result of results) {
          const returnedId = findString(result, /^quote_?id$/i);
          if (returnedId && returnedId !== quoteId) {
            throw new SlantError(
              502,
              "Slant 3D returned a different quote reference mid-quote, so the order cannot be trusted. No order was placed; try again or download the print files instead."
            );
          }
        }
      }
      const quantityArgs = client.buildArgs("quote_set_quantity", {
        quoteId: { candidates: ["quote_id", "quoteId", "id"], value: quoteId },
        quantity: {
          candidates: ["quantity", "qty", "count", "units", "sets"],
          value: group.setQuantity,
        },
      });
      const priced = await client.call("quote_set_quantity", quantityArgs);
      const pricedId = findString(priced, /^quote_?id$/i);
      if (pricedId && pricedId !== quoteId) {
        throw new SlantError(
          502,
          "Slant 3D returned a different quote reference mid-quote, so the order cannot be trusted. No order was placed; try again or download the print files instead."
        );
      }
      const shippingArgs = {
        ...client.buildArgs("quote_shipping_options", {
          quoteId: { candidates: ["quote_id", "quoteId", "id"], value: quoteId },
        }),
        ...addressFields(client, "quote_shipping_options", address),
      };
      const shipping = await client.call("quote_shipping_options", shippingArgs);
      const shippingId = findString(shipping, /^quote_?id$/i);
      if (shippingId && shippingId !== quoteId) {
        throw new SlantError(
          502,
          "Slant 3D returned a different quote reference mid-quote, so the order cannot be trusted. No order was placed; try again or download the print files instead."
        );
      }
      const pricedObject = isObject(priced) ? priced : {};
      const selected = isObject(pricedObject.selected)
        ? pricedObject.selected
        : {};
      const partsSubtotal =
        findNumber(selected, /^parts_subtotal_usd$/i) ??
        findNumber(pricedObject, /^parts_subtotal_usd$/i);
      const subtotal =
        findNumber(selected, /^subtotal_usd$/i) ??
        findNumber(pricedObject, /^subtotal_usd$/i) ??
        findNumber(priced, /^subtotal$/i) ??
        findNumber(priced, /subtotal|total_?price|grand_?total|^total$/i);
      const pricedParts = Array.isArray(pricedObject.parts)
        ? pricedObject.parts.filter(isObject)
        : [];
      const consumed = new Set<number>();
      const partPrices = group.parts.map((part) => {
        const byName = pricedParts.findIndex(
          (entry, entryIndex) =>
            !consumed.has(entryIndex) && entry.name === `${part.stem}.stl`
        );
        if (byName < 0) return null;
        consumed.add(byName);
        return findNumber(pricedParts[byName], /^price_usd$/i);
      });
      const setupFee =
        findNumber(selected, /^setup_fee_usd$/i) ??
        findNumber(priced, /setup_?fee/i);
      const priceSum = partPrices.reduce<number>(
        (sum, price) => sum + (price ?? 0),
        0
      );
      const allocatable =
        partsSubtotal ??
        (subtotal !== null ? subtotal - (setupFee ?? 0) : null);
      const canAllocate =
        allocatable !== null &&
        priceSum > 0 &&
        partPrices.every((price) => price !== null && price > 0);
      const lines = group.parts.map((part, index) => {
        const price = partPrices[index];
        if (!canAllocate || price === null || allocatable === null) {
          return { label: part.label, count: part.count, unitPrice: null, lineTotal: null };
        }
        const lineTotal =
          Math.round(((allocatable * price) / priceSum) * 100) / 100;
        return {
          label: part.label,
          count: part.count,
          unitPrice: lineTotal / part.count,
          lineTotal,
        };
      });
      if (allocatable !== null && lines.every((line) => line.lineTotal !== null)) {
        const rounded = lines.reduce(
          (sum, line) => sum + (line.lineTotal as number),
          0
        );
        const drift = Math.round((allocatable - rounded) * 100) / 100;
        if (drift !== 0 && lines.length > 0) {
          const largest = lines.reduce((best, line, index) =>
            (line.lineTotal as number) > (lines[best].lineTotal as number)
              ? index
              : best
          , 0);
          const adjusted =
            Math.round(((lines[largest].lineTotal as number) + drift) * 100) /
            100;
          lines[largest] = {
            ...lines[largest],
            lineTotal: adjusted,
            unitPrice: adjusted / lines[largest].count,
          };
        }
      }
      return {
        quoteId,
        setQuantity: group.setQuantity,
        lines,
        partsSubtotal,
        subtotal,
        setupFee,
        productionTime:
          findString(selected, /^lead_time$/i) ??
          findString(priced, /production|lead_?time/i) ??
          (() => {
            const days = findNumber(priced, /production.*days|lead.*days/i);
            return days === null ? null : `${days} days`;
          })(),
        arriveBy: findString(priced, /arrive|eta|delivery_?date/i),
        currency: (() => {
          const code = findString(priced, /currency/i) ?? "USD";
          return /^[A-Z]{3}$/.test(code) ? code : "USD";
        })(),
        shippingOptions: extractShippingOptions(shipping),
      };
    };
    const quotes = await Promise.all(groups.map(quoteGroup));
    const sumOrNull = (key: string): number | null =>
      quotes.every((quote) => typeof quote[key] === "number")
        ? quotes.reduce((sum, quote) => sum + (quote[key] as number), 0)
        : null;
    return {
      quotes,
      currency: quotes[0]?.currency ?? "USD",
      lines: quotes.flatMap((quote) => quote.lines as JsonObject[]),
      subtotal: sumOrNull("subtotal"),
      setupFee: sumOrNull("setupFee"),
    };
  } catch (error) {
    if (error instanceof SlantError) {
      throw new SlantError(error.status, redact(error.message, address));
    }
    throw error;
  }
};

const checkoutAction = async (
  client: SlantClient,
  body: JsonObject
): Promise<JsonObject> => {
  const quoteId = asString(body.quoteId, 200);
  const shippingOptionId = asString(body.shippingOptionId, 200);
  const email = asString(body.email, 160);
  const quantity =
    typeof body.quantity === "number" &&
    Number.isInteger(body.quantity) &&
    body.quantity >= 1 &&
    body.quantity <= 500
      ? body.quantity
      : null;
  if (quantity === null) {
    throw new SlantError(400, "Quantity must be a whole number from 1 to 500.");
  }
  if (!quoteId) throw new SlantError(400, "A quote reference is required.");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new SlantError(
      400,
      "A valid email is required for the Slant 3D checkout."
    );
  }
  const shippingCandidates = [
    "shipping_option_id",
    "shipping_id",
    "option_id",
    "rate_id",
    "service_id",
    "shipping_option",
    "service",
  ];
  const args = client.buildArgs("quote_checkout", {
    quoteId: { candidates: ["quote_id", "quoteId", "id"], value: quoteId },
    email: { candidates: ["email", "customer_email"], value: email },
    shippingOption: { candidates: shippingCandidates, value: shippingOptionId },
    quantity: {
      candidates: ["quantity", "qty", "count", "units", "sets"],
      value: quantity ?? undefined,
    },
  });
  if (shippingOptionId && !client.hasField("quote_checkout", shippingCandidates)) {
    throw new SlantError(
      502,
      "Slant 3D's checkout interface does not accept a shipping choice in a way this site can map yet. No order was placed."
    );
  }
  if (
    "quote_checkout" in client.schemaSummary() &&
    !client.hasField("quote_checkout", [
      "quantity",
      "qty",
      "count",
      "units",
      "sets",
    ])
  ) {
    throw new SlantError(
      502,
      "Slant 3D's checkout interface does not accept a quantity in a way this site can map yet. No order was placed."
    );
  }
  if (
    "quote_checkout" in client.schemaSummary() &&
    !client.hasField("quote_checkout", ["email", "customer_email"])
  ) {
    throw new SlantError(
      502,
      "Slant 3D's checkout interface does not accept an email in a way this site can map yet. No order was placed."
    );
  }
  const result = await client.call("quote_checkout", args);
  const checkoutUrl = findCheckoutUrl(result);
  if (!checkoutUrl) {
    throw new SlantError(
      502,
      "Slant 3D did not return a checkout link. Re-run the quote and try again."
    );
  }
  return { checkoutUrl };
};

const materialsAction = async (client: SlantClient): Promise<JsonObject> => {
  const result = await client.call("list_materials", {});
  const materials: JsonObject[] = [];
  const walk = (entry: unknown, depth: number) => {
    if (depth > 5 || entry === null || typeof entry !== "object") return;
    if (Array.isArray(entry)) {
      entry.forEach((nested) => walk(nested, depth + 1));
      return;
    }
    const record = entry as JsonObject;
    const material =
      typeof record.material === "string" ? record.material : null;
    const color =
      typeof record.color === "string"
        ? record.color
        : typeof record.colour === "string"
          ? record.colour
          : null;
    const name = typeof record.name === "string" ? record.name : null;
    if (material || (name && color)) {
      materials.push({
        material: material ?? name,
        color: color ?? "",
        filamentId:
          typeof record.id === "string"
            ? record.id
            : typeof record.filament_id === "string"
              ? record.filament_id
              : typeof record.public_id === "string"
                ? record.public_id
                : null,
      });
      return;
    }
    Object.values(record).forEach((nested) => walk(nested, depth + 1));
  };
  walk(result, 0);
  const seen = new Set<string>();
  const unique = materials.filter((entry) => {
    const key = `${String(entry.material)}:${String(entry.color)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (unique.length === 0) {
    return {
      materials: [
        { material: "PLA", color: "Black", filamentId: null },
        { material: "PLA", color: "White", filamentId: null },
        { material: "PETG", color: "Black", filamentId: null },
      ],
      fallback: true,
    };
  }
  return { materials: unique.slice(0, 200), fallback: false };
};

export const handleSlantRequest = async (
  input: SlantHandlerInput,
  fetchFn: FetchFn = defaultFetch
): Promise<SlantHandlerOutput> => {
  if (input.method !== "POST") {
    return errorResponse(405, "Use POST.");
  }
  if (input.bodyText.length > MAX_SLANT_BODY_BYTES) {
    return errorResponse(
      413,
      "The model files for this plan are too large to send for a quote."
    );
  }
  let body: JsonObject;
  try {
    const parsed: unknown = JSON.parse(input.bodyText);
    if (!isObject(parsed)) throw new Error("not an object");
    body = parsed;
  } catch {
    return errorResponse(400, "Request body must be JSON.");
  }
  const action = asString(body.action, 20);
  if (!action || !["materials", "quote", "checkout"].includes(action)) {
    return errorResponse(400, "Unknown action.");
  }
  const heavy = action === "quote" || action === "checkout";
  if (
    rateLimited(
      `${input.clientIp}:${heavy ? "heavy" : "light"}`,
      heavy ? 12 : 30,
      heavy ? 600_000 : 60_000
    )
  ) {
    return errorResponse(
      429,
      "Too many quote requests from this connection. Wait a few minutes and try again."
    );
  }
  try {
    if (action === "quote") validateQuoteInput(body);
    if (action === "checkout" && !asString(body.quoteId, 200)) {
      throw new SlantError(400, "A quote reference is required.");
    }
  } catch (error) {
    if (error instanceof SlantError) {
      return errorResponse(error.status, error.message);
    }
    throw error;
  }
  const client = new SlantClient(fetchFn);
  try {
    await client.connect();
    await client.loadSchemas();
    if (action === "materials") {
      return jsonResponse(200, await materialsAction(client));
    }
    if (action === "quote") {
      return jsonResponse(200, await quoteAction(client, body));
    }
    return jsonResponse(200, await checkoutAction(client, body));
  } catch (error) {
    if (error instanceof SlantError) {
      return errorResponse(error.status, error.message);
    }
    return errorResponse(
      502,
      "The quote could not be completed. Try again later, or download the print files instead."
    );
  }
};
