import React, { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Loader2, Package, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { track } from "@/services/analytics";
import { unitMath } from "@/services/unitMath";
import {
  buildOrderPlan,
  orderPlanProblem,
  type OrderPlan,
} from "@/utils/orderParts";
import { pluralize } from "@/utils/format";
import type { PrintPartSummary } from "@/utils/printParts";

interface MaterialOption {
  material: string;
  color: string;
  filamentId: string | null;
}

interface ShippingOption {
  id: string;
  label: string;
  price: number | null;
  transit: string | null;
}

interface QuoteLine {
  label: string;
  count: number;
  unitPrice: number | null;
  lineTotal: number | null;
}

interface QuoteGroup {
  quoteId: string;
  setQuantity: number;
  currency: string;
  lines: QuoteLine[];
  partsSubtotal: number | null;
  subtotal: number | null;
  setupFee: number | null;
  productionTime: string | null;
  arriveBy: string | null;
  shippingOptions: ShippingOption[];
}

interface Quote {
  quotes: QuoteGroup[];
  currency: string;
  lines: QuoteLine[];
  subtotal: number | null;
  setupFee: number | null;
}

interface AddressForm {
  name: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  email: string;
}

const emptyAddress: AddressForm = {
  name: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "US",
  email: "",
};

const money = (value: number | null, currency: string): string =>
  value === null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currency || "USD",
      }).format(value);

const postQuote = async (body: Record<string, unknown>): Promise<unknown> => {
  const response = await fetch("/api/slant-quote", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const parsed: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      parsed !== null &&
      typeof parsed === "object" &&
      "error" in parsed &&
      typeof (parsed as { error: unknown }).error === "string"
        ? (parsed as { error: string }).error
        : "The quote could not be completed. Try again later.";
    throw new Error(message);
  }
  return parsed;
};

const fieldClass =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm";

interface OrderPrintedProps {
  parts: PrintPartSummary[];
  skippedBins?: number;
  onClose: () => void;
}

