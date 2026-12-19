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
    vi.mocked(toast.success).mockClear();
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

  const loadPhotoWithRectangle = async (
    photoWidth = 400,
    photoHeight = 300,
    traceWidth = 400,
    traceHeight = 300
  ) => {
    const bitmap = { width: photoWidth, height: photoHeight, close: vi.fn() };
    const originalCreateImageBitmap = globalThis.createImageBitmap;
    globalThis.createImageBitmap = vi
      .fn()
      .mockResolvedValue(bitmap) as typeof createImageBitmap;
    const data = new Uint8ClampedArray(traceWidth * traceHeight * 4);
    for (let y = 0; y < traceHeight; y += 1) {
      for (let x = 0; x < traceWidth; x += 1) {
        const inside =
          x >= traceWidth / 4 &&
          x < (traceWidth * 3) / 4 &&
          y >= traceHeight / 4 &&
          y < (traceHeight * 3) / 4;
        const offset = (y * traceWidth + x) * 4;
        const value = inside ? 30 : 240;
        data[offset] = value;
        data[offset + 1] = value;
        data[offset + 2] = value;
        data[offset + 3] = 255;
      }
    }
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, "getContext")
      .mockReturnValue({
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        getImageData: vi.fn(() => ({ data, width: traceWidth, height: traceHeight })),
      } as unknown as CanvasRenderingContext2D);
    const photo = screen.getByLabelText(/Tool photo/) as HTMLInputElement;
    fireEvent.change(photo, {
      target: { files: [new File(["x"], "tool.png", { type: "image/png" })] },
    });
    await screen.findByLabelText(/Your tool, for tracing/);
    return () => {
      globalThis.createImageBitmap = originalCreateImageBitmap;
      getContext.mockRestore();
    };
  };

  const clickCanvasAt = (
    clientX: number,
    clientY: number,
    width = 400,
    height = 300
  ) => {
    const canvas = screen.getByLabelText(/Auto-trace canvas/);
    canvas.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width,
        height,
        right: width,
        bottom: height,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    fireEvent.click(canvas, { clientX, clientY });
  };

  it("asks for a photo before auto-tracing", () => {
    render(<ToolOutlineTrace />);
    fireEvent.click(screen.getByRole("button", { name: "Auto-trace" }));
    expect(screen.getByLabelText(/Auto-trace tolerance/)).toBeTruthy();
    clickCanvasAt(200, 150);
    expect(toast.error).toHaveBeenCalledWith(
      "Add a photo first",
      expect.anything()
    );
    expect(screen.getByText(/0 outline points/)).toBeTruthy();
  });

  it("auto-traces the tool from a click and undoes back to the old outline", async () => {
    render(<ToolOutlineTrace />);
    fireEvent.click(screen.getByRole("button", { name: "Load sample outline" }));
    expect(screen.getByText(/6 outline points/)).toBeTruthy();
    const restore = await loadPhotoWithRectangle();
    fireEvent.click(screen.getByRole("button", { name: "Auto-trace" }));
    const tolerance = screen.getByLabelText(
      /Auto-trace tolerance/
    ) as HTMLInputElement;
    expect(tolerance.value).toBe("32");
    fireEvent.change(tolerance, { target: { value: "48" } });
    expect(tolerance.value).toBe("48");
    clickCanvasAt(200, 150);
    await waitFor(() =>
      expect(screen.getByText(/4 outline points/)).toBeTruthy()
    );
    expect(storedState().points).toHaveLength(4);
    expect(toast.success).toHaveBeenCalledWith(
      "Auto-traced 4 outline points",
      expect.anything()
    );
    clickCanvasAt(200, 150);
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(2));
    expect(screen.getByText(/4 outline points/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Undo auto-trace" }));
    expect(screen.getByText(/6 outline points/)).toBeTruthy();
    expect(storedState().points).toHaveLength(6);
    restore();
  });

  it("keeps the existing outline when an auto-trace click hits background", async () => {
    render(<ToolOutlineTrace />);
    fireEvent.click(screen.getByRole("button", { name: "Load sample outline" }));
    const restore = await loadPhotoWithRectangle();
    fireEvent.click(screen.getByRole("button", { name: "Auto-trace" }));
    clickCanvasAt(10, 10);
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Couldn't auto-trace that click",
        expect.objectContaining({
          description: expect.stringMatching(/flooded most of the photo/),
        })
      )
    );
    expect(screen.getByText(/6 outline points/)).toBeTruthy();
    expect(storedState().points).toHaveLength(6);
    restore();
  });

  it("drops a pending auto-trace when the outline changes during the load", async () => {
    render(<ToolOutlineTrace />);
    const restore = await loadPhotoWithRectangle();
    fireEvent.click(screen.getByRole("button", { name: "Auto-trace" }));
    clickCanvasAt(200, 150);
    fireEvent.click(screen.getByRole("button", { name: "Load sample outline" }));
    expect(screen.getByText(/6 outline points/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Auto-trace" }));
    await waitFor(() =>
      expect(screen.queryByText(/Tracing/)).toBeNull()
    );
    expect(screen.getByText(/6 outline points/)).toBeTruthy();
    expect(storedState().points).toHaveLength(6);
    expect(toast.success).not.toHaveBeenCalled();
    restore();
  });

  it("clears the auto-trace undo snapshot on a manual undo", async () => {
    render(<ToolOutlineTrace />);
    fireEvent.click(screen.getByRole("button", { name: "Load sample outline" }));
    const restore = await loadPhotoWithRectangle();
    fireEvent.click(screen.getByRole("button", { name: "Auto-trace" }));
    clickCanvasAt(200, 150);
    await waitFor(() =>
      expect(screen.getByText(/4 outline points/)).toBeTruthy()
    );
    fireEvent.click(screen.getByRole("button", { name: "Trace outline" }));
    fireEvent.click(screen.getByRole("button", { name: "Undo point" }));
    expect(screen.getByText(/3 outline points/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Auto-trace" }));
    expect(
      screen.queryByRole("button", { name: "Undo auto-trace" })
    ).toBeNull();
    restore();
  });

  it("maps auto-trace points back through the photo downsample", async () => {
    render(<ToolOutlineTrace />);
    const restore = await loadPhotoWithRectangle(2000, 1500, 1024, 768);
    fireEvent.click(screen.getByRole("button", { name: "Auto-trace" }));
    clickCanvasAt(1000, 750, 2000, 1500);
    await waitFor(() =>
      expect(screen.getByText(/4 outline points/)).toBeTruthy()
    );
    const points = storedState().points as { x: number; y: number }[];
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    expect(Math.abs(Math.min(...xs) - 500)).toBeLessThan(2);
    expect(Math.abs(Math.max(...xs) - 1500)).toBeLessThan(2);
    expect(Math.abs(Math.min(...ys) - 375)).toBeLessThan(2);
    expect(Math.abs(Math.max(...ys) - 1125)).toBeLessThan(2);
    restore();
  });
});
