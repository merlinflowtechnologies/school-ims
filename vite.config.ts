// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { Plugin } from "vite";
import {
  resolveConcurrentSnapshotMerge,
  type LiveSyncServerEnvelope,
  type SharedErpSnapshot,
} from "./src/lib/live-sync";

const SYNC_CACHE_FILE = "/tmp/merlinflow-erp-live-sync.json";

function loadInitialEnvelope(): LiveSyncServerEnvelope {
  try {
    if (fs.existsSync(SYNC_CACHE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SYNC_CACHE_FILE, "utf8")) as Partial<LiveSyncServerEnvelope>;
      if (typeof parsed.version === "number") {
        return {
          version: parsed.version,
          resetEpoch: typeof parsed.resetEpoch === "number" ? parsed.resetEpoch : 0,
          updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
          data: parsed.data && typeof parsed.data === "object" ? parsed.data : null,
        };
      }
    }
  } catch {
    // start fresh if temp file is unreadable
  }
  return { version: 0, resetEpoch: 0, updatedAt: new Date().toISOString(), data: null };
}

function persistEnvelope(envelope: LiveSyncServerEnvelope) {
  try {
    fs.writeFileSync(SYNC_CACHE_FILE, JSON.stringify(envelope), "utf8");
  } catch {
    // ignore temp cache write errors
  }
}

function readRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer | string) => {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.end(JSON.stringify(payload));
}

function erpLiveSyncPlugin(): Plugin {
  const globalStore = globalThis as { __MERLIN_LIVE_SYNC__?: LiveSyncServerEnvelope };
  const getStore = () => (globalStore.__MERLIN_LIVE_SYNC__ ??= loadInitialEnvelope());

  const attach = (middlewares: {
    use: (path: string, handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>) => void;
  }) => {
    middlewares.use("/api/erp-sync", async (req, res) => {
      if (req.method === "OPTIONS") {
        sendJson(res, 204, {});
        return;
      }

      const envelope = getStore();

      if (req.method === "GET") {
        const url = new URL(req.url ?? "/", "http://localhost");
        const sinceRaw = url.searchParams.get("since");
        const since = sinceRaw !== null ? Number(sinceRaw) : -1;
        if (Number.isFinite(since) && since >= 0 && since === envelope.version) {
          sendJson(res, 200, {
            version: envelope.version,
            resetEpoch: envelope.resetEpoch,
            updatedAt: envelope.updatedAt,
            data: null,
            unchanged: true,
          });
          return;
        }
        sendJson(res, 200, envelope);
        return;
      }

      if (req.method === "DELETE") {
        const next: LiveSyncServerEnvelope = {
          version: envelope.version + 1,
          resetEpoch: Date.now(),
          updatedAt: new Date().toISOString(),
          data: null,
        };
        globalStore.__MERLIN_LIVE_SYNC__ = next;
        persistEnvelope(next);
        sendJson(res, 200, next);
        return;
      }

      if (req.method === "POST") {
        try {
          const raw = await readRequestBody(req);
          const body = (raw ? JSON.parse(raw) : {}) as {
            baseVersion?: number;
            resetEpoch?: number;
            reset?: boolean;
            data?: SharedErpSnapshot;
          };

          if (body.reset) {
            const next: LiveSyncServerEnvelope = {
              version: envelope.version + 1,
              resetEpoch: Date.now(),
              updatedAt: new Date().toISOString(),
              data: null,
            };
            globalStore.__MERLIN_LIVE_SYNC__ = next;
            persistEnvelope(next);
            sendJson(res, 200, next);
            return;
          }

          if (
            typeof body.resetEpoch === "number" &&
            envelope.resetEpoch > 0 &&
            body.resetEpoch < envelope.resetEpoch
          ) {
            sendJson(res, 200, { ...envelope, staleReset: true });
            return;
          }

          const incomingData = body.data && typeof body.data === "object" ? body.data : {};
          const baseVersion =
            typeof body.baseVersion === "number" ? body.baseVersion : envelope.version;
          const merged = resolveConcurrentSnapshotMerge(
            envelope.data,
            incomingData,
            baseVersion,
            envelope.version,
          );
          const next: LiveSyncServerEnvelope = {
            version: envelope.version + 1,
            resetEpoch: envelope.resetEpoch,
            updatedAt: new Date().toISOString(),
            data: merged,
          };
          globalStore.__MERLIN_LIVE_SYNC__ = next;
          persistEnvelope(next);
          sendJson(res, 200, next);
        } catch {
          sendJson(res, 400, { error: "Invalid sync payload" });
        }
        return;
      }

      sendJson(res, 405, { error: "Method not allowed" });
    });
  };

  return {
    name: "merlinflow-erp-live-sync",
    configureServer(server) {
      attach(server.middlewares);
    },
    configurePreviewServer(server) {
      attach(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [erpLiveSyncPlugin()],
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