const OrderPrinted: React.FC<OrderPrintedProps> = ({
  parts,
  skippedBins = 0,
  onClose,
}) => {
  const plan: OrderPlan | null = useMemo(() => {
    try {
      return buildOrderPlan(parts);
    } catch {
      return null;
    }
  }, [parts]);
  const problem = plan ? orderPlanProblem(plan) : "The order plan could not be built.";
  const [materials, setMaterials] = useState<MaterialOption[]>([
    { material: "PLA", color: "Black", filamentId: null },
  ]);
  const [materialIndex, setMaterialIndex] = useState(0);
  const [address, setAddress] = useState<AddressForm>(emptyAddress);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [shippingIds, setShippingIds] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"quote" | "checkout" | null>(null);
  const [materialsFallback, setMaterialsFallback] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [quoteGeneration, setQuoteGeneration] = useState(0);
  const quoteGenerationRef = useRef(0);
  useEffect(() => {
    quoteGenerationRef.current = quoteGeneration;
  }, [quoteGeneration]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    postQuote({ action: "materials" })
      .then((result) => {
        if (cancelled) return;
        const list =
          result !== null &&
          typeof result === "object" &&
          "materials" in result &&
          Array.isArray((result as { materials: unknown }).materials)
            ? ((result as { materials: MaterialOption[] }).materials.filter(
                (entry) =>
                  typeof entry?.material === "string" &&
                  typeof entry?.color === "string"
              ) as MaterialOption[])
            : [];
        if (
          result !== null &&
          typeof result === "object" &&
          "fallback" in result &&
          (result as { fallback: unknown }).fallback === true
        ) {
          setMaterialsFallback(true);
        }
        if (list.length > 0) {
          const plaBlack = list.findIndex(
            (entry) =>
              entry.material.toUpperCase().includes("PLA") &&
              entry.color.toLowerCase().includes("black")
          );
          setMaterials(list);
          setMaterialIndex(plaBlack >= 0 ? plaBlack : 0);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedMaterial = materials[materialIndex] ?? materials[0];
  const shippingTotal = quote
    ? quote.quotes.reduce((sum, group) => {
        const selected = group.shippingOptions.find(
          (option) => option.id === shippingIds[group.quoteId]
        );
        return unitMath.add(sum, selected?.price ?? 0);
      }, 0)
    : 0;
  const estimatedTotal =
    quote && quote.subtotal !== null
      ? unitMath.add(quote.subtotal, shippingTotal)
      : null;

  const handleQuote = async () => {
    if (!plan || problem || !selectedMaterial) return;
    const generation = quoteGeneration;
    setBusy("quote");
    setError(null);
    setQuote(null);
    track("slant_quote_started", {
      parts: plan.totalParts,
      part_types: plan.parts.length,
    });
    try {
      const result = (await postQuote({
        action: "quote",
        material: selectedMaterial.material,
        color: selectedMaterial.color,
        filamentId: selectedMaterial.filamentId ?? undefined,
        address,
        parts: plan.parts.map((part) => ({
          label: part.label,
          stem: part.stem,
          count: part.count,
          stlBase64: part.stlBase64,
        })),
      })) as Quote;
      if (generation !== quoteGenerationRef.current) return;
      setQuote(result);
      setShippingIds(
        Object.fromEntries(
          result.quotes.map((group) => [
            group.quoteId,
            group.shippingOptions[0]?.id ?? "",
          ])
        )
      );
      track("slant_quote_received", {
        shipping_options: result.quotes.reduce(
          (sum, group) => sum + group.shippingOptions.length,
          0
        ),
        quote_groups: result.quotes.length,
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The quote could not be completed. Try again later."
      );
    } finally {
      setBusy(null);
    }
  };

  const handleCheckout = async (group: QuoteGroup) => {
    if (!quote) return;
    setBusy("checkout");
    setError(null);
    track("slant_checkout_clicked");
    try {
      const result = (await postQuote({
        action: "checkout",
        quoteId: group.quoteId,
        email: address.email,
        shippingOptionId: shippingIds[group.quoteId] || undefined,
        quantity: group.setQuantity,
      })) as { checkoutUrl?: string };
      if (!result.checkoutUrl) throw new Error("No checkout link was returned.");
      window.open(result.checkoutUrl, "_blank", "noopener,noreferrer");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Checkout could not be started. Re-run the quote and try again."
      );
    } finally {
      setBusy(null);
    }
  };

  const invalidateQuote = () => {
    setQuoteGeneration((value) => value + 1);
    setQuote(null);
    setShippingIds({});
  };

  const setField = (field: keyof AddressForm) => (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    invalidateQuote();
    setAddress((previous) => ({ ...previous, [field]: event.target.value }));
  };

  const needsAcknowledgement =
    (plan?.excluded.length ?? 0) > 0 || skippedBins > 0;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="size-5" />
            Order this printed
          </DialogTitle>
          <DialogDescription>
            No printer needed: Slant 3D prints this plan on its print farm and
            ships it to you. Payment, printing, shipping, and support are all
            handled by Slant 3D — this site never sees your payment details.
            Farm pricing applies, so a full drawer can cost as much as a
            starter printer. Labels, magnets, and assembly are not included.
          </DialogDescription>
        </DialogHeader>

        {problem ? (
          <p className="flex gap-2 rounded-md border border-border/70 px-3 py-2 text-sm">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            {problem}
          </p>
        ) : plan ? (
          <>
            <div className="rounded-md border border-border/70 px-3 py-2 text-sm">
              <p className="font-medium">
                {pluralize(plan.totalParts, "part")} ·{" "}
                {pluralize(plan.parts.length, "part type")}
              </p>
              <ul className="mt-1 space-y-0.5 text-muted-foreground">
                {plan.parts.map((part) => (
                  <li key={part.key} className="tabular-nums">
                    {part.count} × {part.label}
                  </li>
                ))}
              </ul>
              {plan.warnings.map((warning) => (
                <p key={warning} className="mt-2 flex gap-2 text-[13px]">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                  {warning}
                </p>
              ))}
              {plan.excluded.map((excluded) => (
                <p key={excluded} className="mt-2 flex gap-2 text-[13px]">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                  {excluded}
                </p>
              ))}
            </div>

            <div className="space-y-2">
              <Label htmlFor="slant-material">Material and color</Label>
              <select
                id="slant-material"
                className={fieldClass}
                value={materialIndex}
                disabled={busy !== null}
                onChange={(event) => {
                  invalidateQuote();
                  setMaterialIndex(Number(event.target.value));
                }}
              >
                {materials.map((entry, index) => (
                  <option key={`${entry.material}:${entry.color}:${index}`} value={index}>
                    {entry.material}
                    {entry.color ? ` — ${entry.color}` : ""}
                  </option>
                ))}
              </select>
              {materialsFallback ? (
                <p className="text-[13px] text-muted-foreground">
                  Slant 3D material list could not be loaded, so only common
                  options are shown; the quote confirms availability.
                </p>
              ) : null}
            </div>

            <fieldset className="space-y-3" disabled={busy === "quote"}>
              <legend className="text-sm font-medium">Shipping address</legend>
              <p className="text-[13px] text-muted-foreground">
                Used only to rate shipping and create the Slant 3D checkout. It
                is not stored by this site.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <Label htmlFor="slant-name">Name</Label>
                  <Input id="slant-name" autoComplete="name" value={address.name} onChange={setField("name")} />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label htmlFor="slant-line1">Street address</Label>
                  <Input id="slant-line1" autoComplete="address-line1" value={address.line1} onChange={setField("line1")} />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label htmlFor="slant-line2">Apartment, suite, etc. (optional)</Label>
                  <Input id="slant-line2" autoComplete="address-line2" value={address.line2} onChange={setField("line2")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="slant-city">City</Label>
                  <Input id="slant-city" autoComplete="address-level2" value={address.city} onChange={setField("city")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="slant-state">State / region</Label>
                  <Input id="slant-state" autoComplete="address-level1" value={address.state} onChange={setField("state")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="slant-postal">Postal code</Label>
                  <Input id="slant-postal" autoComplete="postal-code" value={address.postalCode} onChange={setField("postalCode")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="slant-country">Country (2-letter code)</Label>
                  <Input id="slant-country" autoComplete="country" maxLength={2} value={address.country} onChange={setField("country")} />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label htmlFor="slant-email">Email for order updates</Label>
                  <Input id="slant-email" type="email" autoComplete="email" value={address.email} onChange={setField("email")} />
                </div>
              </div>
            </fieldset>

            {skippedBins > 0 ? (
              <p className="flex gap-2 text-[13px]">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                {pluralize(skippedBins, "bin")} in this plan{" "}
                {skippedBins === 1 ? "has" : "have"} a problem (too tall, too
                big, off-grid, or overlapping) and{" "}
                {skippedBins === 1 ? "is" : "are"} not included in the order.
              </p>
            ) : null}
            {needsAcknowledgement ? (
              <label className="flex items-start gap-2 rounded-md border border-border/70 px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={acknowledged}
                  onChange={(event) => setAcknowledged(event.target.checked)}
                />
                <span>
                  I understand some parts are not included in this order, as
                  listed above.
                </span>
              </label>
            ) : null}

            {error ? (
              <p role="alert" className="flex gap-2 rounded-md border border-destructive/50 px-3 py-2 text-sm">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                {error}
              </p>
            ) : null}

            {quote ? (
              <div className="space-y-3 rounded-md border border-border/70 px-3 py-3 text-sm">
                <p className="font-medium">Slant 3D quote</p>
                {quote.quotes.length > 1 ? (
                  <p className="text-[13px] text-muted-foreground">
                    Slant 3D quotes one quantity per set of parts, so this
                    plan is split into {quote.quotes.length} Slant 3D orders.
                    Each is paid and shipped separately at its own checkout
                    below.
                  </p>
                ) : null}
                {quote.quotes.map((group, groupIndex) => (
                  <div
                    key={group.quoteId}
                    className="space-y-2 rounded-md border border-border/70 px-3 py-2"
                  >
                    {quote.quotes.length > 1 ? (
                      <p className="font-medium">
                        Order {groupIndex + 1} of {quote.quotes.length}
                      </p>
                    ) : null}
                    <ul className="space-y-0.5 tabular-nums text-muted-foreground">
                      {group.lines.map((line) => (
                        <li key={line.label} className="flex justify-between gap-3">
                          <span>
                            {line.count} × {line.label}
                          </span>
                          <span>{money(line.lineTotal, quote.currency)}</span>
                        </li>
                      ))}
                    </ul>
                    <dl className="space-y-0.5 tabular-nums">
                      <div className="flex justify-between">
                        <dt>Parts subtotal</dt>
                        <dd>
                          {money(
                            group.partsSubtotal ??
                              (group.subtotal === null
                                ? null
                                : unitMath.subtract(
                                    group.subtotal,
                                    group.setupFee ?? 0
                                  )),
                            quote.currency
                          )}
                        </dd>
                      </div>
                      {group.setupFee ? (
                        <div className="flex justify-between">
                          <dt>Setup fee</dt>
                          <dd>{money(group.setupFee, quote.currency)}</dd>
                        </div>
                      ) : null}
                      {group.productionTime ? (
                        <div className="flex justify-between">
                          <dt>Production time</dt>
                          <dd>{group.productionTime}</dd>
                        </div>
                      ) : null}
                      {group.arriveBy ? (
                        <div className="flex justify-between">
                          <dt>Estimated arrive by</dt>
                          <dd>{group.arriveBy}</dd>
                        </div>
                      ) : null}
                    </dl>
                    {group.shippingOptions.length > 0 ? (
                      <fieldset className="space-y-2">
                        <legend className="font-medium">Shipping</legend>
                        {group.shippingOptions.map((option) => (
                          <label
                            key={option.id}
                            className="flex items-center justify-between gap-3 rounded-md border border-border/70 px-3 py-2"
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`slant-shipping-${group.quoteId}`}
                                value={option.id}
                                checked={shippingIds[group.quoteId] === option.id}
                                onChange={() =>
                                  setShippingIds((previous) => ({
                                    ...previous,
                                    [group.quoteId]: option.id,
                                  }))
                                }
                              />
                              {option.label}
                              {option.transit ? (
                                <span className="text-muted-foreground">
                                  · {option.transit}
                                </span>
                              ) : null}
                            </span>
                            <span className="tabular-nums">
                              {money(option.price, quote.currency)}
                            </span>
                          </label>
                        ))}
                      </fieldset>
                    ) : (
                      <p className="text-muted-foreground">
                        Shipping options could not be loaded for this order,
                        so checkout is unavailable. Re-run the quote to try
                        again.
                      </p>
                    )}
                    <Button
                      type="button"
                      disabled={busy !== null || group.shippingOptions.length === 0}
                      onClick={() => handleCheckout(group)}
                    >
                      {busy === "checkout" ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <ExternalLink />
                      )}
                      {quote.quotes.length > 1
                        ? `Continue to Slant 3D checkout for order ${groupIndex + 1}`
                        : "Continue to Slant 3D checkout"}
                    </Button>
                  </div>
                ))}
                {estimatedTotal !== null ? (
                  <p className="flex justify-between font-medium tabular-nums">
                    <span>Estimated total, all orders</span>
                    <span>{money(estimatedTotal, quote.currency)}</span>
                  </p>
                ) : null}
                <p className="text-[13px] text-muted-foreground">
                  Final prices are recalculated by Slant 3D at checkout, where
                  you pay Slant 3D directly.
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant={quote ? "outline" : "default"}
                disabled={busy !== null || (needsAcknowledgement && !acknowledged)}
                onClick={handleQuote}
              >
                {busy === "quote" ? <Loader2 className="animate-spin" /> : null}
                {quote ? "Re-run quote" : "Get quote from Slant 3D"}
              </Button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
};

export default OrderPrinted;
