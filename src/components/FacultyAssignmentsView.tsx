import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileText,
  Paperclip,
  Plus,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  DEFAULT_SUBJECTS,
  formatAttendanceDateLabel,
  getLocalTodayIso,
} from "@/lib/erp-seed";
import { useErp } from "@/lib/erp-store";
import type { AssignmentSubmission, SubmissionReviewStatus } from "@/lib/erp-types";
import { createSubmissionPreviewUrl } from "@/lib/pdf-preview";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

export function FacultyAssignmentsView() {
  const {
    students,
    timetable,
    homework,
    addHomework,
    assignmentSubmissions,
    reviewAssignmentSubmission,
    facultyAccess,
  } = useErp();

  const classOptions = useMemo(() => {
    const unique = Array.from(new Set(students.map((s) => s.className)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [students]);

  const subjectOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_SUBJECTS);
    for (const t of timetable) set.add(t.subject);
    return Array.from(set);
  }, [timetable]);

  const [sectionView, setSectionView] = useState<"uploads" | "assign">("uploads");

  // Create Assignment form state
  const [assignClass, setAssignClass] = useState<string>(() =>
    classOptions.includes("Class X - A") ? "Class X - A" : (classOptions[0] ?? "Class X - A"),
  );
  const [assignSubject, setAssignSubject] = useState("Mathematics");
  const [unit, setUnit] = useState("");
  const [topic, setTopic] = useState("");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueDate, setDueDate] = useState(getLocalTodayIso());

  // Review Uploads filters (Class + Date + Status)
  const [filterClass, setFilterClass] = useState<string>("ALL");
  const [filterDate, setFilterDate] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<"all" | SubmissionReviewStatus>("all");
  const [remarksDraft, setRemarksDraft] = useState<Record<string, string>>({});
  const [reopeningId, setReopeningId] = useState<string | null>(null);

  // PDF / File preview state
  const [previewSub, setPreviewSub] = useState<AssignmentSubmission | null>(null);
  const [previewInfo, setPreviewInfo] = useState<{
    url: string;
    isRevocable: boolean;
    isImage: boolean;
  } | null>(null);

  useEffect(() => {
    if (!previewSub) {
      setPreviewInfo(null);
      return;
    }
    const created = createSubmissionPreviewUrl(previewSub);
    setPreviewInfo(created);
    return () => {
      if (created.isRevocable) {
        URL.revokeObjectURL(created.url);
      }
    };
  }, [previewSub]);

  const classUploadCounts = useMemo(() => {
    const counts: Record<string, { total: number; pending: number }> = {};
    for (const cls of classOptions) {
      counts[cls] = { total: 0, pending: 0 };
    }
    for (const sub of assignmentSubmissions) {
      if (filterDate && sub.submittedDate !== filterDate) continue;
      const bucket = counts[sub.className] ?? { total: 0, pending: 0 };
      bucket.total += 1;
      if (sub.status === "pending") bucket.pending += 1;
      counts[sub.className] = bucket;
    }
    return counts;
  }, [classOptions, assignmentSubmissions, filterDate]);

  const filteredSubmissions = useMemo(
    () =>
      assignmentSubmissions
        .filter((sub) => {
          if (filterClass !== "ALL" && sub.className !== filterClass) return false;
          if (filterDate && sub.submittedDate !== filterDate) return false;
          if (filterStatus !== "all" && sub.status !== filterStatus) return false;
          return true;
        })
        .sort((a, b) => (b.submittedDate ?? "").localeCompare(a.submittedDate ?? "")),
    [assignmentSubmissions, filterClass, filterDate, filterStatus],
  );

  const filteredAssignments = useMemo(
    () => homework.filter((hw) => filterClass === "ALL" || hw.className === filterClass),
    [homework, filterClass],
  );

  const pendingTotal = assignmentSubmissions.filter((s) => s.status === "pending").length;

  const handleAssignSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!unit.trim() || !topic.trim()) {
      toast.error("Please enter both Unit and Topic");
      return;
    }
    const resolvedTitle = title.trim() || `${topic.trim()} Assignment`;
    addHomework({
      className: assignClass,
      subject: assignSubject,
      unit: unit.trim(),
      topic: topic.trim(),
      title: resolvedTitle,
      description: instructions.trim() || `Complete work on ${unit.trim()} — ${topic.trim()}.`,
      dueDate: formatAttendanceDateLabel(dueDate),
      assignedBy: facultyAccess.facultyName || "Subject Teacher",
    });
    setUnit("");
    setTopic("");
    setTitle("");
    setInstructions("");
    toast.success(`Assigned "${resolvedTitle}" to ${assignClass}`);
  };

  const handleReview = (subId: string, studentName: string, decision: "approved" | "rejected") => {
    const remark = remarksDraft[subId];
    reviewAssignmentSubmission(subId, decision, remark);
    setReopeningId(null);
    if (previewSub?.id === subId) setPreviewSub(null);
    if (decision === "approved") {
      toast.success(`Approved ${studentName}'s assignment submission`);
    } else {
      toast.info(`Rejected ${studentName}'s submission for revision`);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + Inner Mode Switch (Uploads vs Assign New) */}
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold">Assignments & Submissions</h2>
            <p className="text-xs text-muted-foreground">
              Date-wise PDF submissions across classes or assign by unit & topic
            </p>
          </div>
          {pendingTotal > 0 && (
            <span className="rounded-full bg-kpi-peach px-3 py-1 text-xs font-bold text-status-leave">
              {pendingTotal} Pending Review
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={sectionView === "uploads"}
            onClick={() => setSectionView("uploads")}
            className={cn(
              "rounded-xl py-2 px-3 text-xs font-bold transition-colors",
              sectionView === "uploads"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-background text-muted-foreground",
            )}
          >
            Student Uploads ({assignmentSubmissions.length})
          </button>
          <button
            type="button"
            aria-pressed={sectionView === "assign"}
            onClick={() => setSectionView("assign")}
            className={cn(
              "rounded-xl py-2 px-3 text-xs font-bold transition-colors",
              sectionView === "assign"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-background text-muted-foreground",
            )}
          >
            + Assign Work
          </button>
        </div>
      </div>

      {/* Inline PDF / File Preview Modal */}
      {previewSub && previewInfo && (
        <div
          role="dialog"
          aria-label={`Preview ${previewSub.attachmentName}`}
          className="rounded-2xl border-2 border-primary/40 bg-surface p-4 space-y-3 shadow-md"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold">{previewSub.attachmentName}</p>
              <p className="text-xs text-muted-foreground">
                {previewSub.studentName} • {previewSub.className} • {previewSub.submittedAt}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <a
                href={previewInfo.url}
                download={previewSub.attachmentName}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold hover:bg-accent"
              >
                <Download className="h-3.5 w-3.5" />
                Save
              </a>
              <button
                type="button"
                aria-label="Close PDF preview"
                onClick={() => setPreviewSub(null)}
                className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {previewInfo.isImage ? (
            <img
              src={previewInfo.url}
              alt={previewSub.attachmentName}
              className="max-h-80 w-full rounded-xl border border-border object-contain bg-secondary/30"
            />
          ) : (
            <iframe
              src={previewInfo.url}
              title={previewSub.attachmentName}
              className="h-80 w-full rounded-xl border border-border bg-white"
            />
          )}

          <div className="rounded-xl bg-secondary/40 p-2.5 text-xs space-y-0.5">
            <p className="font-semibold text-foreground">
              {previewSub.subject} • {previewSub.unit} • {previewSub.topic}
            </p>
            <p className="text-muted-foreground">{previewSub.workNote}</p>
          </div>
        </div>
      )}

      {sectionView === "assign" && (
        <div className="space-y-4">
          <form
            onSubmit={handleAssignSubmit}
            className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
          >
            <h3 className="font-display text-base font-bold flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-primary" /> Assign Class-Wise Assignment
            </h3>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="assign-class" className="text-xs font-semibold">
                  Class
                </Label>
                <select
                  id="assign-class"
                  value={assignClass}
                  onChange={(e) => setAssignClass(e.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-semibold"
                >
                  {classOptions.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="assign-subject" className="text-xs font-semibold">
                  Subject
                </Label>
                <select
                  id="assign-subject"
                  value={assignSubject}
                  onChange={(e) => setAssignSubject(e.target.value)}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-semibold"
                >
                  {subjectOptions.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="assign-unit" className="text-xs font-semibold">
                  Unit (Enter Manually)
                </Label>
                <Input
                  id="assign-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="e.g. Unit 4: Algebra"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="assign-topic" className="text-xs font-semibold">
                  Topic (Enter Manually)
                </Label>
                <Input
                  id="assign-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Quadratic Roots"
                  required
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="assign-title" className="text-xs font-semibold">
                  Assignment Title
                </Label>
                <Input
                  id="assign-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Exercise 4.3 Practice"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="assign-due" className="text-xs font-semibold">
                  Due Date
                </Label>
                <Input
                  id="assign-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="assign-desc" className="text-xs font-semibold">
                Instructions
              </Label>
              <Input
                id="assign-desc"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Instructions or questions for students"
              />
            </div>

            <Button
              type="submit"
              className="h-auto min-h-11 w-full whitespace-normal rounded-xl py-2.5 text-center font-semibold"
            >
              <Plus className="mr-1.5 h-4 w-4 shrink-0" />
              Assign to {assignClass}
            </Button>
          </form>

          <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-2.5">
            <h3 className="font-display text-base font-bold">
              Published Assignments ({filteredAssignments.length})
            </h3>
            {filteredAssignments.map((hw) => (
              <div key={hw.id} className="rounded-xl border border-border p-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-semibold text-primary">
                  <span>
                    {hw.className} • {hw.subject}
                  </span>
                  <span>Due {hw.dueDate}</span>
                </div>
                <p className="text-sm font-bold">{hw.title}</p>
                {(hw.unit || hw.topic) && (
                  <p className="text-xs font-medium text-foreground">
                    {[hw.unit, hw.topic].filter(Boolean).join(" • ")}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">{hw.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {sectionView === "uploads" && (
        <div className="space-y-4">
          {/* Date-Wise + Class-Wise Filters */}
          <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
            <div className="space-y-1.5">
              <Label
                htmlFor="assign-filter-date"
                className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5"
              >
                <Calendar className="h-3.5 w-3.5 text-primary" /> Filter by Upload Date
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="assign-filter-date"
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  className="h-9 flex-1 rounded-xl text-xs font-semibold"
                />
                <button
                  type="button"
                  onClick={() => setFilterDate("")}
                  className={cn(
                    "shrink-0 rounded-xl px-3 py-2 text-xs font-semibold",
                    filterDate === ""
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-background text-muted-foreground",
                  )}
                >
                  All Dates
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-muted-foreground">
                Filter by Class
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterClass("ALL")}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold",
                    filterClass === "ALL"
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground",
                  )}
                >
                  All Classes
                </button>
                {classOptions.map((cls) => {
                  const info = classUploadCounts[cls] ?? { total: 0, pending: 0 };
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setFilterClass(cls)}
                      className={cn(
                        "rounded-full px-3 py-1.5 text-xs font-semibold",
                        filterClass === cls
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-muted-foreground",
                      )}
                    >
                      {cls} ({info.total})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(["all", "pending", "approved", "rejected"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-bold capitalize",
                    filterStatus === st
                      ? "bg-secondary text-primary ring-1 ring-primary/30"
                      : "border border-border text-muted-foreground",
                  )}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Student Submission Cards */}
          {filteredSubmissions.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-5 text-center text-xs text-muted-foreground">
              No student assignment uploads match the selected date and class.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSubmissions.map((sub) => {
                const isReviewable = sub.status === "pending" || reopeningId === sub.id;
                return (
                  <div
                    key={sub.id}
                    className="rounded-2xl border border-border bg-surface p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-display text-sm font-bold">{sub.studentName}</p>
                          <span className="rounded-full bg-kpi-sky px-2 py-0.5 text-[11px] font-bold text-primary">
                            {sub.className}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-primary mt-0.5">
                          {sub.subject} • {sub.assignmentTitle}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {sub.unit} • {sub.topic}
                        </p>
                      </div>

                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize",
                          sub.status === "approved"
                            ? "bg-kpi-mint text-status-present"
                            : sub.status === "rejected"
                              ? "bg-destructive/10 text-destructive"
                              : "bg-kpi-peach text-status-leave",
                        )}
                      >
                        {sub.status}
                      </span>
                    </div>

                    {/* Student's Submitted Work & View PDF Button */}
                    <div className="rounded-xl bg-secondary/50 p-3 space-y-2 text-xs">
                      <p className="flex items-start gap-1.5 text-foreground">
                        <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>{sub.workNote}</span>
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-1 font-semibold text-foreground border border-border">
                          <Paperclip className="h-3 w-3 text-primary" />
                          {sub.attachmentName}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewSub(sub)}
                          className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground hover:bg-primary/90"
                        >
                          <Eye className="h-3 w-3" />
                          View PDF
                        </button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Uploaded: {sub.submittedAt}
                      </p>
                    </div>

                    {isReviewable ? (
                      <div className="space-y-2">
                        <Input
                          aria-label={`Review remark for ${sub.studentName}`}
                          value={remarksDraft[sub.id] ?? sub.facultyRemark ?? ""}
                          onChange={(e) =>
                            setRemarksDraft((prev) => ({ ...prev, [sub.id]: e.target.value }))
                          }
                          placeholder="Add feedback or reason (optional)"
                          className="h-9 text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleReview(sub.id, sub.studentName, "rejected")}
                            className="h-auto min-h-9 whitespace-normal rounded-xl border-destructive/40 py-2 text-xs font-semibold text-destructive hover:bg-destructive/5"
                          >
                            <XCircle className="mr-1 h-3.5 w-3.5 shrink-0" />
                            Reject
                          </Button>
                          <Button
                            type="button"
                            onClick={() => handleReview(sub.id, sub.studentName, "approved")}
                            className="h-auto min-h-9 whitespace-normal rounded-xl py-2 text-xs font-semibold"
                          >
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5 shrink-0" />
                            Approve
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <p className="text-muted-foreground">
                          {sub.facultyRemark
                            ? `Remark: ${sub.facultyRemark}`
                            : `Reviewed ${sub.reviewedAt ?? ""}`}
                        </p>
                        <button
                          type="button"
                          onClick={() => setReopeningId(sub.id)}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          Change Decision
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
