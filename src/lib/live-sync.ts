export const SHARED_SYNC_KEYS = [
  "students",
  "staff",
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

const ARRAY_ID_MERGE_KEYS: readonly { key: SharedSyncKey; idField: string }[] = [
  { key: "students", idField: "id" },
  { key: "staff", idField: "id" },
  { key: "leaves", idField: "id" },
  { key: "notices", idField: "id" },
  { key: "homework", idField: "id" },
  { key: "assignmentSubmissions", idField: "id" },
  { key: "doubts", idField: "id" },
  { key: "notifications", idField: "id" },
  { key: "messages", idField: "id" },
  { key: "quizzes", idField: "id" },
  { key: "facultyQuizAttempts", idField: "id" },
  { key: "quizAttempts", idField: "id" },
  { key: "hallTickets", idField: "id" },
  { key: "results", idField: "id" },
  { key: "faMarks", idField: "id" },
  { key: "attendanceBatches", idField: "key" },
  { key: "attendanceEditLogs", idField: "id" },
  { key: "attendanceEditRequests", idField: "id" },
  { key: "behavior", idField: "id" },
  { key: "receipts", idField: "id" },
  { key: "materials", idField: "id" },
  { key: "studyMaterials", idField: "id" },
  { key: "libraryBooks", idField: "id" },
  { key: "assignments", idField: "id" },
  { key: "teacherFeedbacks", idField: "id" },
  { key: "grievances", idField: "id" },
  { key: "lessonPlans", idField: "id" },
  { key: "onlineClasses", idField: "id" },
  { key: "biometricRecords", idField: "id" },
  { key: "salaryRecords", idField: "id" },
  { key: "academicCalendar", idField: "id" },
  { key: "substitutions", idField: "id" },
  { key: "supportTickets", idField: "id" },
];

export function extractSharedSnapshot<T extends object>(state: T): SharedErpSnapshot {
  const source = state as Record<string, unknown>;
  const out: SharedErpSnapshot = {};
  for (const key of SHARED_SYNC_KEYS) {
    if (key in source) {
      out[key] = source[key];
    }
  }
  return out;
}

function mergeArrayByIdField(
  incoming: unknown,
  existing: unknown,
  idField: string,
): unknown[] | undefined {
  if (!Array.isArray(incoming) && !Array.isArray(existing)) return undefined;
  const incArr = Array.isArray(incoming) ? incoming : [];
  const extArr = Array.isArray(existing) ? existing : [];
  const seen = new Set<unknown>();
  const result: unknown[] = [];

  for (const item of incArr) {
    if (item && typeof item === "object" && idField in item) {
      seen.add((item as Record<string, unknown>)[idField]);
    }
    result.push(item);
  }
  for (const item of extArr) {
    if (item && typeof item === "object" && idField in item) {
      const idVal = (item as Record<string, unknown>)[idField];
      if (!seen.has(idVal)) {
        seen.add(idVal);
        result.push(item);
      }
    }
  }
  return result;
}

/**
 * Resolves a client sync write against the current server snapshot.
 * If the client already knew the latest server version, its state is authoritative
 * (preserving edits/deletions); if another device wrote concurrently first,
 * records are unioned by ID so neither laptop loses newly created profiles/entries.
 */
export function resolveConcurrentSnapshotMerge(
  serverData: SharedErpSnapshot | null,
  incomingData: SharedErpSnapshot,
  baseVersion: number,
  serverVersion: number,
): SharedErpSnapshot {
  if (!serverData || baseVersion >= serverVersion) {
    return incomingData;
  }
  const merged: SharedErpSnapshot = { ...serverData, ...incomingData };
  for (const { key, idField } of ARRAY_ID_MERGE_KEYS) {
    const combined = mergeArrayByIdField(incomingData[key], serverData[key], idField);
    if (combined) {
      merged[key] = combined;
    }
  }
  return merged;
}
