import type {
  AttendanceBatchMeta,
  DailyAttendanceEntry,
  ExamResult,
  FaMarkEntry,
  ParentMessage,
} from "./erp-types";

/**
 * Subset of ERP state keys shared across browsers / devices on the same LAN server.
 * Session, viewport preset, and local faculty profile preferences intentionally remain device-local
 * so each laptop can stay logged in as Student or Teacher independently.
 */
export const SHARED_SYNC_KEYS = [
  "students",
  "attendance",
  "attendanceBatches",
  "attendanceEditLogs",
  "attendanceEditRequests",
  "busRoutes",
  "receipts",
  "homework",
  "assignmentSubmissions",
  "results",
  "faMarks",
  "timetable",
  "notices",
  "behavior",
  "messages",
  "staff",
  "admissions",
  "permissions",
  "leaves",
  "materials",
  "studyMaterials",
  "libraryBooks",
  "doubts",
  "quizQuestions",
  "quizAttempts",
  "quizzes",
  "facultyQuizAttempts",
  "teacherFeedbacks",
  "grievances",
  "assignments",
  "notifications",
  "studentSettings",
  "lessonPlans",
  "onlineClasses",
  "biometricRecords",
  "salaryRecords",
  "hallTickets",
  "academicCalendar",
  "substitutions",
  "supportTickets",
  "facultySettings",
] as const;

export type SharedSyncKey = (typeof SHARED_SYNC_KEYS)[number];
export type SharedErpSnapshot = Partial<Record<SharedSyncKey, unknown>>;

export interface LiveSyncServerEnvelope {
  version: number;
  resetEpoch: number;
  updatedAt: string;
  data: SharedErpSnapshot | null;
}

const NON_ID_LIST_KEYS = new Set<string>(["permissions"]);

function resolveRecordKey(collectionKey: string, item: unknown): string | null {
  if (!item || typeof item !== "object") return null;
  const rec = item as Record<string, unknown>;

  if (collectionKey === "attendanceBatches") {
    const keyVal = rec["key"];
    return typeof keyVal === "string" && keyVal ? keyVal : null;
  }
  if (collectionKey === "attendance") {
    const att = item as Partial<DailyAttendanceEntry>;
    if (att.id) return att.id;
    return att.studentId && att.date ? `${att.studentId}::${att.date}` : null;
  }
  if (collectionKey === "results") {
    const res = item as Partial<ExamResult>;
    if (res.id) return res.id;
    return res.studentId && res.examCode && res.termGroup
      ? `${res.studentId}::${res.examCode}::${res.termGroup}`
      : null;
  }
  if (collectionKey === "faMarks") {
    const fa = item as Partial<FaMarkEntry>;
    if (fa.id) return fa.id;
    return fa.studentId && fa.subject && fa.term && fa.fa
      ? `${fa.studentId}::${fa.subject}::${fa.term}::${fa.fa}`
      : null;
  }
  const idVal = rec["id"];
  return typeof idVal === "string" && idVal ? idVal : null;
}

function mergeKeyedArrays<T>(
  baseList: T[] | undefined,
  incomingList: T[],
  localList: T[],
  getKey: (item: T) => string | null,
  mergeConflict?: (baseItem: T | undefined, incomingItem: T, localItem: T) => T,
): T[] {
  const baseMap = new Map<string, T>();
  for (const item of baseList ?? []) {
    const k = getKey(item);
    if (k) baseMap.set(k, item);
  }

  const localMap = new Map<string, T>();
  for (const item of localList) {
    const k = getKey(item);
    if (k) localMap.set(k, item);
  }

  const incomingMap = new Map<string, T>();
  for (const item of incomingList) {
    const k = getKey(item);
    if (k) incomingMap.set(k, item);
  }

  const hasBase = Array.isArray(baseList);
  const result: T[] = [];
  const seen = new Set<string>();

  for (const item of incomingList) {
    const k = getKey(item);
    if (!k || seen.has(k)) continue;
    seen.add(k);

    const localItem = localMap.get(k);
    const baseItem = baseMap.get(k);

    if (!localItem) {
      // Newly added by incoming, or deleted on local since base.
      // Only treat as deleted on local if item existed in base unchanged relative to incoming.
      const deletedByLocal =
        hasBase &&
        baseItem !== undefined &&
        JSON.stringify(baseItem) === JSON.stringify(item);
      if (!deletedByLocal) {
        result.push(item);
      }
      continue;
    }

    if (mergeConflict) {
      result.push(mergeConflict(baseItem, item, localItem));
    } else if (hasBase && baseItem !== undefined) {
      const localJson = JSON.stringify(localItem);
      const baseJson = JSON.stringify(baseItem);
      const incomingJson = JSON.stringify(item);
      if (incomingJson === baseJson && localJson !== baseJson) {
        result.push(localItem);
      } else {
        result.push(item);
      }
    } else {
      result.push(item);
    }
  }

  for (const item of localList) {
    const k = getKey(item);
    if (!k || seen.has(k)) continue;
    seen.add(k);

    const baseItem = baseMap.get(k);
    // Keep item present only on local if it wasn't deleted by incoming since base.
    const deletedByIncoming =
      hasBase &&
      baseItem !== undefined &&
      !incomingMap.has(k);
    if (!deletedByIncoming) {
      result.push(item);
    }
  }

  return result;
}

