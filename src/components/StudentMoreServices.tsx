import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  BookMarked,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileCheck2,
  FileText,
  GraduationCap,
  HelpCircle,
  IdCard,
  MessageCircleQuestion,
  Paperclip,
  Pencil,
  Sparkles,
  Upload,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { type LeaveRequestItem, type LibraryBook, type StudyMaterial } from "@/lib/erp-services-data";
import { SCHOOL_SUBJECTS } from "@/lib/erp-seed";
import { useErp } from "@/lib/erp-store";
import { readFileAsDataOrBlobUrl } from "@/lib/file-utils";
import type { StudentProfile } from "@/lib/erp-types";
import { RealQrCode, buildStudentIdQrPayload } from "./RealQrCode";
import { SchoolCrest } from "./SchoolCrest";
import { StudentAssignmentsView } from "./StudentAssignmentsView";
import { StudentFeedbackView } from "./StudentFeedbackView";
import { StudentQuizView } from "./StudentQuizView";
import { StudentReceiptsView } from "./StudentReceiptsView";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { cn } from "@/lib/utils";

export type StudentServiceId = "idcard" | "assignments" | "lms" | "exams" | "leave" | "library" | "doubts" | "quiz" | "hallticket" | "receipts" | "feedback";

const LEAVE_TYPES = ["Sick Leave", "Family Event", "Personal"] as const;

function readAttachmentFile(
  file: File,
  onReady: (name: string, dataUrl: string) => void,
) {
  if (file.type.startsWith("image/") && file.size <= 800 * 1024) {
    const reader = new FileReader();
    reader.onload = () => {
      onReady(file.name, typeof reader.result === "string" ? reader.result : "");
    };
    reader.readAsDataURL(file);
  } else {
    onReady(file.name, "");
  }
}

