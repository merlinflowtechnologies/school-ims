/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CAPACITOR_SPA?: string | undefined;
}

declare module "qrcode/lib/core/qrcode" {
  import type { QRCode, QRCodeOptions, QRCodeSegment } from "qrcode";

  export function create(text: string | QRCodeSegment[], options?: QRCodeOptions): QRCode;
}
