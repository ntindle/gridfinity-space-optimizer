/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import ToolOutlineTrace from "./ToolOutlineTrace";
import { TOOL_OUTLINE_STORAGE_KEY } from "@/utils/toolOutline";
import { saveFile } from "@/utils/download";
import { toolHolderStl } from "@/utils/export/toolHolderMesh";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/utils/download", () => ({
  saveFile: vi.fn(),
}));

vi.mock("@/utils/export/toolHolderMesh", () => ({
  toolHolderStl: vi.fn(),
}));

const storedState = () => {
  const calls = vi.mocked(localStorage.setItem).mock.calls.filter(
    ([key]) => key === TOOL_OUTLINE_STORAGE_KEY
  );
  return JSON.parse(String(calls[calls.length - 1]?.[1] ?? "{}")) as {
    points: unknown[];
    calibration: { points: unknown[]; distanceMm: number };
    holderDepthMm: number;
  };
};

describe("ToolOutlineTrace", () => {
  beforeEach(() => {
    vi.mocked(localStorage.getItem).mockReturnValue(null);
    vi.mocked(toast.error).mockClear();
    vi.mocked(saveFile).mockClear();
    vi.mocked(toolHolderStl).mockReset();
  });

  it("loads the sample outline with a millimetre readout and enabled downloads", () => {
    render(<ToolOutlineTrace />);
    expect(screen.getByText(/never uploaded or saved/)).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Download SVG" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Load sample outline" }));
    expect(screen.getByText(/6 outline points · 250 × 120 mm · area/)).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Download SVG" }) as HTMLButtonElement)
        .disabled
    ).toBe(false);
    expect(
      (screen.getByRole("button", { name: "Download DXF" }) as HTMLButtonElement)
        .disabled
    ).toBe(false);
    expect(storedState().points).toHaveLength(6);
  });

  it("undoes and clears outline points", () => {
    render(<ToolOutlineTrace />);
    fireEvent.click(screen.getByRole("button", { name: "Load sample outline" }));
    fireEvent.click(screen.getByRole("button", { name: "Undo point" }));
    expect(screen.getByText(/5 outline points/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear outline" }));
    expect(screen.getByText(/0 outline points/)).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Download SVG" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });

  it("rescales the readout when the calibration distance changes", () => {
    render(<ToolOutlineTrace />);
    fireEvent.click(screen.getByRole("button", { name: "Load sample outline" }));
    fireEvent.change(screen.getByLabelText(/Calibration distance/), {
      target: { value: "200" },
    });
    expect(screen.getByText(/6 outline points · 500 × 240 mm/)).toBeTruthy();
  });

  it("blocks downloads for a self-intersecting stored outline", () => {
    vi.mocked(localStorage.getItem).mockReturnValue(
      JSON.stringify({
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 100 },
          { x: 100, y: 0 },
          { x: 0, y: 100 },
        ],
        calibration: {
          points: [
            { x: 0, y: 0 },
            { x: 200, y: 0 },
          ],
          distanceMm: 100,
        },
      })
    );
    render(<ToolOutlineTrace />);
    expect(screen.getByText(/crosses itself/)).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Download SVG" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Download DXF" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });

  it("ignores duplicate and closing outline clicks", () => {
    render(<ToolOutlineTrace />);
    fireEvent.click(screen.getByRole("button", { name: "Trace outline" }));
    const canvas = screen.getByLabelText(/Outline canvas/);
    canvas.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 800,
        height: 600,
        right: 800,
        bottom: 600,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    for (const [clientX, clientY] of [
      [100, 100],
      [300, 100],
      [300, 300],
      [300, 300],
      [100, 300],
      [100, 100],
    ]) {
      fireEvent.click(canvas, { clientX, clientY });
    }
    expect(screen.getByText(/4 outline points/)).toBeTruthy();
    expect(storedState().points).toHaveLength(4);
  });

  it("blocks downloads and explains a degenerate stored outline", () => {
    vi.mocked(localStorage.getItem).mockReturnValue(
      JSON.stringify({
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
          { x: 200, y: 0 },
        ],
        calibration: {
          points: [
            { x: 0, y: 0 },
            { x: 200, y: 0 },
          ],
          distanceMm: 100,
        },
      })
    );
    render(<ToolOutlineTrace />);
    expect(screen.getByText(/has no area yet/)).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Download SVG" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
  });

  it("renders the photo on a canvas instead of an image element", async () => {
    const drawImage = vi.fn();
    const bitmap = { width: 400, height: 300, close: vi.fn() };
    const originalCreateImageBitmap = globalThis.createImageBitmap;
    const createBitmap = vi.fn().mockResolvedValue(bitmap);
    globalThis.createImageBitmap = createBitmap as typeof createImageBitmap;
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue({
      clearRect: vi.fn(),
      drawImage,
      } as unknown as CanvasRenderingContext2D);
    const { container } = render(<ToolOutlineTrace />);
    const photo = screen.getByLabelText(/Tool photo/) as HTMLInputElement;
    fireEvent.change(photo, {
      target: { files: [new File(["x"], "tool.png", { type: "image/png" })] },
    });
    const canvas = await screen.findByLabelText(/Your tool, for tracing/);
    expect(canvas.tagName).toBe("CANVAS");
    expect(container.querySelector("img")).toBeNull();
    expect(createBitmap).toHaveBeenCalledWith(expect.any(File), {
      imageOrientation: "from-image",
    });
    expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 400, 300);
    globalThis.createImageBitmap = originalCreateImageBitmap;
    getContext.mockRestore();
  });

  it("clamps the live calibration distance to the persisted bounds", () => {
    render(<ToolOutlineTrace />);
    fireEvent.click(screen.getByRole("button", { name: "Load sample outline" }));
    const distance = screen.getByLabelText(/Calibration distance/);
    fireEvent.change(distance, { target: { value: "999999" } });
    expect(screen.getByText(/6 outline points · 12500 × 6000 mm/)).toBeTruthy();
    expect(storedState().calibration.distanceMm).toBe(5000);
    fireEvent.change(distance, { target: { value: "0.001" } });
    expect(screen.getByText(/6 outline points · 2.5 × 1.2 mm/)).toBeTruthy();
    expect(storedState().calibration.distanceMm).toBe(1);
  });

  it("keeps the last valid distance while the input is cleared", () => {
    render(<ToolOutlineTrace />);
    fireEvent.click(screen.getByRole("button", { name: "Load sample outline" }));
    const distance = screen.getByLabelText(
      /Calibration distance/
    ) as HTMLInputElement;
    fireEvent.change(distance, { target: { value: "" } });
    expect(distance.value).toBe("");
    expect(screen.getByText(/6 outline points · 250 × 120 mm/)).toBeTruthy();
    fireEvent.blur(distance);
    expect(distance.value).toBe("100");
  });

  it("exposes pressed mode toggles and a labelled photo input", () => {
    render(<ToolOutlineTrace />);
    const calibrate = screen.getByRole("button", { name: "Calibrate" });
    const trace = screen.getByRole("button", { name: "Trace outline" });
    expect(calibrate.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(trace);
    expect(trace.getAttribute("aria-pressed")).toBe("true");
    expect(calibrate.getAttribute("aria-pressed")).toBe("false");
    const photo = screen.getByLabelText(/Tool photo/) as HTMLInputElement;
    expect(photo.accept).toBe("image/*");
  });

  it("enables the holder STL for the sample and steps its depth", () => {
    render(<ToolOutlineTrace />);
    const stl = screen.getByRole("button", {
      name: "Download holder STL",
    }) as HTMLButtonElement;
    expect(stl.disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Load sample outline" }));
    expect(stl.disabled).toBe(false);
    expect(
      screen.getByText(/holder 7×3 cells · 294×126×22 mm/)
    ).toBeTruthy();
    const deeper = screen.getByRole("button", { name: "Deeper holder" });
    fireEvent.click(deeper);
    fireEvent.click(deeper);
    fireEvent.click(deeper);
    expect(
      screen.getByText(/holder 7×3 cells · 294×126×37 mm/)
    ).toBeTruthy();
    expect(storedState().holderDepthMm).toBe(35);
    fireEvent.click(screen.getByRole("button", { name: "Clear outline" }));
    expect(stl.disabled).toBe(true);
  });

  it("defaults the holder depth for a legacy stored outline", () => {
    vi.mocked(localStorage.getItem).mockReturnValue(
      JSON.stringify({
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
          { x: 100, y: 60 },
          { x: 0, y: 60 },
        ],
        calibration: {
          points: [
            { x: 0, y: 0 },
            { x: 100, y: 0 },
          ],
          distanceMm: 100,
        },
      })
    );
    render(<ToolOutlineTrace />);
    expect(screen.getByText(/holder 3×2 cells · 126×84×22 mm/)).toBeTruthy();
    expect(storedState().holderDepthMm).toBe(20);
  });

  it("toasts instead of silently doing nothing when no holder STL is produced", async () => {
    vi.mocked(toolHolderStl).mockReturnValue(null);
    render(<ToolOutlineTrace />);
    fireEvent.click(screen.getByRole("button", { name: "Load sample outline" }));
    fireEvent.click(screen.getByRole("button", { name: "Download holder STL" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(toast.error).toHaveBeenCalledWith(
      "Couldn't create the holder STL",
      expect.anything()
    );
    expect(saveFile).not.toHaveBeenCalled();
  });

  it("toasts when the holder generator fails", async () => {
    vi.mocked(toolHolderStl).mockImplementation(() => {
      throw new Error("chunk failed");
    });
    render(<ToolOutlineTrace />);
    fireEvent.click(screen.getByRole("button", { name: "Load sample outline" }));
    fireEvent.click(screen.getByRole("button", { name: "Download holder STL" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(toast.error).toHaveBeenCalledWith(
      "Couldn't create the holder STL",
      expect.anything()
    );
    expect(saveFile).not.toHaveBeenCalled();
  });
});
