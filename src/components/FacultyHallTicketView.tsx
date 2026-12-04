import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  Lock,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { DEFAULT_HALL_TICKET_SCHEDULE, type HallTicketRecord } from "@/lib/erp-services-data";
import { useErp } from "@/lib/erp-store";
import { buildTextPdfBytes } from "@/lib/pdf-preview";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

function createHallTicketPdfUrl(ticket: HallTicketRecord): {
  url: string;
  isRevocable: boolean;
} {
  const lines = [
    "MERLINFLOW SCHOOL ERP - OFFICIAL EXAMINATION HALL TICKET",
    "==================================================================",
    `Hall Ticket No : ${ticket.hallTicketNo}`,
    `Examination    : ${ticket.examTitle}`,
    `Exam Center    : ${ticket.examCenter}`,
    `Student Name   : ${ticket.studentName}   (Roll No: ${ticket.rollNo})`,
    `Admission No   : ${ticket.admissionNo}   |   Class: ${ticket.className}`,
    `Attendance     : ${ticket.attendancePct}%   |   Fee Clearance: ${ticket.feeClearance}`,
    "------------------------------------------------------------------",
    "EXAMINATION TIMETABLE",
    ...ticket.examSchedule.map((ex) => `  - ${ex.subject} : ${ex.date} (${ex.time})`),
    "------------------------------------------------------------------",
    `Status         : ${ticket.status.toUpperCase()}`,
    ...(ticket.releasedBy
      ? [`Released By    : ${ticket.releasedBy} on ${ticket.releasedAt ?? ""}`]
      : []),
  ];
  const bytes = buildTextPdfBytes(lines);
  if (typeof URL.createObjectURL === "function") {
    const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
    return { url: URL.createObjectURL(blob), isRevocable: true };
  }
  return { url: "data:application/pdf;charset=utf-8,hallticket", isRevocable: false };
}

