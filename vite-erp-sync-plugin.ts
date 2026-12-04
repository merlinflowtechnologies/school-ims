import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import type { Plugin } from "vite";
import {
  resolveConcurrentSnapshotMerge,
  stableStringify,
  type LiveSyncServerEnvelope,
  type SharedErpSnapshot,
} from "./src/lib/live-sync";

export const DEFAULT_SYNC_CACHE_FILE = "/tmp/merlinflow-erp-live-sync.json";
const MAX_VERSION_HISTORY = 30;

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

function parseEnvelope(raw: string): LiveSyncServerEnvelope | null {
  try {
    const parsed = JSON.parse(raw) as Partial<LiveSyncServerEnvelope>;
    if (typeof parsed.version !== "number") return null;
    return {
      version: parsed.version,
      resetEpoch: typeof parsed.resetEpoch === "number" ? parsed.resetEpoch : 0,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
      data:
        parsed.data && typeof parsed.data === "object"
          ? (parsed.data as SharedErpSnapshot)
          : null,
    };
  } catch {
    return null;
  }
}

export function createErpSyncMiddleware(cacheFile = DEFAULT_SYNC_CACHE_FILE) {
  let store: LiveSyncServerEnvelope = {
    version: 0,
    resetEpoch: 0,
    updatedAt: new Date().toISOString(),
    data: null,
  };
  let lastLoadedRaw = "";
  let lastDiskMtimeMs = -1;
  let lastDiskSize = -1;
  const versionHistory = new Map<number, SharedErpSnapshot>();
  const sseClients = new Set<ServerResponse>();

  const recordHistory = (envelope: LiveSyncServerEnvelope) => {
    if (!envelope.data) return;
    versionHistory.set(envelope.version, envelope.data);
    if (versionHistory.size > MAX_VERSION_HISTORY) {
      const oldestKey = versionHistory.keys().next().value;
      if (oldestKey !== undefined) versionHistory.delete(oldestKey);
    }
  };

  const broadcastSse = (envelope: LiveSyncServerEnvelope) => {
    if (sseClients.size === 0) return;
    const payload = `event: sync\ndata: ${JSON.stringify(envelope)}\n\n`;
    for (const client of Array.from(sseClients)) {
      if (client.writableEnded || client.destroyed) {
        sseClients.delete(client);
        continue;
      }
      try {
        client.write(payload);
      } catch {
        sseClients.delete(client);
      }
    }
  };

  /**
   * Reloads cache file from disk whenever another process (e.g. second Vite port) writes to it,
   * keeping all local server ports consistent and pushing updates to active SSE clients.
   */
  const syncFromDisk = (): LiveSyncServerEnvelope => {
    try {
      if (!fs.existsSync(cacheFile)) return store;
      const stat = fs.statSync(cacheFile);
      if (
        stat.mtimeMs === lastDiskMtimeMs &&
        stat.size === lastDiskSize &&
        lastLoadedRaw !== ""
      ) {
        return store;
      }
      const raw = fs.readFileSync(cacheFile, "utf8");
      lastDiskMtimeMs = stat.mtimeMs;
      lastDiskSize = stat.size;
      if (!raw || raw === lastLoadedRaw) return store;
      const parsed = parseEnvelope(raw);
      if (!parsed) return store;

      const diskChanged =
        parsed.version !== store.version ||
        parsed.resetEpoch !== store.resetEpoch ||
        raw !== lastLoadedRaw;

      if (diskChanged) {
        if (parsed.resetEpoch > store.resetEpoch) {
          versionHistory.clear();
        }
        store = parsed;
        lastLoadedRaw = raw;
        recordHistory(store);
        broadcastSse(store);
      }
    } catch {
      // ignore transient atomic rename read race
    }
    return store;
  };

  const persistEnvelope = (envelope: LiveSyncServerEnvelope) => {
    const serialized = JSON.stringify(envelope);
    store = envelope;
    lastLoadedRaw = serialized;
    recordHistory(envelope);

    try {
      const dir = path.dirname(cacheFile);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmpFile = `${cacheFile}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpFile, serialized, "utf8");
      fs.renameSync(tmpFile, cacheFile);
      const stat = fs.statSync(cacheFile);
      lastDiskMtimeMs = stat.mtimeMs;
      lastDiskSize = stat.size;
    } catch {
      try {
        fs.writeFileSync(cacheFile, serialized, "utf8");
        const stat = fs.statSync(cacheFile);
        lastDiskMtimeMs = stat.mtimeMs;
        lastDiskSize = stat.size;
      } catch {
        // ignore temp cache write errors
      }
    }
    broadcastSse(envelope);
  };

  syncFromDisk();

  return async (req: IncomingMessage, res: ServerResponse) => {
    if (req.method === "OPTIONS") {
      sendJson(res, 204, {});
      return;
    }

    const url = new URL(req.url ?? "/", "http://localhost");
    const envelope = syncFromDisk();

    if (req.method === "GET" && url.pathname.endsWith("/stream")) {
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.flushHeaders?.();

      sseClients.add(res);
      res.write(`event: sync\ndata: ${JSON.stringify(envelope)}\n\n`);

      let tickCount = 0;
      const heartbeat = setInterval(() => {
        if (res.writableEnded || res.destroyed) {
          clearInterval(heartbeat);
          sseClients.delete(res);
          return;
        }
        syncFromDisk();
        tickCount += 1;
        if (tickCount % 30 === 0) {
          try {
            res.write(": ping\n\n");
          } catch {
            clearInterval(heartbeat);
            sseClients.delete(res);
          }
        }
      }, 400);

      req.on("close", () => {
        clearInterval(heartbeat);
        sseClients.delete(res);
      });
      return;
    }

    if (req.method === "GET") {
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
      versionHistory.clear();
      const next: LiveSyncServerEnvelope = {
        version: envelope.version + 1,
        resetEpoch: Date.now(),
        updatedAt: new Date().toISOString(),
        data: null,
      };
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
          versionHistory.clear();
          const next: LiveSyncServerEnvelope = {
            version: envelope.version + 1,
            resetEpoch: Date.now(),
            updatedAt: new Date().toISOString(),
            data: null,
          };
          persistEnvelope(next);
          sendJson(res, 200, next);
          return;
        }

        // Only reject stale pushes from a client that explicitly knew an older non-zero reset epoch.
        if (
          typeof body.resetEpoch === "number" &&
          body.resetEpoch > 0 &&
          envelope.resetEpoch > 0 &&
          body.resetEpoch < envelope.resetEpoch
        ) {
          sendJson(res, 200, { ...envelope, staleReset: true });
          return;
        }

        const incomingData = body.data && typeof body.data === "object" ? body.data : {};
        const baseVersion =
          typeof body.baseVersion === "number" ? body.baseVersion : envelope.version;

        let merged: SharedErpSnapshot;
        if (!envelope.data) {
          merged = incomingData;
        } else if (baseVersion === envelope.version) {
          const baseSnapshot = versionHistory.get(baseVersion) ?? envelope.data;
          merged = resolveConcurrentSnapshotMerge(
            baseSnapshot,
            incomingData,
            envelope.data,
          );
        } else {
          const baseSnapshot =
            baseVersion > 0 ? (versionHistory.get(baseVersion) ?? null) : null;
          merged = resolveConcurrentSnapshotMerge(
            baseSnapshot,
            incomingData,
            envelope.data,
          );
        }

        if (envelope.data && stableStringify(merged) === stableStringify(envelope.data)) {
          sendJson(res, 200, envelope);
          return;
        }

        const next: LiveSyncServerEnvelope = {
          version: envelope.version + 1,
          resetEpoch: envelope.resetEpoch,
          updatedAt: new Date().toISOString(),
          data: merged,
        };
        persistEnvelope(next);
        sendJson(res, 200, next);
      } catch {
        sendJson(res, 400, { error: "Invalid sync payload" });
      }
      return;
    }

    sendJson(res, 405, { error: "Method not allowed" });
  };
}

export function erpLiveSyncPlugin(cacheFile = DEFAULT_SYNC_CACHE_FILE): Plugin {
  const globalHandlers = globalThis as {
    __MERLIN_SYNC_HANDLER__?: ReturnType<typeof createErpSyncMiddleware>;
  };

  const attach = (middlewares: {
    use: (
      path: string,
      handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>,
    ) => void;
  }) => {
    const handler = (globalHandlers.__MERLIN_SYNC_HANDLER__ ??=
      createErpSyncMiddleware(cacheFile));
    middlewares.use("/api/erp-sync", handler);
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
