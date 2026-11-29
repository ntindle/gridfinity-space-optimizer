import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { registerServiceWorker } from "@/registerServiceWorker";

describe("registerServiceWorker", () => {
  const register = vi.fn(() => Promise.resolve({} as ServiceWorkerRegistration));
  const idleCallbacks: Array<() => void> = [];

  beforeEach(() => {
    register.mockClear();
    idleCallbacks.length = 0;
    Object.defineProperty(navigator, "serviceWorker", {
      value: { register },
      configurable: true,
    });
    Object.defineProperty(window, "requestIdleCallback", {
      value: (callback: () => void) => {
        idleCallbacks.push(callback);
        return idleCallbacks.length;
      },
      configurable: true,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, "serviceWorker");
    Reflect.deleteProperty(window, "requestIdleCallback");
    vi.restoreAllMocks();
  });

  it("does not register outside production builds", () => {
    registerServiceWorker(false);
    window.dispatchEvent(new Event("load"));
    expect(register).not.toHaveBeenCalled();
  });

  it("defers registration to idle time after window load in production builds", () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("interactive");
    registerServiceWorker(true);
    expect(register).not.toHaveBeenCalled();
    expect(idleCallbacks).toHaveLength(0);
    window.dispatchEvent(new Event("load"));
    expect(register).not.toHaveBeenCalled();
    expect(idleCallbacks).toHaveLength(1);
    window.dispatchEvent(new Event("load"));
    expect(idleCallbacks).toHaveLength(1);
    idleCallbacks[0]();
    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith("/sw.js");
  });

  it("swallows a failed registration instead of surfacing an unhandled rejection", async () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("complete");
    register.mockRejectedValueOnce(new Error("registration denied"));
    registerServiceWorker(true);
    expect(idleCallbacks).toHaveLength(1);
    idleCallbacks[0]();
    await Promise.resolve();
    await Promise.resolve();
    expect(register).toHaveBeenCalledTimes(1);
  });

  it("defaults to the build mode and stays inert in non-production builds", () => {
    registerServiceWorker();
    window.dispatchEvent(new Event("load"));
    expect(idleCallbacks).toHaveLength(0);
    expect(register).not.toHaveBeenCalled();
  });

  it("defers registration to idle time when the document is already loaded", () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("complete");
    registerServiceWorker(true);
    expect(register).not.toHaveBeenCalled();
    expect(idleCallbacks).toHaveLength(1);
    idleCallbacks[0]();
    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith("/sw.js");
  });

  it("falls back to a timer when requestIdleCallback is unavailable", () => {
    const timers: Array<() => void> = [];
    Object.defineProperty(window, "requestIdleCallback", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    vi.spyOn(window, "setTimeout").mockImplementation(((
      callback: () => void,
    ) => {
      timers.push(callback);
      return timers.length;
    }) as typeof window.setTimeout);
    vi.spyOn(document, "readyState", "get").mockReturnValue("interactive");
    registerServiceWorker(true);
    expect(timers).toHaveLength(0);
    window.dispatchEvent(new Event("load"));
    expect(register).not.toHaveBeenCalled();
    expect(timers).toHaveLength(1);
    timers[0]();
    expect(register).toHaveBeenCalledTimes(1);
  });

  it("stays inert when service workers are unsupported", () => {
    Reflect.deleteProperty(navigator, "serviceWorker");
    expect(() => registerServiceWorker(true)).not.toThrow();
    window.dispatchEvent(new Event("load"));
    expect(register).not.toHaveBeenCalled();
  });
});