export function FacultyHallTicketView() {
  const {
    facultyAccess,
    students,
    hallTickets: rawHallTickets,
    generateHallTicket,
    releaseHallTickets,
    revokeHallTicket,
  } = useErp();

  const hallTickets = useMemo(
    () => (Array.isArray(rawHallTickets) ? rawHallTickets : []),
    [rawHallTickets],
  );

  const assignedClass = facultyAccess.isClassTeacher ? facultyAccess.classTeacherOf : null;

  const [examTitle, setExamTitle] = useState("Term Exam – II");
  const [examCenter, setExamCenter] = useState("Main Academic Block • Hall 201");
  const [previewTicket, setPreviewTicket] = useState<HallTicketRecord | null>(null);
  const [previewPdf, setPreviewPdf] = useState<{ url: string; isRevocable: boolean } | null>(null);

  useEffect(() => {
    if (!previewTicket) {
      setPreviewPdf(null);
      return;
    }
    const created = createHallTicketPdfUrl(previewTicket);
    setPreviewPdf(created);
    return () => {
      if (created.isRevocable) URL.revokeObjectURL(created.url);
    };
  }, [previewTicket]);

  const classStudents = useMemo(
    () =>
      assignedClass
        ? students.filter((s) => s.className === assignedClass).sort((a, b) => a.rollNo - b.rollNo)
        : [],
    [assignedClass, students],
  );

  const rows = useMemo(
    () =>
      classStudents.map((stu) => {
        const ticket = hallTickets.find((t) => t.studentId === stu.id);
        return { student: stu, ticket };
      }),
    [classStudents, hallTickets],
  );

  const stats = useMemo(() => {
    let released = 0;
    let generated = 0;
    let pending = 0;
    for (const r of rows) {
      if (r.ticket?.status === "Released") released += 1;
      else if (r.ticket?.status === "Generated") generated += 1;
      else pending += 1;
    }
    return { total: rows.length, released, generated, pending };
  }, [rows]);

  if (!assignedClass) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-6 text-center space-y-2">
        <Lock className="mx-auto h-8 w-8 text-muted-foreground" />
        <h2 className="font-display text-base font-bold">Class Teacher Assignment Required</h2>
        <p className="mx-auto max-w-md text-xs text-muted-foreground">
          Hall Ticket Management is restricted to faculty members assigned as Class Teachers.
        </p>
      </div>
    );
  }

  const handleGenerateAll = () => {
    for (const { student } of rows) {
      generateHallTicket({
        studentId: student.id,
        examTitle: examTitle.trim() || "Term Exam – II",
        examCenter: examCenter.trim() || "Main Academic Block",
      });
    }
    toast.success(`Generated hall tickets for all ${rows.length} students in ${assignedClass}`);
  };

  const handleReleaseAll = () => {
    const targetIds = rows.map((r) => r.student.id);
    releaseHallTickets(targetIds);
    toast.success(`Released hall tickets to Student & Parent Portal for ${assignedClass}`);
  };

  return (
    <div className="space-y-4 min-w-0">
      {/* Preview Modal */}
      {previewTicket && previewPdf && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Hall Ticket Preview - ${previewTicket.studentName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"
        >
          <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/40 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold">
                  {previewTicket.examTitle} — {previewTicket.studentName} (
                  {previewTicket.hallTicketNo})
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {previewTicket.className} • Roll No: {previewTicket.rollNo} •{" "}
                  {previewTicket.examCenter}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <a
                  href={previewPdf.url}
                  download={`hallticket_${previewTicket.hallTicketNo}.pdf`}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </a>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewTicket(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-4 space-y-3">
              <div className="divide-y divide-border rounded-xl border border-border text-xs">
                {(previewTicket.examSchedule.length > 0
                  ? previewTicket.examSchedule
                  : DEFAULT_HALL_TICKET_SCHEDULE
                ).map((ex) => (
                  <div key={ex.subject} className="flex justify-between px-3 py-2">
                    <span className="font-semibold">{ex.subject}</span>
                    <span className="text-muted-foreground">
                      {ex.date} • {ex.time}
                    </span>
                  </div>
                ))}
              </div>
              <iframe
                title={`Hall Ticket PDF - ${previewTicket.studentName}`}
                src={previewPdf.url}
                className="h-60 w-full rounded-xl border border-border bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* Module Header & Controls */}
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-primary" /> Hall Ticket Management —{" "}
              {assignedClass}
            </h2>
            <p className="text-xs text-muted-foreground">
              Generate, verify eligibility, and release hall tickets for your assigned class.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint px-3 py-1 text-[11px] font-bold text-status-present">
            <ShieldCheck className="h-3.5 w-3.5" /> Class Teacher Only
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-kpi-sky p-2.5">
            <p className="text-[11px] text-muted-foreground">Total Class</p>
            <p className="font-display text-lg font-extrabold text-primary">{stats.total}</p>
          </div>
          <div className="rounded-xl bg-kpi-mint p-2.5">
            <p className="text-[11px] text-muted-foreground">Released</p>
            <p className="font-display text-lg font-extrabold text-status-present">
              {stats.released}
            </p>
          </div>
          <div className="rounded-xl bg-kpi-peach p-2.5">
            <p className="text-[11px] text-muted-foreground">Pending Release</p>
            <p className="font-display text-lg font-extrabold text-brand-gold">
              {stats.generated + stats.pending}
            </p>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="ht-exam-title" className="mb-1 block text-xs font-semibold">
              Examination Title
            </label>
            <Input
              id="ht-exam-title"
              aria-label="Examination Title"
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="ht-exam-center" className="mb-1 block text-xs font-semibold">
              Hall / Exam Center
            </label>
            <Input
              id="ht-exam-center"
              aria-label="Exam Center"
              value={examCenter}
              onChange={(e) => setExamCenter(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={handleGenerateAll}>
            <Sparkles className="mr-1.5 h-3.5 w-3.5 text-primary" /> Generate All ({assignedClass})
          </Button>
          <Button type="button" size="sm" onClick={handleReleaseAll}>
            <Send className="mr-1.5 h-3.5 w-3.5" /> Release All Hall Tickets
          </Button>
        </div>
      </div>

      {/* Student Hall Ticket Cards */}
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-2.5">
        <h3 className="font-display text-base font-bold">
          {assignedClass} Student Hall Tickets ({rows.length})
        </h3>
        {rows.map(({ student, ticket }) => {
          const status = ticket?.status ?? "Draft";
          return (
            <div
              key={student.id}
              className="rounded-xl border border-border bg-background/60 p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold">
                    {student.name} • Roll #{student.rollNo}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Adm {student.admissionNo} • Att {student.attendancePct}% • Fee:{" "}
                    {student.feePending > 0 ? "Pending" : "Cleared"}
                    {ticket ? ` • No: ${ticket.hallTicketNo}` : ""}
                  </p>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                    status === "Released"
                      ? "bg-kpi-mint text-status-present"
                      : status === "Generated"
                        ? "bg-kpi-sky text-primary"
                        : "bg-kpi-peach text-brand-gold",
                  )}
                >
                  {status}
                </span>
              </div>

              {ticket?.releasedBy && status === "Released" && (
                <p className="text-[11px] text-status-present">
                  Released on {ticket.releasedAt} by {ticket.releasedBy}
                </p>
              )}

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {status === "Draft" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      generateHallTicket({
                        studentId: student.id,
                        examTitle: examTitle.trim() || "Term Exam – II",
                        examCenter: examCenter.trim() || "Main Academic Block",
                      });
                      toast.success(`Generated hall ticket for ${student.name}`);
                    }}
                  >
                    <Printer className="mr-1 h-3.5 w-3.5" /> Generate
                  </Button>
                )}

                {status !== "Released" && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      releaseHallTickets([student.id]);
                      toast.success(`Released hall ticket for ${student.name}`);
                    }}
                  >
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Release Ticket
                  </Button>
                )}

                {ticket && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPreviewTicket(ticket)}
                  >
                    <Eye className="mr-1 h-3.5 w-3.5" /> Preview / PDF
                  </Button>
                )}

                {ticket && status === "Released" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="text-muted-foreground"
                    onClick={() => {
                      revokeHallTicket(ticket.id);
                      toast.info(`Placed ${student.name}'s hall ticket on hold`);
                    }}
                  >
                    Hold Release
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
