import { useMemo, useState, type FormEvent } from "react";
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileCheck2,
  FileText,
  Lock,
  Paperclip,
  Send,
  ShieldCheck,
  Upload,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { LeaveRequestItem } from "@/lib/erp-services-data";
import { useErp } from "@/lib/erp-store";
import { readFileAsDataOrBlobUrl } from "@/lib/file-utils";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

type LeaveSubView = "my-leaves" | "student-approvals";
type LeaveStatusFilter = "All" | "Pending" | "Approved" | "Rejected";

const LEAVE_TYPES = [
  "Casual Leave",
  "Medical Leave",
  "Earned Leave",
  "Personal / Family Leave",
  "On Duty / Academic Leave",
] as const;

function getStatusBadgeClass(status: LeaveRequestItem["status"]) {
  if (status === "Approved") return "bg-kpi-mint text-status-present";
  if (status === "Rejected") return "bg-destructive/10 text-destructive";
  return "bg-kpi-peach text-brand-gold";
}

function isImageProofUrl(url?: string, name?: string) {
  if (!url) return false;
  if (url.startsWith("data:image/")) return true;
  if (name && /\.(png|jpe?g|gif|webp|svg)$/i.test(name)) return true;
  return false;
}

export function FacultyLeaveView() {
  const {
    facultyAccess,
    students,
    leaves: rawLeaves,
    submitFacultyLeave,
    resolveLeaveRequest,
  } = useErp();

  const leaves = useMemo(() => (Array.isArray(rawLeaves) ? rawLeaves : []), [rawLeaves]);

  const [subView, setSubView] = useState<LeaveSubView>("my-leaves");

  // Faculty leave form state (Name & Employee ID auto-filled from facultyAccess)
  const [leaveType, setLeaveType] = useState<string>(LEAVE_TYPES[0]);
  const [fromDate, setFromDate] = useState<string>("2026-12-12");
  const [toDate, setToDate] = useState<string>("2026-12-13");
  const [reason, setReason] = useState<string>("");
  const [details, setDetails] = useState<string>("");
  const [substitute, setSubstitute] = useState<string>("Aravind Kumar");
  const [proofName, setProofName] = useState<string>("");
  const [proofUrl, setProofUrl] = useState<string>("");

  // Faculty leave history filter
  const [myStatusFilter, setMyStatusFilter] = useState<LeaveStatusFilter>("All");

  // Student leave approval state (Class Teacher role-gated)
  const assignedClass = facultyAccess.isClassTeacher ? facultyAccess.classTeacherOf : null;
  const [studentClassFilter, setStudentClassFilter] = useState<string>("ASSIGNED");
  const [studentNameFilter, setStudentNameFilter] = useState<string>("ALL");
  const [studentStatusFilter, setStudentStatusFilter] = useState<LeaveStatusFilter>("All");
  const [remarkById, setRemarkById] = useState<Record<string, string>>({});

  // Supporting proof modal preview
  const [proofPreview, setProofPreview] = useState<LeaveRequestItem | null>(null);

  const myLeaves = useMemo(
    () =>
      leaves.filter(
        (l) =>
          l.role === "Faculty" &&
          (l.empId === facultyAccess.empId || l.applicant === facultyAccess.facultyName),
      ),
    [facultyAccess.empId, facultyAccess.facultyName, leaves],
  );

  const filteredMyLeaves = useMemo(
    () => myLeaves.filter((l) => myStatusFilter === "All" || l.status === myStatusFilter),
    [myLeaves, myStatusFilter],
  );

  const myCounts = useMemo(
    () => ({
      total: myLeaves.length,
      pending: myLeaves.filter((l) => l.status === "Pending").length,
      approved: myLeaves.filter((l) => l.status === "Approved").length,
      rejected: myLeaves.filter((l) => l.status === "Rejected").length,
    }),
    [myLeaves],
  );

  // Student leaves visible to assigned Class Teacher
  const assignedClassStudentLeaves = useMemo(() => {
    if (!assignedClass) return [];
    return leaves.filter((l) => l.role === "Student" && l.className === assignedClass);
  }, [assignedClass, leaves]);

  const pendingStudentApprovals = useMemo(
    () => assignedClassStudentLeaves.filter((l) => l.status === "Pending"),
    [assignedClassStudentLeaves],
  );

  const classOptionsForStudentHistory = useMemo(() => {
    if (!assignedClass) return [];
    return [assignedClass];
  }, [assignedClass]);

  const studentOptionsForHistory = useMemo(() => {
    const names = new Set<string>();
    for (const s of students) {
      if (assignedClass && s.className === assignedClass) names.add(s.name);
    }
    for (const l of assignedClassStudentLeaves) {
      names.add(l.applicant);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [assignedClass, assignedClassStudentLeaves, students]);

  const filteredStudentHistory = useMemo(
    () =>
      assignedClassStudentLeaves.filter((l) => {
        if (studentClassFilter !== "ASSIGNED" && l.className !== studentClassFilter) {
          return false;
        }
        if (studentNameFilter !== "ALL" && l.applicant !== studentNameFilter) {
          return false;
        }
        if (studentStatusFilter !== "All" && l.status !== studentStatusFilter) {
          return false;
        }
        return true;
      }),
    [assignedClassStudentLeaves, studentClassFilter, studentNameFilter, studentStatusFilter],
  );

  const studentSummaryByName = useMemo(() => {
    const map = new Map<
      string,
      { name: string; total: number; pending: number; approved: number; rejected: number }
    >();
    for (const l of assignedClassStudentLeaves) {
      const current = map.get(l.applicant) ?? {
        name: l.applicant,
        total: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
      };
      current.total += 1;
      if (l.status === "Pending") current.pending += 1;
      else if (l.status === "Approved") current.approved += 1;
      else current.rejected += 1;
      map.set(l.applicant, current);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [assignedClassStudentLeaves]);

  const handleSubmitFacultyLeave = (e: FormEvent) => {
    e.preventDefault();
    if (!fromDate || !toDate) {
      toast.error("Please choose leave start and end dates.");
      return;
    }
    if (toDate < fromDate) {
      toast.error("Leave end date cannot be earlier than start date.");
      return;
    }
    if (!reason.trim()) {
      toast.error("Please enter a reason for your leave application.");
      return;
    }

    submitFacultyLeave({
      type: leaveType,
      fromDate,
      toDate,
      reason: reason.trim(),
      ...(details.trim() ? { details: details.trim() } : {}),
      ...(proofName ? { proofName } : {}),
      ...(proofUrl ? { proofUrl } : {}),
      ...(substitute.trim() ? { substitute: substitute.trim() } : {}),
    });

    setReason("");
    setDetails("");
    setProofName("");
    setProofUrl("");
    toast.success("Leave request sent to Principal / School Admin for approval.");
  };

  const handleDecision = (leave: LeaveRequestItem, decision: "Approved" | "Rejected") => {
    const remark =
      remarkById[leave.id]?.trim() ||
      (decision === "Approved"
        ? `Approved by Class Teacher (${facultyAccess.facultyName}).`
        : `Rejected by Class Teacher (${facultyAccess.facultyName}).`);
    resolveLeaveRequest(leave.id, decision, remark, `${facultyAccess.facultyName} (Class Teacher)`);
    setRemarkById((prev) => {
      const next = { ...prev };
      delete next[leave.id];
      return next;
    });
    toast.success(`${decision} leave request for ${leave.applicant}`);
  };

  return (
    <div className="space-y-4 min-w-0">
      {/* Supporting Proof Modal Preview */}
      {proofPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Supporting Proof - ${proofPreview.applicant}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"
        >
          <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/50 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold">
                  Supporting Document — {proofPreview.applicant}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {proofPreview.proofName ?? "Attachment"} • {proofPreview.fromDate} to{" "}
                  {proofPreview.toDate}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setProofPreview(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-auto p-4 space-y-3">
              {proofPreview.proofUrl &&
              isImageProofUrl(proofPreview.proofUrl, proofPreview.proofName) ? (
                <img
                  src={proofPreview.proofUrl}
                  alt={proofPreview.proofName ?? "Supporting proof"}
                  className="max-h-[55vh] w-full rounded-xl border border-border object-contain bg-secondary/30"
                />
              ) : proofPreview.proofUrl ? (
                <iframe
                  title={proofPreview.proofName ?? "Supporting Proof"}
                  src={proofPreview.proofUrl}
                  className="h-[52vh] w-full rounded-xl border border-border bg-white"
                />
              ) : (
                <div className="rounded-xl border border-border bg-secondary/40 p-6 text-center text-xs text-muted-foreground">
                  <FileText className="mx-auto mb-2 h-8 w-8 text-primary" />
                  Document attached: {proofPreview.proofName ?? "Proof Document"}
                </div>
              )}
              {proofPreview.proofUrl && (
                <div className="flex justify-end">
                  <a
                    href={proofPreview.proofUrl}
                    download={proofPreview.proofName ?? "leave-proof"}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  >
                    <Paperclip className="h-3.5 w-3.5" /> Download Proof
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Module Header */}
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold">Leave Management System</h2>
            <p className="text-xs text-muted-foreground">
              Independent faculty leave portal & role-based Class Teacher student leave approvals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {assignedClass ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint px-3 py-1 text-[11px] font-bold text-status-present">
                <ShieldCheck className="h-3.5 w-3.5" /> Class Teacher: {assignedClass}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold text-muted-foreground">
                Subject Faculty Only
              </span>
            )}
          </div>
        </div>

        {/* Clean Inner Switcher inside Leave Module */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubView("my-leaves")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors",
              subView === "my-leaves"
                ? "bg-primary text-primary-foreground"
                : "bg-secondary/70 text-foreground hover:bg-secondary",
            )}
          >
            <Send className="h-3.5 w-3.5" />
            My Faculty Leaves ({myCounts.total})
          </button>
          <button
            type="button"
            onClick={() => setSubView("student-approvals")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors",
              subView === "student-approvals"
                ? "bg-primary text-primary-foreground"
                : "bg-secondary/70 text-foreground hover:bg-secondary",
            )}
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            Student Leave Approvals
            {assignedClass && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                  pendingStudentApprovals.length > 0
                    ? "bg-destructive text-destructive-foreground"
                    : "bg-black/15 text-current",
                )}
              >
                {pendingStudentApprovals.length} pending
              </span>
            )}
          </button>
        </div>
      </div>

      {/* PANEL 1: FACULTY LEAVE APPLICATION & WORKFLOW HISTORY */}
      {subView === "my-leaves" && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          {/* Application Form */}
          <form
            onSubmit={handleSubmitFacultyLeave}
            className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
          >
            <div>
              <h3 className="font-display text-base font-bold">Apply for Faculty Leave</h3>
              <p className="text-[11px] text-muted-foreground">
                Routed directly to Approving Authority: Principal / School Admin
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-xl bg-secondary/50 px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Faculty Name (Auto)
                </p>
                <p className="text-xs font-bold text-foreground">{facultyAccess.facultyName}</p>
              </div>
              <div className="rounded-xl bg-secondary/50 px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Employee ID (Auto)
                </p>
                <p className="text-xs font-bold text-foreground">{facultyAccess.empId}</p>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor="faculty-leave-start" className="mb-1 block text-xs font-semibold">
                  Leave Start Date
                </label>
                <Input
                  id="faculty-leave-start"
                  aria-label="Leave Start Date"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="faculty-leave-end" className="mb-1 block text-xs font-semibold">
                  Leave End Date
                </label>
                <Input
                  id="faculty-leave-end"
                  aria-label="Leave End Date"
                  type="date"
                  value={toDate}
                  min={fromDate}
                  onChange={(e) => setToDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor="faculty-leave-type" className="mb-1 block text-xs font-semibold">
                  Leave Type
                </label>
                <select
                  id="faculty-leave-type"
                  aria-label="Leave Type"
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {LEAVE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="faculty-leave-sub" className="mb-1 block text-xs font-semibold">
                  Substitute Coverage (Optional)
                </label>
                <Input
                  id="faculty-leave-sub"
                  aria-label="Substitute Teacher"
                  value={substitute}
                  onChange={(e) => setSubstitute(e.target.value)}
                  placeholder="Covering faculty name..."
                />
              </div>
            </div>

            <div>
              <label htmlFor="faculty-leave-reason" className="mb-1 block text-xs font-semibold">
                Reason for Leave
              </label>
              <Input
                id="faculty-leave-reason"
                aria-label="Reason for Leave"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Medical consultation / Family ceremony..."
                required
              />
            </div>

            <div>
              <label htmlFor="faculty-leave-details" className="mb-1 block text-xs font-semibold">
                Additional Explanation / Details
              </label>
              <textarea
                id="faculty-leave-details"
                aria-label="Additional Explanation"
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Share class coverage notes, travel details, or handover instructions..."
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="faculty-leave-proof" className="block text-xs font-semibold">
                Supporting Proof / Document (Photo or PDF)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="faculty-leave-proof"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-secondary/60 px-3 py-2 text-xs font-semibold hover:bg-secondary"
                >
                  <Upload className="h-3.5 w-3.5 text-primary" />
                  {proofName ? "Change Proof File" : "Upload Proof Photo / PDF"}
                  <input
                    id="faculty-leave-proof"
                    type="file"
                    accept="image/*,.pdf,.doc,.docx"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      readFileAsDataOrBlobUrl(file, (info) => {
                        setProofName(info.name);
                        setProofUrl(info.url);
                        toast.success(`Attached proof: ${info.name}`);
                      });
                    }}
                  />
                </label>
                {proofName && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-kpi-mint px-2.5 py-1 text-[11px] font-semibold text-status-present">
                    <Paperclip className="h-3 w-3" /> {proofName}
                    <button
                      type="button"
                      aria-label="Remove proof"
                      onClick={() => {
                        setProofName("");
                        setProofUrl("");
                      }}
                      className="ml-1 text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>
            </div>

            <Button type="submit" className="w-full rounded-xl">
              <Send className="mr-1.5 h-4 w-4" /> Submit Leave Application
            </Button>
          </form>

          {/* Faculty Leave History */}
          <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold">
                  My Leave Applications & History
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Approved: {myCounts.approved} • Pending: {myCounts.pending} • Rejected:{" "}
                  {myCounts.rejected}
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {(["All", "Pending", "Approved", "Rejected"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setMyStatusFilter(status)}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                      myStatusFilter === status
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary/70 text-muted-foreground hover:bg-secondary",
                    )}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredMyLeaves.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  No faculty leave requests match this status filter.
                </div>
              ) : (
                filteredMyLeaves.map((l) => (
                  <div
                    key={l.id}
                    className="rounded-xl border border-border bg-background/60 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-foreground">
                          {l.type} • {l.fromDate} → {l.toDate}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {l.applicant} ({l.empId ?? facultyAccess.empId}) • To:{" "}
                          {l.approvingAuthority ?? "Principal / School Admin"}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                          getStatusBadgeClass(l.status),
                        )}
                      >
                        {l.status}
                      </span>
                    </div>

                    <p className="text-xs font-medium text-foreground">{l.reason}</p>
                    {l.details && <p className="text-[11px] text-muted-foreground">{l.details}</p>}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-muted-foreground">
                      <div className="flex flex-wrap items-center gap-2">
                        {l.submittedAt && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" /> Submitted: {l.submittedAt}
                          </span>
                        )}
                        {l.substitute && <span>Sub: {l.substitute}</span>}
                      </div>
                      {l.proofName && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 rounded-lg px-2 text-[11px]"
                          onClick={() => setProofPreview(l)}
                        >
                          <Eye className="mr-1 h-3 w-3" /> View Proof ({l.proofName})
                        </Button>
                      )}
                    </div>

                    {(l.reviewedAt || l.reviewRemark || l.reviewedBy) && (
                      <div
                        className={cn(
                          "rounded-lg px-2.5 py-1.5 text-[11px]",
                          l.status === "Approved"
                            ? "bg-kpi-mint/60 text-status-present"
                            : l.status === "Rejected"
                              ? "bg-destructive/10 text-destructive"
                              : "bg-secondary text-muted-foreground",
                        )}
                      >
                        <span className="font-bold">
                          {l.status} {l.reviewedAt ? `on ${l.reviewedAt}` : ""}
                          {l.reviewedBy ? ` by ${l.reviewedBy}` : ""}
                        </span>
                        {l.reviewRemark ? ` — ${l.reviewRemark}` : ""}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* PANEL 2: CLASS TEACHER - STUDENT LEAVE APPROVAL & CLASS/STUDENT HISTORY */}
      {subView === "student-approvals" && (
        <div className="space-y-4">
          {!assignedClass ? (
            <div className="rounded-2xl border border-border bg-surface p-6 text-center space-y-2">
              <Lock className="mx-auto h-8 w-8 text-muted-foreground" />
              <h3 className="font-display text-base font-bold">
                Class Teacher Assignment Required
              </h3>
              <p className="mx-auto max-w-md text-xs text-muted-foreground">
                Student leave approvals are restricted to assigned Class Teachers. Your current
                access is <strong>Subject Faculty Only</strong> (teaching{" "}
                {facultyAccess.teachingSubjects.join(", ") || "assigned subjects"}). Ask School
                Admin under Faculty &amp; HR to assign you as Class Teacher for a class to review
                and approve student leave requests.
              </p>
            </div>
          ) : (
            <>
              {/* Pending Approval Queue for Assigned Class */}
              <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold">
                      Pending Student Leave Requests — {assignedClass}
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      Verify student leave dates, explanation, and uploaded proof before approving
                      or rejecting.
                    </p>
                  </div>
                  <span className="rounded-full bg-kpi-sky px-3 py-1 text-xs font-bold text-primary">
                    {pendingStudentApprovals.length} Awaiting Review
                  </span>
                </div>

                {pendingStudentApprovals.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                    <CheckCircle2 className="mx-auto mb-1.5 h-6 w-6 text-status-present" />
                    All student leave applications for {assignedClass} have been reviewed.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingStudentApprovals.map((l) => (
                      <div
                        key={l.id}
                        className="rounded-xl border border-border bg-background/60 p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-foreground">
                              {l.applicant}{" "}
                              <span className="text-xs font-semibold text-primary">
                                • {l.className}
                              </span>
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {l.type} • {l.fromDate} → {l.toDate}
                              {l.submittedAt ? ` • Applied ${l.submittedAt}` : ""}
                            </p>
                          </div>
                          <span className="rounded-full bg-kpi-peach px-2.5 py-0.5 text-[11px] font-bold text-brand-gold">
                            Pending
                          </span>
                        </div>

                        <div className="rounded-lg bg-secondary/40 p-2.5 text-xs space-y-1">
                          <p className="font-semibold text-foreground">Reason: {l.reason}</p>
                          {l.details && (
                            <p className="text-[11px] text-muted-foreground">{l.details}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {l.proofName ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setProofPreview(l)}
                            >
                              <FileCheck2 className="mr-1.5 h-3.5 w-3.5 text-primary" />
                              Inspect Proof: {l.proofName}
                            </Button>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              No supporting file uploaded
                            </span>
                          )}
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <Input
                            aria-label={`Class Teacher remark for ${l.applicant}`}
                            value={remarkById[l.id] ?? ""}
                            onChange={(e) =>
                              setRemarkById((prev) => ({
                                ...prev,
                                [l.id]: e.target.value,
                              }))
                            }
                            placeholder="Add approval/rejection remarks (optional)..."
                            className="h-9 flex-1 text-xs"
                          />
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="border-destructive/40 text-destructive hover:bg-destructive/10"
                              onClick={() => handleDecision(l, "Rejected")}
                            >
                              <XCircle className="mr-1 h-3.5 w-3.5" /> Reject
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleDecision(l, "Approved")}
                            >
                              <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Approve
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Student-Wise Summary Chips */}
              {studentSummaryByName.length > 0 && (
                <div className="rounded-2xl border border-border bg-surface p-4 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    <h4 className="font-display text-sm font-bold">
                      Student-Wise Leave Summary ({assignedClass})
                    </h4>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {studentSummaryByName.map((st) => (
                      <button
                        key={st.name}
                        type="button"
                        onClick={() =>
                          setStudentNameFilter((cur) => (cur === st.name ? "ALL" : st.name))
                        }
                        className={cn(
                          "rounded-xl border px-3 py-1.5 text-left text-xs transition-colors",
                          studentNameFilter === st.name
                            ? "border-primary bg-primary/10"
                            : "border-border bg-secondary/40 hover:bg-secondary",
                        )}
                      >
                        <p className="font-bold text-foreground">{st.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {st.approved} Approved • {st.rejected} Rejected • {st.pending} Pending
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Complete Student Leave History (Class-Wise & Student-Wise) */}
              <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold">
                      Student Leave History (Class-Wise &amp; Student-Wise)
                    </h3>
                    <p className="text-[11px] text-muted-foreground">
                      Complete audit trail of accepted, rejected, and pending student applications
                      for {assignedClass}.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label="Filter history by class"
                      value={studentClassFilter}
                      onChange={(e) => setStudentClassFilter(e.target.value)}
                      className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
                    >
                      <option value="ASSIGNED">Assigned: {assignedClass}</option>
                      {classOptionsForStudentHistory.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter history by student"
                      value={studentNameFilter}
                      onChange={(e) => setStudentNameFilter(e.target.value)}
                      className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
                    >
                      <option value="ALL">All Students</option>
                      {studentOptionsForHistory.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter history by status"
                      value={studentStatusFilter}
                      onChange={(e) => setStudentStatusFilter(e.target.value as LeaveStatusFilter)}
                      className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
                    >
                      <option value="All">All Statuses</option>
                      <option value="Approved">Approved</option>
                      <option value="Rejected">Rejected</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {filteredStudentHistory.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                      No student leave records match the selected class/student filters.
                    </div>
                  ) : (
                    filteredStudentHistory.map((l) => (
                      <div
                        key={l.id}
                        className="rounded-xl border border-border bg-background/60 p-3.5 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold">
                              {l.applicant} • {l.className} • {l.type}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {l.fromDate} → {l.toDate}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                              getStatusBadgeClass(l.status),
                            )}
                          >
                            {l.status}
                          </span>
                        </div>
                        <p className="text-xs text-foreground">{l.reason}</p>
                        {l.details && (
                          <p className="text-[11px] text-muted-foreground">{l.details}</p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                          {l.reviewedAt || l.reviewRemark ? (
                            <span className="text-muted-foreground">
                              Reviewed {l.reviewedAt ?? ""}
                              {l.reviewRemark ? ` • "${l.reviewRemark}"` : ""}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">
                              Awaiting Class Teacher review
                            </span>
                          )}
                          {l.proofName && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 rounded-lg px-2 text-[11px]"
                              onClick={() => setProofPreview(l)}
                            >
                              <Eye className="mr-1 h-3 w-3" /> {l.proofName}
                            </Button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
