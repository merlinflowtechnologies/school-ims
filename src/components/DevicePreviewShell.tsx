import { useEffect, useRef, useState, type ReactNode } from "react";
import { Monitor, RotateCw, Smartphone } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { useErp, type ViewportPreset } from "@/lib/erp-store";
import { cn } from "@/lib/utils";

const VIEWPORT_OPTIONS: { id: ViewportPreset; label: string; isDesktop?: boolean }[] = [
  { id: "android", label: "Android (332×600)" },
  { id: "phone", label: "Phone (356×650)" },
  { id: "desktop", label: "Desktop Web", isDesktop: true },
];

function isNativeCapacitorRuntime(): boolean {
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

/**
 * Wraps the app in a Capacitor-style Mobile APK viewport switcher and phone
 * frame on desktop screens while leaving native mobile screens full-bleed.
 */
export function DevicePreviewShell({ children }: { children: ReactNode }) {
  const { viewport, setViewport } = useErp();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isNativeApp, setIsNativeApp] = useState(false);
  const isMobilePreview = viewport !== "desktop";

  useEffect(() => {
    setIsNativeApp(isNativeCapacitorRuntime());
  }, []);

  if (isNativeApp) {
    return (
      <>
        {children}
        <Toaster position="top-center" richColors />
      </>
    );
  }

  const handleReset = () => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    window.location.reload();
  };

  return (
    <div className="preview-stage" data-viewport={viewport}>
      <div className="preview-toolbar" data-viewport={viewport}>
        <div className="preview-toolbar-left">
          <span className="preview-badge" data-viewport={viewport}>
            {isMobilePreview ? (
              <Smartphone className="h-3.5 w-3.5" />
            ) : (
              <Monitor className="h-3.5 w-3.5" />
            )}
            <span>{isMobilePreview ? "Mobile APK View" : "Desktop Web View"}</span>
          </span>
          <span className="preview-subtitle">
            {isMobilePreview ? "Capacitor Play Store Viewport" : "Responsive Web Viewport"}
          </span>
        </div>

        <div className="preview-toolbar-right" role="group" aria-label="Viewport mode">
          {VIEWPORT_OPTIONS.map((opt) => {
            const active = viewport === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setViewport(opt.id)}
                className={cn("preview-preset-btn", active && "is-active")}
              >
                {opt.isDesktop && <Monitor className="h-3.5 w-3.5" />}
                <span>{opt.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reload viewport"
            title="Reload viewport"
            className="preview-reload-btn"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="preview-canvas" data-viewport={viewport}>
        <div className="phone-bezel" data-viewport={viewport}>
          <div className="phone-screen" data-viewport={viewport}>
            <div ref={scrollRef} className="phone-scroll" data-viewport={viewport}>
              {children}
            </div>
            <Toaster position="top-center" richColors />
          </div>
        </div>
      </div>
    </div>
  );
}