function mergeMessageThreads(
  baseList: ParentMessage[] | undefined,
  incomingList: ParentMessage[],
  localList: ParentMessage[],
): ParentMessage[] {
  return mergeKeyedArrays<ParentMessage>(
    baseList,
    incomingList,
    localList,
    (t) => t.id,
    (baseThread, incThread, locThread) => {
      const mergedMessages = mergeKeyedArrays(
        baseThread?.messages,
        incThread.messages ?? [],
        locThread.messages ?? [],
        (m) => m.id,
      );
      const latest = mergedMessages[mergedMessages.length - 1];
      return {
        ...locThread,
        ...incThread,
        messages: mergedMessages,
        lastMessage: latest ? latest.text : incThread.lastMessage || locThread.lastMessage,
        time: latest ? latest.time : incThread.time || locThread.time,
      };
    },
  );
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "undefined";
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? "null" : stableStringify(item))).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}

export function extractSharedSnapshot<T extends object>(state: T): SharedErpSnapshot {
  const source = state as Record<string, unknown>;
  const snapshot: SharedErpSnapshot = {};
  for (const key of SHARED_SYNC_KEYS) {
    if (key in source && source[key] !== undefined) {
      snapshot[key] = source[key];
    }
  }
  return snapshot;
}

export function hasMeaningfulSharedData(snapshot: SharedErpSnapshot | null | undefined): boolean {
  if (!snapshot) return false;
  const checkArrayKeys: SharedSyncKey[] = [
    "students",
    "staff",
    "leaves",
    "homework",
    "assignments",
    "assignmentSubmissions",
    "attendance",
    "attendanceBatches",
    "results",
    "faMarks",
    "notices",
    "doubts",
    "behavior",
    "messages",
    "studyMaterials",
    "quizzes",
    "facultyQuizAttempts",
    "onlineClasses",
    "lessonPlans",
    "hallTickets",
    "libraryBooks",
    "receipts",
    "teacherFeedbacks",
    "grievances",
    "notifications",
  ];
  return checkArrayKeys.some(
    (k) => Array.isArray(snapshot[k]) && (snapshot[k] as unknown[]).length > 0,
  );
}

/**
 * Reconciles concurrent updates across devices when incoming arrives after a newer local write.
 * Uses 3-way field & record comparison against `base` (last known synced snapshot) when available,
 * and safely merges records + nested message threads across both sides when `base` is null.
 */
export function resolveConcurrentSnapshotMerge(
  base: SharedErpSnapshot | null,
  incoming: SharedErpSnapshot,
  local: SharedErpSnapshot,
): SharedErpSnapshot {
  const merged: SharedErpSnapshot = { ...local };

  for (const key of SHARED_SYNC_KEYS) {
    const incVal = incoming[key];
    const locVal = local[key];
    const baseVal = base ? base[key] : undefined;

    if (incVal === undefined) continue;

    if (base && stableStringify(incVal) === stableStringify(baseVal)) {
      // Only local changed this key since base -> keep local.
      merged[key] = locVal !== undefined ? locVal : incVal;
      continue;
    }
    if (base && stableStringify(locVal) === stableStringify(baseVal)) {
      // Only incoming changed this key since base -> adopt incoming.
      merged[key] = incVal;
      continue;
    }

    if (key === "messages" && Array.isArray(incVal) && Array.isArray(locVal)) {
      merged[key] = mergeMessageThreads(
        Array.isArray(baseVal) ? (baseVal as ParentMessage[]) : undefined,
        incVal as ParentMessage[],
        locVal as ParentMessage[],
      );
      continue;
    }

    if (!NON_ID_LIST_KEYS.has(key) && Array.isArray(incVal) && Array.isArray(locVal)) {
      merged[key] = mergeKeyedArrays(
        Array.isArray(baseVal) ? (baseVal as unknown[]) : undefined,
        incVal as unknown[],
        locVal as unknown[],
        (item) => resolveRecordKey(key, item),
      );
      continue;
    }

    if (
      incVal &&
      locVal &&
      typeof incVal === "object" &&
      typeof locVal === "object" &&
      !Array.isArray(incVal) &&
      !Array.isArray(locVal)
    ) {
      merged[key] = {
        ...(locVal as Record<string, unknown>),
        ...(incVal as Record<string, unknown>),
      };
      continue;
    }

    merged[key] = incVal;
  }

  return merged;
}

export type { AttendanceBatchMeta };
