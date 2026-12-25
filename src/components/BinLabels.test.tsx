/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import BinLabels from "./BinLabels";
import type { Bin } from "@/types";

const bins: Bin[] = [
  { id: "a", x: 0, y: 0, width: 84, depth: 42, height: 6, label: "M3 screws" },
  { id: "b", x: 84, y: 0, width: 42, depth: 42, height: 3, label: "" },
  { id: "c", x: 0, y: 42, width: 252, depth: 84, height: 4, label: "Long things" },
];

const stubPrint = () => {
  const printSpy = vi.fn();
  Object.defineProperty(window, "print", {
    value: printSpy,
    writable: true,
    configurable: true,
  });
  return printSpy;
};

afterEach(() => {
  document.body.classList.remove(
    "print-bin-labels",
    "print-bin-labels-paper",
    "print-bin-labels-cullenect",
    "print-bin-labels-pred-slot"
  );
  vi.restoreAllMocks();
});

describe("BinLabels", () => {
  it("prints one label for every placed bin in every drawer", () => {
    render(<BinLabels bins={bins} useMm={true} numDrawers={2} />);
    expect(screen.getByText("Bin labels")).toBeInTheDocument();
    expect(screen.getAllByText("M3 screws")).toHaveLength(2);
    expect(screen.getAllByText("Long things")).toHaveLength(2);
    expect(screen.getAllByText("1 × 1")).toHaveLength(2);
    expect(screen.getByText(/^6 labels, one for every bin/)).toBeInTheDocument();
  });

  it("prints an extra label for a stacked bin with its own contents", () => {
    const stacked: Bin[] = [
      { id: "a", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws", stackedHeight: 2, stackedLabel: "Nails" },
    ];
    render(<BinLabels bins={stacked} useMm={true} numDrawers={1} />);
    expect(screen.getByText("Screws")).toBeInTheDocument();
    expect(screen.getByText("Nails")).toBeInTheDocument();
    expect(screen.getByText("Bin 2 × 1 · 2u")).toBeInTheDocument();
    expect(screen.getByText(/^2 labels, one for every bin/)).toBeInTheDocument();
  });

  it("falls back to the base contents for a stacked bin without its own", () => {
    const stacked: Bin[] = [
      { id: "a", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws", stackedHeight: 2 },
    ];
    render(<BinLabels bins={stacked} useMm={true} numDrawers={2} />);
    expect(screen.getAllByText("Screws")).toHaveLength(4);
    expect(screen.getByText(/^4 labels, one for every bin/)).toBeInTheDocument();
  });

  it("prints a third label for a three-layer stack with its own contents", () => {
    const stacked: Bin[] = [
      { id: "a", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws", stackedHeight: 3, stackedLabel: "Nails", stackedThirdHeight: 2, stackedThirdLabel: "Bolts" },
    ];
    render(<BinLabels bins={stacked} useMm={true} numDrawers={1} />);
    expect(screen.getByText("Screws")).toBeInTheDocument();
    expect(screen.getByText("Nails")).toBeInTheDocument();
    expect(screen.getByText("Bolts")).toBeInTheDocument();
    expect(screen.getByText(/^3 labels, one for every bin/)).toBeInTheDocument();
  });

  it("prints a fourth label at the fourth footprint with its own contents", () => {
    const stacked: Bin[] = [
      {
        id: "a",
        x: 0,
        y: 0,
        width: 168,
        depth: 84,
        height: 3,
        label: "Screws",
        stackedHeight: 2,
        stackedLabel: "Nails",
        stackedThirdHeight: 4,
        stackedThirdLabel: "Bolts",
        stackedFourthHeight: 5,
        stackedFourthLabel: "Washers",
        stackedColumns: 3,
        stackedRows: 2,
        stackedThirdColumns: 2,
        stackedThirdRows: 1,
        stackedFourthColumns: 1,
        stackedFourthRows: 1,
        stackedFourthOffsetX: 1,
      },
    ];
    render(<BinLabels bins={stacked} useMm={true} numDrawers={1} />);
    expect(screen.getByText("Washers")).toBeInTheDocument();
    expect(screen.getByText("Bin 1 × 1 · 5u")).toBeInTheDocument();
    expect(screen.getByText(/^4 labels, one for every bin/)).toBeInTheDocument();
  });

  it("prints a fifth label at the fifth footprint and suppresses it above a too-tall fourth", () => {
    const stacked: Bin[] = [
      {
        id: "a",
        x: 0,
        y: 0,
        width: 168,
        depth: 84,
        height: 3,
        label: "Screws",
        stackedHeight: 2,
        stackedLabel: "Nails",
        stackedThirdHeight: 4,
        stackedThirdLabel: "Bolts",
        stackedFourthHeight: 9,
        stackedFourthLabel: "Washers",
        stackedFifthHeight: 5,
        stackedFifthLabel: "Pins",
        stackedColumns: 3,
        stackedRows: 2,
        stackedThirdColumns: 2,
        stackedThirdRows: 1,
        stackedFourthColumns: 2,
        stackedFourthRows: 1,
        stackedFifthColumns: 1,
        stackedFifthRows: 1,
        stackedFifthOffsetX: 1,
      },
    ];
    const { rerender } = render(
      <BinLabels bins={stacked} useMm={true} numDrawers={1} maxStackedHeight={8} />
    );
    expect(screen.queryByText("Washers")).toBeNull();
    expect(screen.queryByText("Pins")).toBeNull();
    expect(screen.getByText(/^3 labels, one for every bin/)).toBeInTheDocument();
    rerender(<BinLabels bins={stacked} useMm={true} numDrawers={1} maxStackedHeight={9} />);
    expect(screen.getByText("Pins")).toBeInTheDocument();
    expect(screen.getByText("Bin 1 × 1 · 5u")).toBeInTheDocument();
    expect(screen.getByText(/^5 labels, one for every bin/)).toBeInTheDocument();
    const orphan: Bin[] = [
      { id: "a", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws", stackedHeight: 3, stackedThirdHeight: 2, stackedFifthHeight: 2, stackedFifthLabel: "Pins" },
    ];
    rerender(<BinLabels bins={orphan} useMm={true} numDrawers={1} />);
    expect(screen.queryByText("Pins")).toBeNull();
  });

  it("prints no fourth label for an orphan fourth layer or while stacking is blocked", () => {
    const orphan: Bin[] = [
      { id: "a", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws", stackedHeight: 3, stackedFourthHeight: 2, stackedFourthLabel: "Washers" },
    ];
    const { rerender } = render(<BinLabels bins={orphan} useMm={true} numDrawers={1} />);
    expect(screen.queryByText("Washers")).toBeNull();
    const stacked: Bin[] = [
      { id: "a", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws", stackedHeight: 3, stackedThirdHeight: 2, stackedFourthHeight: 2, stackedFourthLabel: "Washers" },
    ];
    rerender(<BinLabels bins={stacked} useMm={true} numDrawers={1} labelTabs />);
    expect(screen.queryByText("Washers")).toBeNull();
    expect(screen.getByText(/^1 label, one for every bin/)).toBeInTheDocument();
  });

  it("prints no third label for an orphan third layer or while stacking is blocked", () => {
    const orphan: Bin[] = [
      { id: "a", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws", stackedThirdHeight: 2, stackedThirdLabel: "Bolts" },
    ];
    const { rerender } = render(<BinLabels bins={orphan} useMm={true} numDrawers={1} />);
    expect(screen.queryByText("Bolts")).toBeNull();
    const stacked: Bin[] = [
      { id: "a", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws", stackedHeight: 3, stackedThirdHeight: 2, stackedThirdLabel: "Bolts" },
    ];
    rerender(<BinLabels bins={stacked} useMm={true} numDrawers={1} scoop />);
    expect(screen.queryByText("Bolts")).toBeNull();
    expect(screen.getByText(/^1 label, one for every bin/)).toBeInTheDocument();
  });


  it("prints the smaller stacked footprint on stacked and third labels", () => {
    const stacked: Bin[] = [
      {
        id: "a",
        x: 0,
        y: 0,
        width: 126,
        depth: 84,
        height: 3,
        label: "Screws",
        stackedHeight: 2,
        stackedLabel: "Nails",
        stackedThirdHeight: 4,
        stackedThirdLabel: "Bolts",
        stackedColumns: 1,
        stackedRows: 2,
        stackedOffsetX: 2,
      },
    ];
    render(<BinLabels bins={stacked} useMm={true} numDrawers={1} />);
    expect(screen.getByText("Bin 3 × 2 · 3u")).toBeInTheDocument();
    expect(screen.getByText("Bin 1 × 2 · 2u")).toBeInTheDocument();
    expect(screen.getByText("Bin 1 × 2 · 4u")).toBeInTheDocument();
  });

  it("prints the third label at the third footprint, not the stacked footprint", () => {
    const stacked: Bin[] = [
      {
        id: "a",
        x: 0,
        y: 0,
        width: 126,
        depth: 84,
        height: 3,
        label: "Screws",
        stackedHeight: 2,
        stackedLabel: "Nails",
        stackedThirdHeight: 4,
        stackedThirdLabel: "Bolts",
        stackedColumns: 2,
        stackedRows: 2,
        stackedThirdColumns: 1,
        stackedThirdRows: 1,
        stackedThirdOffsetX: 1,
      },
    ];
    render(<BinLabels bins={stacked} useMm={true} numDrawers={1} />);
    expect(screen.getByText("Bin 3 × 2 · 3u")).toBeInTheDocument();
    expect(screen.getByText("Bin 2 × 2 · 2u")).toBeInTheDocument();
    expect(screen.getByText("Bin 1 × 1 · 4u")).toBeInTheDocument();
  });

  it("prints no stacked label while label tabs or scoop are on", () => {
    const stacked: Bin[] = [
      { id: "a", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws", stackedHeight: 2, stackedLabel: "Nails" },
    ];
    const { rerender } = render(<BinLabels bins={stacked} useMm={true} numDrawers={1} labelTabs />);
    expect(screen.queryByText("Nails")).toBeNull();
    expect(screen.getByText(/^1 label, one for every bin/)).toBeInTheDocument();
    rerender(<BinLabels bins={stacked} useMm={true} numDrawers={1} scoop />);
    expect(screen.queryByText("Nails")).toBeNull();
  });

  it("labels only contiguous printable stacked layers for the printer height", () => {
    const stacked: Bin[] = [
      {
        id: "a",
        x: 0,
        y: 0,
        width: 21,
        depth: 42,
        height: 3,
        label: "Screws",
        stackedHeight: 9,
        stackedLabel: "Nails",
        stackedThirdHeight: 4,
        stackedThirdLabel: "Bolts",
        stackedFourthHeight: 2,
        stackedFourthLabel: "Washers",
      },
    ];
    const { rerender } = render(
      <BinLabels bins={stacked} useMm={true} numDrawers={1} maxStackedHeight={8} />
    );
    expect(screen.getByText("Screws")).toBeInTheDocument();
    expect(screen.queryByText("Nails")).toBeNull();
    expect(screen.queryByText("Bolts")).toBeNull();
    expect(screen.queryByText("Washers")).toBeNull();
    expect(screen.getByText(/^1 label, one for every bin/)).toBeInTheDocument();
    rerender(<BinLabels bins={stacked} useMm={true} numDrawers={1} maxStackedHeight={9} />);
    expect(screen.getByText("Nails")).toBeInTheDocument();
    expect(screen.getByText("Bolts")).toBeInTheDocument();
    expect(screen.getByText("Washers")).toBeInTheDocument();
    expect(screen.getByText(/^4 labels, one for every bin/)).toBeInTheDocument();
    rerender(
      <BinLabels bins={stacked} useMm={true} numDrawers={1} maxStackedHeight={9} labelTabs />
    );
    expect(screen.queryByText("Nails")).toBeNull();
    expect(screen.getByText(/^1 label, one for every bin/)).toBeInTheDocument();
    rerender(
      <BinLabels bins={stacked} useMm={true} numDrawers={1} maxStackedHeight={9} scoop />
    );
    expect(screen.queryByText("Nails")).toBeNull();
    expect(screen.getByText(/^1 label, one for every bin/)).toBeInTheDocument();
  });

  it("prints no base or stacked labels for bins skipped by the print plan", () => {
    const mixed: Bin[] = [
      { id: "tall", x: 0, y: 0, width: 84, depth: 42, height: 30, label: "Too tall", stackedHeight: 2, stackedLabel: "Tall stack" },
      { id: "big", x: 0, y: 42, width: 294, depth: 42, height: 3, label: "Too big", stackedHeight: 2, stackedLabel: "Big stack" },
      { id: "ok", x: 84, y: 0, width: 42, depth: 42, height: 3, label: "Screws", stackedHeight: 2, stackedLabel: "Nails" },
    ];
    render(
      <BinLabels
        bins={mixed}
        useMm={true}
        numDrawers={1}
        skippedBinIds={new Set(["tall", "big"])}
      />
    );
    expect(screen.queryByText("Too tall")).toBeNull();
    expect(screen.queryByText("Tall stack")).toBeNull();
    expect(screen.queryByText("Too big")).toBeNull();
    expect(screen.queryByText("Big stack")).toBeNull();
    expect(screen.getByText("Screws")).toBeInTheDocument();
    expect(screen.getByText("Nails")).toBeInTheDocument();
    expect(
      screen.getByText(
        /^2 labels, one for every bin in the print plan\. 2 bins left out of the print plan aren't labeled\./
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "2 labels on the print sheet, one per bin in the print plan. 2 bins left out of the print plan aren't labeled."
      )
    ).toBeInTheDocument();
  });

  it("uses singular skipped-bin copy for one skipped bin", () => {
    const mixed: Bin[] = [
      { id: "big", x: 0, y: 0, width: 294, depth: 42, height: 3, label: "Too big" },
      { id: "ok", x: 0, y: 42, width: 42, depth: 42, height: 3, label: "Screws" },
    ];
    render(
      <BinLabels bins={mixed} useMm={true} numDrawers={1} skippedBinIds={new Set(["big"])} />
    );
    expect(screen.queryByText("Too big")).toBeNull();
    expect(screen.getByText("Screws")).toBeInTheDocument();
    expect(
      screen.getByText(
        /^1 label, one for every bin in the print plan\. 1 bin left out of the print plan isn't labeled\./
      )
    ).toBeInTheDocument();
  });

  it("shows the skipped message instead of a sheet when every bin is skipped", () => {
    const skipped: Bin[] = [
      { id: "big", x: 0, y: 0, width: 294, depth: 42, height: 3, label: "Too big", stackedHeight: 2, stackedLabel: "Big stack" },
    ];
    const { rerender } = render(
      <BinLabels bins={skipped} useMm={true} numDrawers={1} skippedBinIds={new Set(["big"])} />
    );
    expect(screen.getByText("Bin labels")).toBeInTheDocument();
    expect(screen.getByText(/No labels to print: 1 bin left out of the print plan isn't labeled/)).toBeInTheDocument();
    expect(screen.queryByText("Too big")).toBeNull();
    expect(screen.queryByText("Big stack")).toBeNull();
    expect(screen.queryByRole("button", { name: /print labels/i })).not.toBeInTheDocument();
    rerender(<BinLabels bins={[]} useMm={true} numDrawers={1} skippedBinIds={new Set(["big", "tall"])} />);
    expect(screen.getByText(/No labels to print: 2 bins left out of the print plan aren't labeled/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /print labels/i })).not.toBeInTheDocument();
  });

  it("shows the bin's outside size in the chosen unit", () => {
    const { rerender } = render(<BinLabels bins={bins} useMm={true} numDrawers={1} />);
    expect(screen.getByText("83.5 × 41.5 mm")).toBeInTheDocument();
    rerender(<BinLabels bins={bins} useMm={false} numDrawers={1} />);
    expect(screen.getByText("3.29 × 1.63 in")).toBeInTheDocument();
  });

  it("asks for bins when there are none, with nothing to print", () => {
    render(<BinLabels bins={[]} useMm={true} numDrawers={1} />);
    expect(screen.getByText("Bin labels")).toBeInTheDocument();
    expect(screen.getByText(/Add bins to the drawer/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /print labels/i })).not.toBeInTheDocument();
  });

  it("hides the on-screen label sheet from screen readers and summarizes it", () => {
    const { container } = render(<BinLabels bins={bins} useMm={true} numDrawers={2} />);
    const sheet = container.querySelector(".bin-label-sheet");
    expect(sheet?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByText("6 labels on the print sheet, one per bin.")).toBeInTheDocument();
  });

  it("print button marks the body for label-only printing and cleans up after print", () => {
    const printSpy = stubPrint();
    render(<BinLabels bins={bins} useMm={true} numDrawers={1} />);
    fireEvent.click(screen.getByRole("button", { name: /print labels/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.body.classList.contains("print-bin-labels")).toBe(true);
    expect(document.body.classList.contains("print-bin-labels-paper")).toBe(true);
    fireEvent(window, new Event("afterprint"));
    expect(document.body.classList.contains("print-bin-labels")).toBe(false);
    expect(document.body.classList.contains("print-bin-labels-paper")).toBe(false);
  });

  it("offers three label styles with the paper card selected by default", () => {
    render(<BinLabels bins={bins} useMm={true} numDrawers={1} />);
    expect(screen.getByRole("group", { name: /label style/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Paper card/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Cullenect 36.4/ })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: /Bin-width slot/ })).toHaveAttribute("aria-pressed", "false");
  });

  it("switching styles changes the print body class", () => {
    stubPrint();
    render(<BinLabels bins={bins} useMm={true} numDrawers={1} />);
    fireEvent.click(screen.getByRole("button", { name: /Cullenect 36.4/ }));
    expect(screen.getByRole("button", { name: /Cullenect 36.4/ })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /print labels/i }));
    expect(document.body.classList.contains("print-bin-labels-cullenect")).toBe(true);
    expect(document.body.classList.contains("print-bin-labels-paper")).toBe(false);
    fireEvent(window, new Event("afterprint"));
    expect(document.body.classList.contains("print-bin-labels-cullenect")).toBe(false);
  });

  it("makes bin-width labels exactly as wide as each bin", () => {
    render(<BinLabels bins={bins} useMm={true} numDrawers={1} />);
    fireEvent.click(screen.getByRole("button", { name: /Bin-width slot/ }));
    const widths = [...document.querySelectorAll(".bin-label-card")].map((card) =>
      (card as HTMLElement).style.getPropertyValue("--label-w")
    );
    expect(widths).toEqual(["83.5mm", "41.5mm", "251.5mm"]);
  });

  it("puts the contents first on cullenect cards and the size under it", () => {
    render(<BinLabels bins={bins} useMm={true} numDrawers={1} />);
    fireEvent.click(screen.getByRole("button", { name: /Cullenect 36.4/ }));
    expect(screen.getByText("M3 screws")).toBeInTheDocument();
    expect(screen.getByText("Bin 2 × 1 · 6u")).toBeInTheDocument();
    expect(screen.getByText("1 × 1")).toBeInTheDocument();
    expect(screen.getByText("3u bin")).toBeInTheDocument();
  });

  it("clears a stale style class before marking the body for printing", () => {
    stubPrint();
    render(<BinLabels bins={bins} useMm={true} numDrawers={1} />);
    document.body.classList.add("print-bin-labels-cullenect");
    fireEvent.click(screen.getByRole("button", { name: /print labels/i }));
    expect(document.body.classList.contains("print-bin-labels-paper")).toBe(true);
    expect(document.body.classList.contains("print-bin-labels-cullenect")).toBe(false);
  });

  it("removes the print body classes on unmount", () => {
    stubPrint();
    const { unmount } = render(<BinLabels bins={bins} useMm={true} numDrawers={1} />);
    fireEvent.click(screen.getByRole("button", { name: /print labels/i }));
    expect(document.body.classList.contains("print-bin-labels")).toBe(true);
    unmount();
    expect(document.body.classList.contains("print-bin-labels")).toBe(false);
    expect(document.body.classList.contains("print-bin-labels-paper")).toBe(false);
  });
});

describe("BinLabels printing and limits", () => {
  it("prints bin-width labels wider than a portrait page in landscape", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<BinLabels bins={bins} useMm={true} numDrawers={1} />);

    fireEvent.click(screen.getByRole("button", { name: /Bin-width slot/ }));
    fireEvent.click(screen.getByRole("button", { name: /print labels/i }));

    expect(print).toHaveBeenCalled();
    expect(document.getElementById("bin-label-landscape")?.textContent).toBe(
      "@page { size: landscape; }"
    );

    window.dispatchEvent(new Event("afterprint"));
    expect(document.getElementById("bin-label-landscape")).toBeNull();
    print.mockRestore();
  });

  it("keeps portrait when every bin-width label fits the page", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<BinLabels bins={bins.slice(0, 2)} useMm={true} numDrawers={1} />);

    fireEvent.click(screen.getByRole("button", { name: /Bin-width slot/ }));
    fireEvent.click(screen.getByRole("button", { name: /print labels/i }));

    expect(print).toHaveBeenCalled();
    expect(document.getElementById("bin-label-landscape")).toBeNull();
    print.mockRestore();
  });

  it("caps the sheet at 2,000 labels and says so", () => {
    const { container } = render(<BinLabels bins={bins} useMm={true} numDrawers={1000} />);
    expect(container.querySelectorAll(".bin-label-card")).toHaveLength(2000);
    expect(screen.getByText(/shows the first 2,000 of 3,000 labels/)).toBeInTheDocument();
    expect(screen.getByText(/^3,000 labels, one for every bin/)).toBeInTheDocument();
  }, 15_000);

  it("remembers the chosen label style", () => {
    render(<BinLabels bins={bins} useMm={true} numDrawers={1} />);
    fireEvent.click(screen.getByRole("button", { name: /Cullenect 36.4/ }));
    expect(localStorage.setItem).toHaveBeenCalledWith(
      "gridfinity_labelStyle",
      JSON.stringify("cullenect")
    );
  });
});
