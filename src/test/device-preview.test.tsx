import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DevicePreviewShell } from "@/components/DevicePreviewShell";
import { ErpProvider } from "@/lib/erp-store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("DevicePreviewShell", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-view-mode");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("defaults to Phone (390x844) and switches between Android, Phone, and Desktop Web", () => {
    act(() => {
      root.render(
        <ErpProvider>
          <DevicePreviewShell>
            <div>App Content</div>
          </DevicePreviewShell>
        </ErpProvider>,
      );
    });

    const buttons = Array.from(container.querySelectorAll("button"));
    const androidBtn = buttons.find((b) => b.textContent?.includes("Android"));
    const phoneBtn = buttons.find((b) => b.textContent?.includes("Phone"));
    const desktopBtn = buttons.find((b) => b.textContent?.includes("Desktop Web"));

    expect(phoneBtn).toHaveAttribute("aria-pressed", "true");
    expect(androidBtn).toHaveAttribute("aria-pressed", "false");
    expect(desktopBtn).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement).toHaveAttribute("data-view-mode", "mobile");
    expect(container.textContent).toContain("Mobile APK View");
    expect(container.textContent).toContain("App Content");

    act(() => {
      androidBtn?.click();
    });

    expect(androidBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement).toHaveAttribute("data-view-mode", "mobile");
    expect(window.localStorage.getItem("merlinflow_viewport_v1")).toBe("android");

    act(() => {
      desktopBtn?.click();
    });

    expect(desktopBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement).toHaveAttribute("data-view-mode", "desktop");
    expect(container.textContent).toContain("Desktop Web View");
    expect(window.localStorage.getItem("merlinflow_viewport_v1")).toBe("desktop");

    act(() => {
      phoneBtn?.click();
    });

    expect(phoneBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement).toHaveAttribute("data-view-mode", "mobile");
    expect(window.localStorage.getItem("merlinflow_viewport_v1")).toBe("phone");
  });

  it("restores saved viewport preset from localStorage", () => {
    window.localStorage.setItem("merlinflow_viewport_v1", "desktop");

    act(() => {
      root.render(
        <ErpProvider>
          <DevicePreviewShell>
            <div>App Content</div>
          </DevicePreviewShell>
        </ErpProvider>,
      );
    });

    const buttons = Array.from(container.querySelectorAll("button"));
    const desktopBtn = buttons.find((b) => b.textContent?.includes("Desktop Web"));

    expect(desktopBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement).toHaveAttribute("data-view-mode", "desktop");
  });
});
