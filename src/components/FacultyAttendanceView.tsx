import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CheckCircle2, Clock, Lock, Pencil, Send, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  formatAttendanceDateLabel,
  getAttendanceBatchKey,
  getCurrentMonthKey,
  getDaysBeforeToday,
  getLocalTodayIso,
  MAX_ATTENDANCE_EDIT_DAYS,
} from "@/lib/erp-seed";
import { MONTHLY_ATTENDANCE_EDIT_LIMIT, useErp } from "@/lib/erp-store";
import type { AttendanceSession, AttendanceStatus } from "@/lib/erp-types";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

export function FacultyAttendanceView() {
  const {
    session,
    facultyProfile,
    students,
    attendance,
    attendanceBatches,
    attendanceEditLogs,
    attendanceEditRequests,
    saveAttendanceBatch,
    requestAttendanceEdit,
  } = useErp();

  const todayIso = getLocalTodayIso();

  const classOptions = useMemo(() => {
    const unique = Array.from(new Set(students.map((s) => s.className)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [students]);

  const [selectedClass, setSelectedClass] = useState<string>(() =>
    classOptions.includes("Class X - A") ? "Class X - A" : (classOptions[0] ?? "Class X - A"),
  );
  const [attDate, setAttDate] = useState(todayIso);
  const [attSession, setAttSession] = useState<AttendanceSession>("AM");
  const [isEditing, setIsEditing] = useState(false);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestReason, setRequestReason] = useState("");
  const [attDraft, setAttDraft] = useState<Record<string, AttendanceStatus>>({});

  const classStudents = useMemo(
    () => students.filter((s) => s.className === selectedClass).sort((a, b) => a.rollNo - b.rollNo),
    [students, selectedClass],
  );

  const daysBefore = getDaysBeforeToday(attDate, todayIso);
  const isFutureDate = daysBefore < 0;
  const isWithinEditWindow = daysBefore >= 0 && daysBefore <= MAX_ATTENDANCE_EDIT_DAYS;

  const batchKey = getAttendanceBatchKey(selectedClass, attDate, attSession);
  const existingBatch = attendanceBatches.find((b) => b.key === batchKey);

  const facultyId = session?.userId ?? facultyProfile.empId;
  const currentMonthKey = getCurrentMonthKey();
  const monthlyEditsUsed = attendanceEditLogs.filter(
    (l) => l.facultyId === facultyId && l.monthKey === currentMonthKey,
  ).length;
  const editsRemaining = Math.max(0, MONTHLY_ATTENDANCE_EDIT_LIMIT - monthlyEditsUsed);

  const batchRequests = attendanceEditRequests.filter(
    (r) => r.batchKey === batchKey && r.facultyId === facultyId,
  );
  const approvedRequest = batchRequests.find((r) => r.status === "approved");
  const pendingRequest = batchRequests.find((r) => r.status === "pending");

  const myRequests = attendanceEditRequests.filter(
    (r) => r.facultyId === facultyId && r.monthKey === currentMonthKey,
  );

  // Sync draft from saved records whenever class, date, or session changes.
  useEffect(() => {
    const nextDraft: Record<string, AttendanceStatus> = {};
    for (const stu of classStudents) {
      const rec = attendance.find((a) => a.studentId === stu.id && a.date === attDate);
      nextDraft[stu.id] = rec ? (attSession === "AM" ? rec.am : rec.pm) : "present";
    }
    setAttDraft(nextDraft);
  }, [classStudents, attendance, attDate, attSession]);

  const canModifyStatuses =
    !isFutureDate &&
    ((!existingBatch && isWithinEditWindow) || (Boolean(existingBatch) && isEditing));
  const canStartDirectEdit =
    Boolean(existingBatch) &&
    ((isWithinEditWindow && editsRemaining > 0) || Boolean(approvedRequest));
  const needsAdminRequest =
    Boolean(existingBatch) && isWithinEditWindow && editsRemaining === 0 && !approvedRequest;

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    for (const stu of classStudents) {
      const st = attDraft[stu.id] ?? "present";
      if (st === "present") present += 1;
      else if (st === "absent") absent += 1;
      else leave += 1;
    }
    return { present, absent, leave };
  }, [classStudents, attDraft]);

  const handleSelectChange = (
    nextClass: string,
    nextDate: string,
    nextSession: AttendanceSession,
  ) => {
    if (nextDate > todayIso) {
      toast.error("Future dates cannot be selected");
      return;
    }
    setSelectedClass(nextClass);
    setAttDate(nextDate);
    setAttSession(nextSession);
    setIsEditing(false);
    setShowRequestForm(false);
  };

  const handleUploadOrReupload = () => {
    if (classStudents.length === 0) {
      toast.error("No students found in this class");
      return;
    }
    const result = saveAttendanceBatch(attDate, attSession, attDraft, selectedClass);
    if (!result.ok) {
      toast.error(result.reason ?? "Cannot update attendance for this date.");
      setIsEditing(false);
      return;
    }
    setIsEditing(false);
    setShowRequestForm(false);
    if (result.mode === "uploaded") {
      toast.success(`Uploaded ${attSession} attendance for ${selectedClass}`);
    } else if (result.usedAdminApproval) {
      toast.success(
        `Reuploaded ${attSession} attendance for ${selectedClass} using Admin approval`,
      );
    } else {
      toast.success(
        `Reuploaded ${attSession} attendance (${result.editsUsed}/${MONTHLY_ATTENDANCE_EDIT_LIMIT} monthly edits used)`,
      );
    }
  };

  const handleSendAdminRequest = (e: FormEvent) => {
    e.preventDefault();
    const created = requestAttendanceEdit({
      className: selectedClass,
      date: attDate,
      session: attSession,
      reason: requestReason,
    });
    if (!created) {
      toast.info("An edit request for this class, date, and session is already pending.");
      return;
    }
    setRequestReason("");
    setShowRequestForm(false);
    toast.success(`Bulk edit request for ${selectedClass} (${attSession}) sent to Admin`);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4">
        {/* Header + Monthly Edit Quota Pill */}
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div>
            <h2 className="font-display text-lg font-bold">AM / PM Student Attendance</h2>
            <p className="text-xs text-muted-foreground">
              Select class & date to view history or mark attendance (editable up to{" "}
              {MAX_ATTENDANCE_EDIT_DAYS} days before today)
            </p>
          </div>
          <div
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold",
              editsRemaining === 0
                ? "bg-destructive/10 text-destructive"
                : editsRemaining === 1
                  ? "bg-kpi-peach text-status-leave"
                  : "bg-kpi-mint text-status-present",
            )}
          >
            <Pencil className="h-3 w-3" />
            <span>
              Monthly Edits: {monthlyEditsUsed}/{MONTHLY_ATTENDANCE_EDIT_LIMIT}
            </span>
          </div>
        </div>

        {/* Class & Date Filters (max today, no future dates) */}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="att-class" className="text-xs font-semibold">
              Select Class
            </Label>
            <select
              id="att-class"
              value={selectedClass}
              onChange={(e) => handleSelectChange(e.target.value, attDate, attSession)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-semibold"
            >
              {classOptions.map((cls) => {
                const count = students.filter((s) => s.className === cls).length;
                return (
                  <option key={cls} value={cls}>
                    {cls} ({count} {count === 1 ? "student" : "students"})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="att-date" className="text-xs font-semibold">
              Select Date (Up to Today)
            </Label>
            <Input
              id="att-date"
              type="date"
              max={todayIso}
              value={attDate}
              onChange={(e) => {
                if (e.target.value) {
                  handleSelectChange(selectedClass, e.target.value, attSession);
                }
              }}
              className="h-10 rounded-xl font-semibold"
            />
          </div>
        </div>

        {/* Date Status + AM/PM Session Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-secondary/60 p-3">
          <div className="text-xs font-medium text-foreground">
            <span className="font-bold">{formatAttendanceDateLabel(attDate)}</span>
            <span className="text-muted-foreground">
              {daysBefore === 0
                ? " • Today"
                : daysBefore === 1
                  ? " • Yesterday"
                  : ` • ${daysBefore} days ago`}
            </span>
          </div>

          <div className="flex rounded-full bg-background p-1 border border-border">
            {(["AM", "PM"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => handleSelectChange(selectedClass, attDate, s)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-bold transition-colors",
                  attSession === s ? "bg-primary text-primary-foreground" : "text-muted-foreground",
                )}
              >
                {s === "AM" ? "Morning (AM)" : "Afternoon (PM)"}
              </button>
            ))}
          </div>
        </div>

        {/* Batch Status + Summary Counts */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold">
            {existingBatch ? (
              isEditing ? (
                <>
                  <Pencil className="h-3.5 w-3.5 text-primary" />
                  <span className="text-primary">Bulk Edit Mode • Ready to Reupload</span>
                </>
              ) : !isWithinEditWindow && !approvedRequest ? (
                <>
                  <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-muted-foreground">
                    View Only (editable up to {MAX_ATTENDANCE_EDIT_DAYS} days before)
                  </span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5 text-status-present" />
                  <span className="text-status-present">
                    Uploaded
                    {existingBatch.editCount > 0 ? ` • Edited ${existingBatch.editCount}×` : ""}
                  </span>
                </>
              )
            ) : isWithinEditWindow ? (
              <>
                <Upload className="h-3.5 w-3.5 text-primary" />
                <span className="text-foreground">New Date • Not Uploaded Yet</span>
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">
                  No Attendance Uploaded (past {MAX_ATTENDANCE_EDIT_DAYS}-day window)
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 font-semibold">
            <span className="text-status-present">P: {counts.present}</span>
            <span className="text-status-absent">A: {counts.absent}</span>
            <span className="text-status-leave">L: {counts.leave}</span>
          </div>
        </div>

        {/* Student Roll List */}
        <div className="divide-y divide-border rounded-xl border border-border">
          {classStudents.map((stu) => {
            const current = attDraft[stu.id] ?? "present";
            return (
              <div
                key={stu.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3"
              >
                <div>
                  <p className="text-sm font-semibold">
                    {stu.rollNo}. {stu.name}
                  </p>
                  <p className="text-xs text-muted-foreground">Adm: {stu.admissionNo}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(["present", "absent", "leave"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={!canModifyStatuses}
                      onClick={() => setAttDraft((prev) => ({ ...prev, [stu.id]: st }))}
                      className={cn(
                        "rounded-lg px-2.5 py-1.5 text-xs font-semibold capitalize transition-colors",
                        !canModifyStatuses && "cursor-not-allowed opacity-75",
                        current === st
                          ? st === "present"
                            ? "bg-status-present text-primary-foreground"
                            : st === "absent"
                              ? "bg-status-absent text-destructive-foreground"
                              : "bg-status-leave text-brand-gold-foreground"
                          : "bg-secondary text-muted-foreground",
                      )}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* New Upload Actions (within 3 days) */}
        {!existingBatch && isWithinEditWindow && (
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setAttDraft(
                  Object.fromEntries(
                    classStudents.map((s) => [s.id, "present" as AttendanceStatus]),
                  ),
                );
                toast.info("Marked all students Present");
              }}
              className="h-auto min-h-11 whitespace-normal rounded-xl py-2.5 text-center font-semibold"
            >
              Mark All Present
            </Button>
            <Button
              type="button"
              onClick={handleUploadOrReupload}
              className="h-auto min-h-11 whitespace-normal rounded-xl py-2.5 text-center font-semibold"
            >
              <Upload className="mr-1.5 h-4 w-4 shrink-0" />
              Upload {attSession} Attendance
            </Button>
          </div>
        )}

        {/* Active Bulk Edit Mode Actions */}
        {existingBatch && isEditing && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsEditing(false);
                  const resetDraft: Record<string, AttendanceStatus> = {};
                  for (const stu of classStudents) {
                    const rec = attendance.find(
                      (a) => a.studentId === stu.id && a.date === attDate,
                    );
                    resetDraft[stu.id] = rec ? (attSession === "AM" ? rec.am : rec.pm) : "present";
                  }
                  setAttDraft(resetDraft);
                }}
                className="h-auto min-h-11 whitespace-normal rounded-xl py-2.5 text-center font-semibold"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setAttDraft(
                    Object.fromEntries(
                      classStudents.map((s) => [s.id, "present" as AttendanceStatus]),
                    ),
                  );
                  toast.info("Marked all students Present");
                }}
                className="h-auto min-h-11 whitespace-normal rounded-xl py-2.5 text-center font-semibold"
              >
                Mark All Present
              </Button>
            </div>
            <Button
              type="button"
              onClick={handleUploadOrReupload}
              className="h-auto min-h-11 w-full whitespace-normal rounded-xl py-2.5 text-center font-semibold"
            >
              <Upload className="mr-1.5 h-4 w-4 shrink-0" />
              Reupload {attSession} Attendance
            </Button>
          </div>
        )}

        {/* Uploaded within 3 days & edits remaining (or Admin Approved) */}
        {existingBatch && !isEditing && canStartDirectEdit && (
          <div className="space-y-2">
            {approvedRequest && (
              <div className="flex items-center gap-2 rounded-xl bg-kpi-mint px-3.5 py-2 text-xs font-semibold text-status-present">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Admin approved bulk edit access for {selectedClass} ({attSession}) — tap below to
                  edit & reupload.
                </span>
              </div>
            )}
            <Button
              type="button"
              onClick={() => {
                setIsEditing(true);
                setShowRequestForm(false);
              }}
              className="h-auto min-h-11 w-full whitespace-normal rounded-xl py-2.5 text-center font-semibold"
            >
              <Pencil className="mr-1.5 h-4 w-4 shrink-0" />
              {approvedRequest
                ? "Edit Attendance (Admin Approved)"
                : `Edit Attendance (${editsRemaining}/${MONTHLY_ATTENDANCE_EDIT_LIMIT} left)`}
            </Button>
          </div>
        )}

        {/* Exceeded 3 monthly edits: clean wrapping button, request form hidden until clicked */}
        {needsAdminRequest && !isEditing && !showRequestForm && !pendingRequest && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowRequestForm(true)}
            className="h-auto min-h-11 w-full whitespace-normal rounded-xl border-destructive/40 px-4 py-2.5 text-center leading-snug font-semibold text-destructive hover:bg-destructive/5"
          >
            <Send className="mr-1.5 h-4 w-4 shrink-0" />
            <span>Request Admin Edit Access (3/3 Used)</span>
          </Button>
        )}

        {needsAdminRequest && pendingRequest && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-kpi-peach px-3.5 py-2.5 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-status-leave">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              Bulk Edit Request Pending Admin Approval
            </span>
            <span className="text-muted-foreground">{pendingRequest.requestedAt}</span>
          </div>
        )}

        {/* Bulk Admin Request Form: ONLY visible after faculty taps Request Admin Edit Access */}
        {needsAdminRequest && showRequestForm && !pendingRequest && (
          <form
            onSubmit={handleSendAdminRequest}
            className="rounded-xl border border-border bg-secondary/40 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold">Request Bulk Edit Access</p>
              <button
                type="button"
                onClick={() => setShowRequestForm(false)}
                className="text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Close
              </button>
            </div>

            <p className="text-xs text-muted-foreground">
              {selectedClass} • {formatAttendanceDateLabel(attDate)} ({attSession})
            </p>

            <div className="space-y-1">
              <Label htmlFor="edit-req-reason" className="text-xs font-semibold">
                Reason for Admin Approval
              </Label>
              <Input
                id="edit-req-reason"
                value={requestReason}
                onChange={(e) => setRequestReason(e.target.value)}
                placeholder="e.g. Need to update class attendance after assembly"
                required
              />
            </div>

            <Button
              type="submit"
              variant="destructive"
              className="h-auto min-h-10 w-full whitespace-normal rounded-xl py-2 text-center font-semibold"
            >
              <Send className="mr-1.5 h-3.5 w-3.5 shrink-0" />
              Send Request to Admin
            </Button>
          </form>
        )}
      </div>

      {/* Only show Faculty's sent edit requests when requests exist */}
      {myRequests.length > 0 && (
        <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-2.5">
          <h3 className="font-display text-base font-bold">
            My Sent Edit Requests ({myRequests.length})
          </h3>
          <div className="space-y-2">
            {myRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm">
                    {req.className} ({req.session}) • {formatAttendanceDateLabel(req.date)}
                  </p>
                  <p className="text-muted-foreground">{req.reason}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize",
                      req.status === "approved"
                        ? "bg-kpi-mint text-status-present"
                        : req.status === "rejected"
                          ? "bg-destructive/10 text-destructive"
                          : req.status === "used"
                            ? "bg-secondary text-muted-foreground"
                            : "bg-kpi-peach text-status-leave",
                    )}
                  >
                    {req.status}
                  </span>
                  {req.status === "approved" && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        handleSelectChange(req.className, req.date, req.session);
                        setIsEditing(true);
                      }}
                    >
                      Edit Now
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
