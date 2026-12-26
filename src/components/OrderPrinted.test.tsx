/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { calculateGrids } from "@/utils/gridfinityUtils";
import { collectPrintParts } from "@/utils/printParts";
import OrderPrinted from "./OrderPrinted";
import type { PrinterSize } from "@/types";

const A1: PrinterSize = { x: 256, y: 256, z: 256 };
const layout = calculateGrids({ width: 15, height: 12 }, A1, false, false).layout;
const parts = collectPrintParts({
  layout,
  bins: [],
  numDrawers: 1,
  printerSize: A1,
}).parts;

const jsonResponse = (value: unknown) =>
  ({
    ok: true,
    status: 200,
    json: async () => value,
  }) as Response;

describe("OrderPrinted", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: { body: string }) => {
        const body = JSON.parse(init.body) as { action: string };
        if (body.action === "materials") {
          return jsonResponse({
            materials: [
              { material: "PLA", color: "Black", filamentId: "pla-black" },
              { material: "PETG", color: "White", filamentId: "petg-white" },
            ],
          });
        }
        if (body.action === "quote") {
          return jsonResponse({
            quotes: [
              {
                quoteId: "q-1",
                setQuantity: 1,
                currency: "USD",
                lines: [
                  { label: "Baseplate 5 × 5", count: 1, unitPrice: 20, lineTotal: 20 },
                ],
                partsSubtotal: 85,
                subtotal: 85,
                setupFee: null,
                productionTime: "3 days",
                arriveBy: null,
                shippingOptions: [
                  { id: "ups", label: "UPS Ground", price: 14.5, transit: "4 days" },
                ],
              },
            ],
            currency: "USD",
            lines: [
              { label: "Baseplate 5 × 5", count: 1, unitPrice: 20, lineTotal: 20 },
            ],
            subtotal: 85,
            setupFee: null,
          });
        }
        return jsonResponse({
          checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_1",
        });
      })
    );
    vi.stubGlobal("open", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows honest copy, quotes, and opens Slant checkout", async () => {
    render(<OrderPrinted parts={parts} onClose={() => undefined} />);
    expect(screen.getByText(/Labels, magnets, and assembly are not included/)).toBeTruthy();
    expect(screen.getAllByText(/220 mm part limit/).length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: /Get quote/ }) as HTMLButtonElement)
          .disabled
      ).toBe(false)
    );
    fireEvent.change(screen.getByLabelText(/Street address/), {
      target: { value: "123 Main St" },
    });
    fireEvent.change(screen.getByLabelText(/^City$/), {
      target: { value: "Denton" },
    });
    fireEvent.change(screen.getByLabelText(/Postal code/), {
      target: { value: "76201" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Get quote/ }));
    await waitFor(() => expect(screen.getByText(/Slant 3D quote/)).toBeTruthy());
    expect(screen.getByText(/UPS Ground/)).toBeTruthy();
    expect(screen.getByText(/Estimated total/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^City$/), {
      target: { value: "Austin" },
    });
    expect(screen.queryByText(/Slant 3D quote/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Get quote/ }));
    await waitFor(() => expect(screen.getByText(/Slant 3D quote/)).toBeTruthy());
    fireEvent.click(
      screen.getByRole("button", { name: /Continue to Slant 3D checkout/ })
    );
    await waitFor(() =>
      expect(window.open).toHaveBeenCalledWith(
        "https://checkout.stripe.com/c/pay/cs_test_1",
        "_blank",
        "noopener,noreferrer"
      )
    );
  });

  it("shows the server error when quoting fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: { body: string }) => {
        const body = JSON.parse(init.body) as { action: string };
        if (body.action === "materials") {
          return jsonResponse({
            materials: [{ material: "PLA", color: "Black", filamentId: null }],
          });
        }
        return {
          ok: false,
          status: 502,
          json: async () => ({
            error: "Slant 3D could not be reached for a quote.",
          }),
        } as Response;
      })
    );
    render(<OrderPrinted parts={parts} onClose={() => undefined} />);
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: /Get quote/ }) as HTMLButtonElement)
          .disabled
      ).toBe(false)
    );
    fireEvent.change(screen.getByLabelText(/Street address/), {
      target: { value: "123 Main St" },
    });
    fireEvent.change(screen.getByLabelText(/^City$/), {
      target: { value: "Denton" },
    });
    fireEvent.change(screen.getByLabelText(/Postal code/), {
      target: { value: "76201" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Get quote/ }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "could not be reached"
      )
    );
  });
});
