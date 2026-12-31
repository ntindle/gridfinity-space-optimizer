/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import PitchAdvisor from "./PitchAdvisor";

const mm = (value: number): number => value / 25.4;

describe("PitchAdvisor", () => {
  it("shows the better pitch against the 42 mm baseline, planning only", () => {
    render(<PitchAdvisor drawerSize={{ width: mm(500), height: mm(400) }} />);
    expect(
      screen.getByRole("heading", { name: "Custom pitch advisor" })
    ).toBeInTheDocument();
    expect(screen.getByText(/Planning only/)).toBeInTheDocument();
    expect(
      screen.getByText(/remain on the standard 42 mm grid/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /A 44\.4 mm pitch would fit this drawer with less leftover space than 42\.0 mm: 11 × 9 cells, 11\.6 × 0\.4 mm leftover, 2\.4% waste, versus 11 × 9 cells, 38\.0 × 22\.0 mm leftover, 12\.7% waste at 42\.0 mm\./
      )
    ).toBeInTheDocument();
  });

  it("says 42 mm is already best for an exact-fit drawer", () => {
    render(<PitchAdvisor drawerSize={{ width: mm(378), height: mm(294) }} />);
    expect(
      screen.getByText(
        /The standard 42\.0 mm pitch is already the best fit for this drawer/
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(/9 × 7 cells, 0\.0 × 0\.0 mm leftover, 0\.0% waste/)
    ).toBeInTheDocument();
    expect(screen.getByText(/no improvement to plan around/)).toBeInTheDocument();
  });

  it("handles a drawer too small for any advised pitch", () => {
    render(<PitchAdvisor drawerSize={{ width: mm(30), height: mm(30) }} />);
    expect(
      screen.getByText(/too small for even one cell at the smallest advised pitch/)
    ).toBeInTheDocument();
    expect(screen.getByText(/Planning only/)).toBeInTheDocument();
  });
});
