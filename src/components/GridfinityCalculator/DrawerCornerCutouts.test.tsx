/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import DrawerCornerCutouts from "./DrawerCornerCutouts";
import type { CornerCutout } from "@/types";

const Harness = ({
  initial = [],
  useMm = true,
}: {
  initial?: CornerCutout[];
  useMm?: boolean;
}) => {
  const [cornerCutouts, setCornerCutouts] = useState<CornerCutout[]>(initial);
  return (
    <DrawerCornerCutouts
      cornerCutouts={cornerCutouts}
      setCornerCutouts={setCornerCutouts}
      drawerSize={{ width: 15, height: 12 }}
      useMm={useMm}
    />
  );
};

const fill = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("DrawerCornerCutouts", () => {
  it("adds a cutout in millimetres and lists it", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Bottom right" }));
    fill(/Cutout width/, "84");
    fill(/Cutout depth/, "42");
    fireEvent.click(screen.getByRole("button", { name: "Add cutout" }));
    expect(screen.getByText(/84 × 42 mm/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete cutout 1" })).toBeTruthy();
  });

  it("converts inches to millimetres when adding", () => {
    render(<Harness useMm={false} />);
    fill(/Cutout width/, "2");
    fill(/Cutout depth/, "1");
    fireEvent.click(screen.getByRole("button", { name: "Add cutout" }));
    expect(screen.getByText(/2 × 1 in/)).toBeTruthy();
  });

  it("rejects a second cutout on the same corner", () => {
    render(<Harness initial={[{ corner: "top-left", width: 42, depth: 42 }]} />);
    fill(/Cutout width/, "42");
    fill(/Cutout depth/, "42");
    fireEvent.click(screen.getByRole("button", { name: "Add cutout" }));
    expect(screen.getByRole("alert").textContent).toMatch(/already has/);
  });

  it("rejects a cutout taking the whole edge", () => {
    render(<Harness />);
    fill(/Cutout width/, "381");
    fill(/Cutout depth/, "42");
    fireEvent.click(screen.getByRole("button", { name: "Add cutout" }));
    expect(screen.getByRole("alert").textContent).toMatch(/whole edge/);
    expect(screen.queryByRole("button", { name: /Delete cutout/ })).toBeNull();
  });

  it("rejects missing numbers", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Add cutout" }));
    expect(screen.getByRole("alert").textContent).toMatch(/numbers/);
  });

  it("deletes a cutout", () => {
    render(<Harness initial={[{ corner: "top-left", width: 42, depth: 42 }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete cutout 1" }));
    expect(screen.queryByRole("button", { name: /Delete cutout/ })).toBeNull();
  });

  it("disables adding when all four corners have cutouts", () => {
    render(
      <Harness
        initial={[
          { corner: "top-left", width: 42, depth: 42 },
          { corner: "top-right", width: 42, depth: 42 },
          { corner: "bottom-left", width: 42, depth: 42 },
          { corner: "bottom-right", width: 42, depth: 42 },
        ]}
      />
    );
    expect(screen.getByRole("button", { name: "Add cutout" })).toHaveProperty(
      "disabled",
      true
    );
    expect(screen.getByText(/All four corners have cutouts/)).toBeTruthy();
  });
});