export function StudentMoreServices({
  student,
  activeService = "idcard",
  onServiceChange,
  hideTabs = false,
  hideNav = false,
}: {
  student: StudentProfile;
  activeService?: StudentServiceId;
  onServiceChange?: (id: StudentServiceId) => void;
  hideTabs?: boolean;
  hideNav?: boolean;
}) {
  const {
    school,
    leaves: rawLeaves,
    submitStudentLeave,
    materials,
    libraryBooks: rawLibraryBooks,
    requestLibraryBookAction,
    cancelLibraryBookRequest,
    doubts,
    addStudentDoubt,
    quizzes,
    facultyQuizAttempts,
    submitQuizAttempt,
    hallTickets: rawHallTickets,
    onlineClasses: rawOnlineClasses,
    lessonPlans: rawLessonPlans,
  } = useErp();
  const onlineClasses = useMemo(
    () =>
      (Array.isArray(rawOnlineClasses) ? rawOnlineClasses : []).filter(
        (oc) => !oc.className || oc.className === student.className,
      ),
    [rawOnlineClasses, student.className],
  );
  const lessonPlans = useMemo(
    () =>
      (Array.isArray(rawLessonPlans) ? rawLessonPlans : []).filter(
        (lp) => lp.className === student.className,
      ),
    [rawLessonPlans, student.className],
  );
  const leaves = useMemo(() => (Array.isArray(rawLeaves) ? rawLeaves : []), [rawLeaves]);
  const libraryBooks = useMemo(
    () => (Array.isArray(rawLibraryBooks) ? rawLibraryBooks : []),
    [rawLibraryBooks],
  );
  const studentHallTicket = useMemo(
    () =>
      (Array.isArray(rawHallTickets) ? rawHallTickets : []).find(
        (t) => t.studentId === student.id,
      ) ?? null,
    [rawHallTickets, student.id],
  );
  const [localActive, setLocalActive] = useState<StudentServiceId>(activeService);
  const active = onServiceChange ? activeService : localActive;
  const setActive = (id: StudentServiceId) => {
    setLocalActive(id);
    onServiceChange?.(id);
  };
  const doubtPhotoRef = useRef<HTMLInputElement>(null);
  const [leaveType, setLeaveType] = useState("Casual Leave");
  const [leaveReason, setLeaveReason] = useState("");
  const [leaveDetails, setLeaveDetails] = useState("");
  const [leaveFrom, setLeaveFrom] = useState("2026-12-08");
  const [leaveTo, setLeaveTo] = useState("2026-12-09");
  const [leaveProofName, setLeaveProofName] = useState("");
  const [leaveProofUrl, setLeaveProofUrl] = useState("");
  const [proofPreview, setProofPreview] = useState<LeaveRequestItem | null>(null);
  const [selectedQuizId, setSelectedQuizId] = useState<string>("");
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [noteSubject, setNoteSubject] = useState("All");
  const [libraryFilter, setLibraryFilter] = useState<"All" | "Review" | "Issued" | "Available">("All");
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [editBookAction, setEditBookAction] = useState<"take" | "return">("take");
  const [editBookBorrower, setEditBookBorrower] = useState(student.name);
  const [editBookDueDate, setEditBookDueDate] = useState("18 Dec 2026");
  const [doubtSubject, setDoubtSubject] = useState<string>("Maths");
  const [doubtTopic, setDoubtTopic] = useState("");
  const [doubtQ, setDoubtQ] = useState("");
  const [doubtPhotoName, setDoubtPhotoName] = useState("");
  const [doubtPhotoUrl, setDoubtPhotoUrl] = useState("");
  const [doubtError, setDoubtError] = useState("");

  const studentLeaves = useMemo(
    () =>
      leaves.filter(
        (l) =>
          l.role === "Student" &&
          (l.applicantId === student.id || l.applicant === student.name),
      ),
    [leaves, student.id, student.name],
  );
  const subjects = [...SCHOOL_SUBJECTS];
  const visibleMaterials =
    noteSubject === "All" ? materials : materials.filter((m) => m.subject === noteSubject);
  const groupedMaterials = visibleMaterials.reduce<Record<string, StudyMaterial[]>>((acc, item) => {
    const list = acc[item.subject] ?? [];
    list.push(item);
    acc[item.subject] = list;
    return acc;
  }, {});

  const reviewCount = libraryBooks.filter((b) => Boolean(b.pendingAction)).length;
  const takenCount = libraryBooks.filter((b) => b.status === "Issued").length;
  const availableCount = libraryBooks.filter((b) => b.status === "Available").length;
  const visibleBooks =
    libraryFilter === "All"
      ? libraryBooks
      : libraryFilter === "Review"
        ? libraryBooks.filter((b) => Boolean(b.pendingAction))
        : libraryBooks.filter((b) => b.status === libraryFilter);

  const startEditingBook = (book: LibraryBook) => {
    setEditingBookId(book.id);
    setEditBookAction(book.status === "Issued" ? "return" : "take");
    setEditBookBorrower(book.requestedBy ?? book.issuedTo ?? student.name);
    setEditBookDueDate(book.requestedDueDate ?? book.dueDate ?? "18 Dec 2026");
  };

  const submitBookEditForReview = (book: LibraryBook) => {
    requestLibraryBookAction(
      book.id,
      editBookAction,
      editBookBorrower.trim() || student.name,
      editBookDueDate.trim() || "18 Dec 2026",
    );
    toast.success(
      editBookAction === "take"
        ? `Take request for "${book.title}" sent to Librarian for review`
        : `Return submission for "${book.title}" sent to Librarian for review`,
    );
    setEditingBookId(null);
  };

  const services: { id: StudentServiceId; label: string; icon: typeof IdCard }[] = [
    { id: "idcard", label: "Digital ID Card", icon: IdCard },
    { id: "assignments", label: "Assignments", icon: ClipboardList },
    { id: "lms", label: "LMS", icon: GraduationCap },
    { id: "exams", label: "Exam Details", icon: CalendarClock },
    { id: "leave", label: "Leave Request", icon: CalendarCheck },
    { id: "library", label: "Notes & Library", icon: BookMarked },
    { id: "doubts", label: "Doubt Desk", icon: MessageCircleQuestion },
    { id: "quiz", label: "Practice Quiz", icon: Sparkles },
    { id: "hallticket", label: "Hall Ticket", icon: FileCheck2 },
    { id: "receipts", label: "Online Receipts", icon: Download },
    { id: "feedback", label: "Feedback", icon: HelpCircle },
  ];

  const handleDoubtPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readAttachmentFile(file, (name, url) => {
      setDoubtPhotoName(name);
      setDoubtPhotoUrl(url);
    });
  };

  const clearDoubtPhoto = () => {
    setDoubtPhotoName("");
    setDoubtPhotoUrl("");
    if (doubtPhotoRef.current) doubtPhotoRef.current.value = "";
  };

  const handleLeave = (e: FormEvent) => {
    e.preventDefault();
    if (!leaveFrom || !leaveTo) {
      toast.error("Please select start and end dates");
      return;
    }
    if (leaveTo < leaveFrom) {
      toast.error("End date cannot be before start date");
      return;
    }
    if (!leaveReason.trim()) return;
    submitStudentLeave({
      studentId: student.id,
      type: leaveType,
      fromDate: leaveFrom,
      toDate: leaveTo,
      reason: leaveReason.trim(),
      ...(leaveDetails.trim() ? { details: leaveDetails.trim() } : {}),
      ...(leaveProofName ? { proofName: leaveProofName } : {}),
      ...(leaveProofUrl ? { proofUrl: leaveProofUrl } : {}),
    });
    setLeaveReason("");
    setLeaveDetails("");
    setLeaveProofName("");
    setLeaveProofUrl("");
    toast.success(`Leave application submitted to Class Teacher (${student.className})`);
  };

  const handleDoubt = (e: FormEvent) => {
    e.preventDefault();
    setDoubtError("");
    if (!doubtTopic.trim()) {
      setDoubtError("Please enter the topic or chapter name.");
      return;
    }
    if (!doubtQ.trim()) {
      setDoubtError("Please write your doubt or question.");
      return;
    }
    addStudentDoubt({
      studentName: student.name,
      className: student.className,
      subject: doubtSubject,
      topic: doubtTopic.trim(),
      question: doubtQ.trim(),
      ...(doubtPhotoName ? { photoName: doubtPhotoName } : {}),
      ...(doubtPhotoUrl ? { photoUrl: doubtPhotoUrl } : {}),
    });
    setDoubtTopic("");
    setDoubtQ("");
    clearDoubtPhoto();
    toast.success(`Doubt sent to ${doubtSubject} teacher!`);
  };

  const safeQuizzes = Array.isArray(quizzes) ? quizzes : [];
  const safeQuizAttempts = Array.isArray(facultyQuizAttempts) ? facultyQuizAttempts : [];
  const classQuizzes = safeQuizzes.filter((q) => q.className === student.className);
  const activeQuiz =
    classQuizzes.find((q) => q.id === selectedQuizId) ?? classQuizzes[0] ?? null;
  const activeAttempt = activeQuiz
    ? safeQuizAttempts.find(
        (a) => a.quizId === activeQuiz.id && a.studentId === student.id,
      )
    : undefined;

  return (
    <div className="space-y-4">
      {!(hideTabs || hideNav) && (
        <div className="flex flex-wrap gap-2">
          {services.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActive(s.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors",
                  active === s.id ? "bg-primary text-primary-foreground" : "border border-border bg-surface text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {s.label}
              </button>
            );
          })}
        </div>
      )}

      {active === "idcard" && (
        <div className="mx-auto max-w-sm overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <div className="bg-primary p-4 text-center text-primary-foreground">
            <div className="flex justify-center"><SchoolCrest initials={school.shortName} size="md" /></div>
            <h3 className="mt-2 font-display text-base font-bold">{school.name}</h3>
            <p className="text-[11px] text-brand-gold">DIGITAL STUDENT ID • AY {school.academicYear}</p>
          </div>
          <div className="p-5 text-center space-y-3">
            <div>
              <p className="font-display text-xl font-bold">{student.name}</p>
              <p className="text-xs text-muted-foreground">{student.className} • Roll No: {student.rollNo}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-secondary/60 p-3 text-left text-xs">
              <div><span className="text-muted-foreground">Adm No:</span> <span className="font-bold">{student.admissionNo}</span></div>
              <div><span className="text-muted-foreground">Blood:</span> <span className="font-bold text-destructive">{student.bloodGroup}</span></div>
              <div className="col-span-2"><span className="text-muted-foreground">Parent:</span> <span className="font-bold">{student.parentName} ({student.parentPhone})</span></div>
            </div>
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-border bg-secondary/30 px-4 py-4">
              <div className="rounded-xl border border-border bg-white p-2 shadow-xs">
                <RealQrCode
                  value={buildStudentIdQrPayload(school, student)}
                  size={156}
                  label={`Scannable QR code for ${student.name} (${school.code}-${student.admissionNo})`}
                />
              </div>
              <div className="text-center">
                <p className="text-xs font-semibold text-foreground">Verified QR • {school.code}-{student.admissionNo}</p>
                <p className="text-[11px] text-muted-foreground">Scan with any camera or QR scanner to verify student details</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {active === "leave" && (
        <div className="space-y-4">
          {proofPreview && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Proof Preview - ${proofPreview.proofName ?? "Document"}`}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"
            >
              <div className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <p className="truncate text-sm font-bold">{proofPreview.proofName}</p>
                  <Button type="button" variant="outline" size="sm" onClick={() => setProofPreview(null)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex-1 overflow-auto p-4">
                  {proofPreview.proofUrl?.startsWith("data:image/") ? (
                    <img src={proofPreview.proofUrl} alt={proofPreview.proofName ?? "Proof"} className="max-h-[55vh] w-full rounded-xl object-contain" />
                  ) : proofPreview.proofUrl ? (
                    <iframe title={proofPreview.proofName ?? "Proof"} src={proofPreview.proofUrl} className="h-[50vh] w-full rounded-xl border border-border bg-white" />
                  ) : null}
                </div>
              </div>
            </div>
          )}
          <div className="grid gap-4 lg:grid-cols-2">
            <form onSubmit={handleLeave} className="rounded-2xl border border-border bg-surface p-5 space-y-3">
              <div>
                <h3 className="font-display text-base font-bold">Apply for Student Leave</h3>
                <p className="text-xs text-muted-foreground">
                  {student.name} • {student.className} — sent to Class Teacher for approval
                </p>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="stu-leave-from" className="mb-1 block text-xs font-semibold">Start Date</label>
                  <Input id="stu-leave-from" aria-label="Leave start date" type="date" value={leaveFrom} onChange={(e) => setLeaveFrom(e.target.value)} required />
                </div>
                <div>
                  <label htmlFor="stu-leave-to" className="mb-1 block text-xs font-semibold">End Date</label>
                  <Input id="stu-leave-to" aria-label="Leave end date" type="date" value={leaveTo} min={leaveFrom} onChange={(e) => setLeaveTo(e.target.value)} required />
                </div>
              </div>
              <div>
                <label htmlFor="stu-leave-type" className="mb-1 block text-xs font-semibold">Leave Category</label>
                <select
                  id="stu-leave-type"
                  aria-label="Leave category"
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-xs font-semibold"
                >
                  <option value="Casual Leave">Casual Leave</option>
                  <option value="Medical Leave">Medical Leave</option>
                  <option value="Family Event / Travel">Family Event / Travel</option>
                </select>
              </div>
              <Input aria-label="Reason for leave" value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} placeholder="Reason for leave..." required />
              <textarea
                aria-label="Additional leave details"
                rows={2}
                value={leaveDetails}
                onChange={(e) => setLeaveDetails(e.target.value)}
                placeholder="Additional details for class teacher (optional)..."
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
              />
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="stu-leave-proof"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-secondary/60 px-3 py-1.5 text-xs font-semibold hover:bg-secondary"
                >
                  <Upload className="h-3.5 w-3.5 text-primary" />
                  {leaveProofName ? "Change Proof" : "Upload Supporting Proof"}
                  <input
                    id="stu-leave-proof"
                    type="file"
                    accept="image/*,.pdf,.doc,.docx"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      readFileAsDataOrBlobUrl(file, (info) => {
                        setLeaveProofName(info.name);
                        setLeaveProofUrl(info.url);
                        toast.success(`Attached: ${info.name}`);
                      });
                    }}
                  />
                </label>
                {leaveProofName && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint px-2.5 py-0.5 text-[11px] font-semibold text-status-present">
                    <Paperclip className="h-3 w-3" /> {leaveProofName}
                  </span>
                )}
              </div>
              <Button type="submit" className="w-full rounded-xl">Submit Leave Request</Button>
            </form>
            <div className="rounded-2xl border border-border bg-surface p-5 space-y-2.5">
              <h3 className="font-display text-base font-bold">Leave History ({studentLeaves.length})</h3>
              {studentLeaves.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                  No leave applications submitted for {student.name} yet.
                </p>
              ) : (
                studentLeaves.map((l) => (
                  <div key={l.id} className="rounded-xl border border-border p-3 text-sm space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">{l.type} • {l.fromDate} → {l.toDate}</p>
                        <p className="text-xs text-muted-foreground">{l.reason}</p>
                        {l.details && <p className="text-[11px] text-muted-foreground">{l.details}</p>}
                        {l.approvingAuthority && (
                          <p className="text-[11px] font-medium text-muted-foreground">
                            Approving Authority: {l.approvingAuthority}
                          </p>
                        )}
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold",
                          l.status === "Approved"
                            ? "bg-kpi-mint text-status-present"
                            : l.status === "Rejected"
                              ? "bg-destructive/10 text-destructive"
                              : "bg-kpi-peach text-status-leave",
                        )}
                      >
                        {l.status}
                      </span>
                    </div>
                    {l.proofName && (
                      <Button type="button" variant="outline" size="sm" className="h-7 rounded-lg px-2 text-[11px]" onClick={() => setProofPreview(l)}>
                        <Eye className="mr-1 h-3 w-3" /> Proof: {l.proofName}
                      </Button>
                    )}
                    {(l.reviewedAt || l.reviewRemark) && (
                      <p className="rounded-lg bg-secondary/50 px-2.5 py-1 text-[11px] text-muted-foreground">
                        {l.status} {l.reviewedAt ? `on ${l.reviewedAt}` : ""}
                        {l.reviewedBy ? ` by ${l.reviewedBy}` : ""}
                        {l.reviewRemark ? ` — ${l.reviewRemark}` : ""}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {active === "library" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Subject-wise Notes */}
          <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold">Study Materials &amp; Notes</h3>
                <p className="text-xs text-muted-foreground">Subject-wise PDF notes, worksheets &amp; revision videos</p>
              </div>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-primary">
                {visibleMaterials.length} Notes
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(["All", ...subjects] as const).map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => setNoteSubject(subj)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                    noteSubject === subj
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-background text-foreground hover:bg-accent",
                  )}
                >
                  {subj}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {Object.entries(groupedMaterials).map(([subjectName, items]) => (
                <div key={subjectName} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-kpi-lavender px-2.5 py-0.5 text-xs font-bold text-primary">
                      <BookOpen className="h-3 w-3" />
                      {subjectName}
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {items.length} file{items.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {items.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border p-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{m.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {m.type} • {m.uploadedBy} • {m.date}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Download ${m.title}`}
                          onClick={() => toast.info(`Opening ${m.title}`)}
                          className="shrink-0"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Editable School Library Books (Under Review -> Librarian Approval) */}
          <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold">School Library Books</h3>
                <p className="text-xs text-muted-foreground">
                  Taken or submitted books go under review for Librarian approval
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                {reviewCount > 0 && (
                  <span className="rounded-full bg-kpi-sky px-2 py-0.5 text-primary">
                    {reviewCount} Under Review
                  </span>
                )}
                <span className="rounded-full bg-kpi-peach px-2 py-0.5 text-status-leave">
                  {takenCount} Taken
                </span>
                <span className="rounded-full bg-kpi-mint px-2 py-0.5 text-status-present">
                  {availableCount} Free
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "All", label: `All (${libraryBooks.length})` },
                  { id: "Review", label: `Under Review (${reviewCount})` },
                  { id: "Issued", label: `Taken (${takenCount})` },
                  { id: "Available", label: `Available (${availableCount})` },
                ] as const
              ).map((tabItem) => (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => setLibraryFilter(tabItem.id)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                    libraryFilter === tabItem.id
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-background text-foreground hover:bg-accent",
                  )}
                >
                  {tabItem.label}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              {visibleBooks.map((b) => {
                const isIssued = b.status === "Issued";
                const issuedToMe =
                  isIssued && (b.issuedToStudentId === student.id || b.issuedTo === student.name);
                const isUnderReview = Boolean(b.pendingAction);
                const isEditing = editingBookId === b.id;

                return (
                  <div
                    key={b.id}
                    className={cn(
                      "rounded-xl border p-3.5 space-y-2.5",
                      isUnderReview ? "border-primary/40 bg-kpi-sky/25" : "border-border",
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{b.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {b.author} • ISBN {b.isbn}
                        </p>
                        {isIssued && (
                          <p className="mt-0.5 text-xs font-medium text-foreground">
                            Issued to: <span className="font-bold">{b.issuedTo}</span>
                            {issuedToMe ? " (You)" : ""} • Due {b.dueDate}
                          </p>
                        )}
                        {isUnderReview && (
                          <p className="mt-1 text-xs font-semibold text-primary">
                            {b.pendingAction === "take"
                              ? `Take requested by ${b.requestedBy} (Due ${b.requestedDueDate}) — awaiting Librarian`
                              : `Book return submitted by ${b.requestedBy} — awaiting Librarian`}
                          </p>
                        )}
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold",
                          isUnderReview
                            ? "bg-kpi-sky text-primary"
                            : !isIssued
                              ? "bg-kpi-mint text-status-present"
                              : b.fine > 0
                                ? "bg-destructive/10 text-destructive"
                                : "bg-kpi-peach text-status-leave",
                        )}
                      >
                        {isUnderReview
                          ? b.pendingAction === "take"
                            ? "Under Review (Take)"
                            : "Under Review (Submitted)"
                          : !isIssued
                            ? "Available"
                            : b.fine > 0
                              ? `Taken • Fine ₹${b.fine}`
                              : "Taken"}
                      </span>
                    </div>

                    {isUnderReview ? (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          Pending Librarian approval
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            cancelLibraryBookRequest(b.id);
                            toast.info(`Cancelled review request for "${b.title}"`);
                          }}
                        >
                          Cancel Request
                        </Button>
                      </div>
                    ) : isEditing ? (
                      <div className="space-y-2.5 rounded-xl border border-border bg-secondary/40 p-3">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditBookAction("take")}
                            className={cn(
                              "min-h-9 rounded-lg border text-xs font-semibold",
                              editBookAction === "take"
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-surface text-foreground",
                            )}
                          >
                            Book Taken
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditBookAction("return")}
                            className={cn(
                              "min-h-9 rounded-lg border text-xs font-semibold",
                              editBookAction === "return"
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-surface text-foreground",
                            )}
                          >
                            Book Submitted
                          </button>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="space-y-1">
                            <Label htmlFor={`borrower-${b.id}`} className="text-xs">
                              Student Name
                            </Label>
                            <Input
                              id={`borrower-${b.id}`}
                              value={editBookBorrower}
                              onChange={(e) => setEditBookBorrower(e.target.value)}
                              className="h-9 text-xs"
                            />
                          </div>
                          {editBookAction === "take" && (
                            <div className="space-y-1">
                              <Label htmlFor={`due-${b.id}`} className="text-xs">
                                Expected Return Date
                              </Label>
                              <Input
                                id={`due-${b.id}`}
                                value={editBookDueDate}
                                onChange={(e) => setEditBookDueDate(e.target.value)}
                                placeholder="e.g. 18 Dec 2026"
                                className="h-9 text-xs"
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingBookId(null)}
                          >
                            Cancel
                          </Button>
                          <Button type="button" size="sm" onClick={() => submitBookEditForReview(b)}>
                            Send for Librarian Review
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => startEditingBook(b)}
                        >
                          <Pencil className="mr-1.5 h-3 w-3" />
                          Edit
                        </Button>
                        {isIssued ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              requestLibraryBookAction(b.id, "return", b.issuedTo ?? student.name);
                              toast.success(`Return submitted for Librarian review`);
                            }}
                          >
                            <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                            Book Submitted
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              requestLibraryBookAction(b.id, "take", student.name, "18 Dec 2026");
                              toast.success(`Take request sent for Librarian review`);
                            }}
                          >
                            Take Book
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {active === "doubts" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={handleDoubt} noValidate className="rounded-2xl border border-border bg-surface p-5 space-y-4">
            <div>
              <h3 className="font-display text-base font-bold">Ask a Subject Teacher</h3>
              <p className="text-xs text-muted-foreground">Select a subject, enter the topic, and attach a photo if needed</p>
            </div>

            <div className="space-y-1.5">
              <Label>
                Select Subject <span aria-hidden="true">*</span>
              </Label>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Select subject for doubt">
                {SCHOOL_SUBJECTS.map((subj) => {
                  const selected = doubtSubject === subj;
                  return (
                    <button
                      key={subj}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setDoubtSubject(subj)}
                      className={cn(
                        "min-h-9 rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                        selected
                          ? "border-primary bg-primary text-primary-foreground shadow-sm"
                          : "border-border bg-background text-foreground hover:bg-accent",
                      )}
                    >
                      {subj}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doubt-topic">
                Topic / Chapter <span aria-hidden="true">*</span>
              </Label>
              <Input
                id="doubt-topic"
                name="topic"
                value={doubtTopic}
                onChange={(e) => {
                  setDoubtTopic(e.target.value);
                  setDoubtError("");
                }}
                placeholder="e.g. Quadratic Equations — Exercise 4.3"
                required
                className="h-11 text-base sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doubt-question">
                Your Doubt <span aria-hidden="true">*</span>
              </Label>
              <Textarea
                id="doubt-question"
                name="question"
                value={doubtQ}
                onChange={(e) => {
                  setDoubtQ(e.target.value);
                  setDoubtError("");
                }}
                placeholder="Explain your question or which step is confusing..."
                rows={3}
                required
                className="text-base sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doubt-photo">Photo of Notebook / Question (Optional)</Label>
              <input
                ref={doubtPhotoRef}
                id="doubt-photo"
                name="photo"
                type="file"
                accept="image/*"
                onChange={handleDoubtPhoto}
                className="sr-only"
              />
              {doubtPhotoName ? (
                <div className="space-y-2 rounded-xl border border-primary/30 bg-kpi-sky/40 p-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-1.5 font-semibold text-foreground">
                      <Camera className="h-4 w-4 shrink-0 text-primary" />
                      <span className="truncate">{doubtPhotoName}</span>
                    </span>
                    <button
                      type="button"
                      onClick={clearDoubtPhoto}
                      aria-label="Remove doubt photo"
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {doubtPhotoUrl && (
                    <img
                      src={doubtPhotoUrl}
                      alt="Attached doubt preview"
                      className="max-h-36 w-full rounded-lg border border-border object-cover"
                    />
                  )}
                </div>
              ) : (
                <label
                  htmlFor="doubt-photo"
                  className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-background px-3 py-2.5 text-xs font-semibold text-primary transition-colors hover:border-primary/50 hover:bg-accent/50"
                >
                  <Camera className="h-4 w-4" />
                  Add Photo (Optional)
                </label>
              )}
            </div>

            {doubtError && (
              <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                {doubtError}
              </p>
            )}

            <Button type="submit" className="h-11 w-full rounded-xl font-semibold">
              Submit Doubt ({doubtSubject})
            </Button>
          </form>

          <div className="rounded-2xl border border-border bg-surface p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">My Doubts</h3>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-primary">
                {doubts.length} Doubts
              </span>
            </div>
            {doubts.map((d) => (
              <div key={d.id} className="rounded-xl border border-border p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-kpi-lavender px-2.5 py-0.5 text-[11px] font-bold text-primary">
                      {d.subject}
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">{d.time}</span>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-bold",
                      d.status === "Resolved"
                        ? "bg-kpi-mint text-status-present"
                        : "bg-kpi-peach text-status-leave",
                    )}
                  >
                    {d.status}
                  </span>
                </div>
                <p className="text-xs font-semibold text-primary">Topic: {d.topic}</p>
                <p className="text-sm font-medium">{d.question}</p>
                {d.photoUrl && (
                  <img
                    src={d.photoUrl}
                    alt={`Photo for ${d.topic}`}
                    className="max-h-36 rounded-lg border border-border object-cover"
                  />
                )}
                {!d.photoUrl && d.photoName && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2 py-0.5 text-[11px] font-medium text-primary">
                    <Camera className="h-3 w-3" /> {d.photoName}
                  </span>
                )}
                {d.reply && (
                  <p className="rounded-lg bg-kpi-mint/60 p-2.5 text-xs text-foreground">
                    Teacher Reply: {d.reply}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {active === "quiz" && (
        <div className="space-y-4">
          <StudentQuizView student={student} />
          {classQuizzes.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold">
                    Practice Quizzes ({student.className})
                  </h3>
                  {activeQuiz && (
                    <p className="text-xs text-muted-foreground">
                      {activeQuiz.subject} • {activeQuiz.unit} • {activeQuiz.topic}
                    </p>
                  )}
                </div>
                {activeAttempt && (
                  <span className="rounded-full bg-kpi-mint px-3 py-1 text-xs font-bold text-status-present">
                    Completed: {activeAttempt.score}/{activeAttempt.totalQuestions} ({activeAttempt.percentage}%)
                  </span>
                )}
              </div>

              <select
                aria-label="Select assigned quiz"
                value={activeQuiz?.id ?? ""}
                onChange={(e) => {
                  setSelectedQuizId(e.target.value);
                  setQuizAnswers({});
                }}
                className="h-9 w-full rounded-xl border border-border bg-background px-2.5 text-xs font-semibold"
              >
                {classQuizzes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.subject}: {q.title} ({q.questions.length} MCQs)
                  </option>
                ))}
              </select>

              {activeQuiz && (
                <>
                  {activeQuiz.questions.map((q, idx) => (
                    <div key={q.id} className="space-y-2 rounded-xl border border-border p-3.5">
                      <p className="text-sm font-semibold">{idx + 1}. {q.question}</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {q.options.map((opt, oi) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setQuizAnswers((p) => ({ ...p, [q.id]: oi }))}
                            className={cn(
                              "rounded-lg border px-3 py-2 text-left text-xs font-medium",
                              quizAnswers[q.id] === oi
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-background",
                            )}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  <Button
                    type="button"
                    onClick={() => {
                      const ans = activeQuiz.questions.map((q) => quizAnswers[q.id] ?? -1);
                      const res = submitQuizAttempt({
                        quizId: activeQuiz.id,
                        studentId: student.id,
                        answers: ans,
                      });
                      if (res) {
                        toast.success(`Quiz completed! Score: ${res.score}/${res.totalQuestions} (${res.percentage}%)`);
                      }
                    }}
                    className="rounded-xl"
                  >
                    {activeAttempt ? "Resubmit Practice Quiz" : "Submit Practice Quiz"}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {active === "lms" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold">Live Online Classes</h3>
                <p className="text-xs text-muted-foreground">Interactive subject sessions for {student.className}</p>
              </div>
              <span className="rounded-full bg-kpi-sky px-2.5 py-0.5 text-xs font-bold text-primary">
                {onlineClasses.length} Scheduled
              </span>
            </div>
            <div className="space-y-2">
              {onlineClasses.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                  No online classes scheduled yet for {student.className}.
                </p>
              ) : (
                onlineClasses.map((oc) => (
                  <div key={oc.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{oc.title}</p>
                      <p className="text-xs text-muted-foreground">{oc.time} &bull; {oc.platform}</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => toast.info(`Joining ${oc.platform}: ${oc.title}`)}
                      className="min-h-9 shrink-0 rounded-lg"
                    >
                      <Video className="mr-1.5 h-3.5 w-3.5" /> Join
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold">Subject LMS Modules</h3>
                <p className="text-xs text-muted-foreground">Chapter progress &amp; syllabus shared by teachers</p>
              </div>
              <button
                type="button"
                onClick={() => setActive("library")}
                className="text-xs font-bold text-primary hover:underline"
              >
                All Notes &rarr;
              </button>
            </div>
            <div className="space-y-2.5">
              {lessonPlans.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                  No LMS modules or lesson plans added yet for {student.className}.
                </p>
              ) : (
                lessonPlans.map((plan) => {
                  const subMaterials = materials.filter((m) => m.subject === plan.subject).length;
                  return (
                    <div key={plan.id} className="space-y-2 rounded-xl border border-border bg-background p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-bold text-primary">
                              {plan.subject}
                            </span>
                            <span className="text-[11px] text-muted-foreground">{plan.term}</span>
                          </div>
                          <p className="mt-1 text-xs font-bold text-foreground">{plan.unit}</p>
                        </div>
                        <span className="shrink-0 text-xs font-extrabold text-primary">{plan.progress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${plan.progress}%` }} />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Target: {plan.targetDate} &bull; {subMaterials} Files</span>
                        <button
                          type="button"
                          onClick={() => setActive("quiz")}
                          className="font-bold text-primary hover:underline"
                        >
                          Practice Quiz &rarr;
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {active === "exams" && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-primary p-4 text-primary-foreground space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-brand-gold">Examination &amp; Admit Status</span>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold">
                {studentHallTicket?.status === "Released" ? "Hall Ticket Released" : "Pending"}
              </span>
            </div>
            <h3 className="font-display text-lg font-bold">
              {studentHallTicket?.examTitle ?? "Term Examination Details"}
            </h3>
            <p className="text-xs text-primary-foreground/85">
              {student.name} &bull; {student.className} &bull; Roll No: {student.rollNo}
              {studentHallTicket?.hallTicketNo ? ` • Ticket ${studentHallTicket.hallTicketNo}` : ""}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-base font-bold">Hall Ticket &amp; Exam Access</h4>
              <Button size="sm" variant="outline" onClick={() => setActive("hallticket")}>
                <FileCheck2 className="mr-1.5 h-3.5 w-3.5" /> Open Hall Ticket
              </Button>
            </div>
            {studentHallTicket?.status === "Released" ? (
              <div className="rounded-xl border border-primary/30 bg-kpi-sky/30 p-3 text-xs space-y-1">
                <p className="font-bold text-foreground">{studentHallTicket.examTitle}</p>
                <p className="text-muted-foreground">
                  Center: {studentHallTicket.examCenter} &bull; Ticket {studentHallTicket.hallTicketNo}
                </p>
                {studentHallTicket.remarks && (
                  <p className="text-muted-foreground">{studentHallTicket.remarks}</p>
                )}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                No exam schedule or hall ticket has been released yet for {student.name}.
              </p>
            )}
          </div>
        </div>
      )}

      {active === "hallticket" && (
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-4">
          {studentHallTicket?.status === "Released" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold">
                    {studentHallTicket.examTitle} Hall Ticket ({studentHallTicket.hallTicketNo})
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {student.name} • {student.className} • Roll No: {student.rollNo} • {studentHallTicket.examCenter}
                  </p>
                  {studentHallTicket.releasedBy && (
                    <p className="text-[11px] text-status-present font-semibold">
                      Released on {studentHallTicket.releasedAt} by {studentHallTicket.releasedBy}
                    </p>
                  )}
                </div>
                <Button size="sm" onClick={() => window.print()}>
                  <Download className="mr-1.5 h-4 w-4" /> Print
                </Button>
              </div>
              <div className="divide-y divide-border rounded-xl border border-border text-sm">
                {studentHallTicket.examSchedule.map((ex) => (
                  <div key={ex.subject} className="flex justify-between px-4 py-2.5">
                    <span className="font-semibold">{ex.subject}</span>
                    <span className="text-muted-foreground">
                      {ex.date} • {ex.time}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-2 py-4 text-center">
              <FileCheck2 className="mx-auto h-8 w-8 text-muted-foreground" />
              <h3 className="font-display text-base font-bold">Hall Ticket Not Released Yet</h3>
              <p className="text-xs text-muted-foreground">
                Status for {student.name} ({student.className}):{" "}
                <strong>{studentHallTicket?.status ?? "Pending Generation"}</strong>. It will be visible here once your Class Teacher releases the class hall tickets.
              </p>
            </div>
          )}
        </div>
      )}

      {active === "assignments" && <StudentAssignmentsView student={student} />}

      {active === "receipts" && <StudentReceiptsView student={student} />}

      {active === "feedback" && <StudentFeedbackView student={student} />}
    </div>
  );
}