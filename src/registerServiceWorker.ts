export function registerServiceWorker(isProd: boolean = import.meta.env.PROD): void {
  if (!isProd) {
    return;
  }
  if (!("serviceWorker" in navigator)) {
    return;
  }
  const register = (): void => {
    void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  };
  const defer = (): void => {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(register, { timeout: 5000 });
    } else {
      window.setTimeout(register, 1000);
    }
  };
  if (document.readyState === "complete") {
    defer();
    return;
  }
  const onLoad = (): void => {
    window.removeEventListener("load", onLoad);
    defer();
  };
  window.addEventListener("load", onLoad);
}
