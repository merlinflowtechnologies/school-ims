import type { DailyAttendanceEntry, StudentTerm } from "./erp-types";

export interface AttendanceSummary {
  present: number;
  absent: number;
  leave: number;
  totalSessions: number;
  daysCount: number;
  percentage: number;
  exactPct: number;
}

export interface ThresholdPlan {
  currentPct: number;
  targetPct: number;
  isOnTrack: boolean;
  sessionsNeeded: number | null;
  daysNeeded: number | null;
  safeMissSessions: number;
  safeMissDays: number;
}

export interface ProjectedAttendance {
  nextPresent: number;
  nextTotal: number;
  projectedPct: number;
  meetsTarget: boolean;
}

export function getAttendanceTermForDate(date: string): StudentTerm {
  const monthPart = Number(date.slice(5, 7));
  if (monthPart >= 6 && monthPart <= 10) return "Term 1";
  return "Term 2";
}

export function summarizeAttendance(records: DailyAttendanceEntry[]): AttendanceSummary {
  let present = 0;
  let absent = 0;
  let leave = 0;

  for (const r of records) {
    if (r.am === "present") present += 1;
    else if (r.am === "absent") absent += 1;
    else leave += 1;

    if (r.pm === "present") present += 1;
    else if (r.pm === "absent") absent += 1;
    else leave += 1;
  }

  const totalSessions = present + absent + leave;
  const exactPct = totalSessions > 0 ? (present / totalSessions) * 100 : 0;

  return {
    present,
    absent,
    leave,
    totalSessions,
    daysCount: records.length,
    percentage: Math.round(exactPct),
    exactPct: Math.round(exactPct * 10) / 10,
  };
}

export function calculateThresholdPlan(
  present: number,
  totalSessions: number,
  targetPct: number,
): ThresholdPlan {
  const clampedTarget = Math.max(50, Math.min(100, Math.round(targetPct)));
  const currentPct = totalSessions > 0 ? Math.round((present / totalSessions) * 1000) / 10 : 100;
  const isOnTrack = totalSessions === 0 || present * 100 >= clampedTarget * totalSessions;

  if (!isOnTrack) {
    if (clampedTarget >= 100) {
      return {
        currentPct,
        targetPct: clampedTarget,
        isOnTrack: false,
        sessionsNeeded: null,
        daysNeeded: null,
        safeMissSessions: 0,
        safeMissDays: 0,
      };
    }

    const deficit = clampedTarget * totalSessions - 100 * present;
    const sessionsNeeded = Math.max(1, Math.ceil(deficit / (100 - clampedTarget)));
    return {
      currentPct,
      targetPct: clampedTarget,
      isOnTrack: false,
      sessionsNeeded,
      daysNeeded: Math.ceil(sessionsNeeded / 2),
      safeMissSessions: 0,
      safeMissDays: 0,
    };
  }

  const surplus = 100 * present - clampedTarget * totalSessions;
  const safeMissSessions =
    totalSessions === 0 ? 0 : Math.max(0, Math.floor(surplus / clampedTarget));

  return {
    currentPct,
    targetPct: clampedTarget,
    isOnTrack: true,
    sessionsNeeded: 0,
    daysNeeded: 0,
    safeMissSessions,
    safeMissDays: Math.floor(safeMissSessions / 2),
  };
}

export function simulateProjectedAttendance(
  present: number,
  totalSessions: number,
  attendDays: number,
  missDays: number,
  targetPct: number,
): ProjectedAttendance {
  const addedPresent = Math.max(0, attendDays) * 2;
  const addedMissed = Math.max(0, missDays) * 2;
  const nextPresent = present + addedPresent;
  const nextTotal = totalSessions + addedPresent + addedMissed;
  const projectedPct = nextTotal > 0 ? Math.round((nextPresent / nextTotal) * 1000) / 10 : 100;
  const meetsTarget = nextTotal === 0 || nextPresent * 100 >= targetPct * nextTotal;

  return {
    nextPresent,
    nextTotal,
    projectedPct,
    meetsTarget,
  };
}
