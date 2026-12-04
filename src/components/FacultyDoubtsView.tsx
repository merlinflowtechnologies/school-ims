import { useMemo, useState } from "react";
import { ImagePlus, MessageCircleQuestion, Pencil, Send, X } from "lucide-react";
import { toast } from "sonner";
import { useErp } from "@/lib/erp-store";
import { readFileAsDataOrBlobUrl } from "@/lib/file-utils";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const SUBJECT_OPTIONS = ["Mathematics", "Science", "English", "Social Studies", "Hindi"];

export function FacultyDoubtsView() {
  const { students, doubts, replyStudentDoubt } = useErp();

  const classOptions = useMemo(
    () =>
      Array.from(new Set([...students.map((s) => s.className), ...doubts.map((d) => d.className)])),
    [doubts, students],
  );

  // Class-wise, Subject-wise, Student-wise filters
  const [filterClass, setFilterClass] = useState<string>("ALL");
  const [filterSubject, setFilterSubject] = useState<string>("ALL");
  const [filterStudentId, setFilterStudentId] = useState<string>("ALL");

  // Reply drafts (text + optional photo per doubt ID)
  const [replyDraft, setReplyDraft] = useState<Record<string, string>>({});
  const [photoDraft, setPhotoDraft] = useState<Record<string, { name: string; url: string }>>({});
  const [reopeningId, setReopeningId] = useState<string | null>(null);

  const studentOptions = useMemo(
    () => (filterClass === "ALL" ? students : students.filter((s) => s.className === filterClass)),
    [filterClass, students],
  );

  const handleClassFilterChange = (nextClass: string) => {
    setFilterClass(nextClass);
    if (nextClass === "ALL") return;
    const stillValid = students.some((s) => s.id === filterStudentId && s.className === nextClass);
    if (!stillValid) setFilterStudentId("ALL");
  };

  const filteredDoubts = useMemo(() => {
    const selectedStudent = students.find((s) => s.id === filterStudentId);
    return doubts.filter((d) => {
      if (filterClass !== "ALL" && d.className !== filterClass) return false;
      if (filterSubject !== "ALL" && d.subject !== filterSubject) return false;
      if (filterStudentId !== "ALL") {
        const matchesId = d.studentId && d.studentId === filterStudentId;
        const matchesName =
          selectedStudent &&
          d.studentName === selectedStudent.name &&
          d.className === selectedStudent.className;
        if (!matchesId && !matchesName) return false;
      }
      return true;
    });
  }, [doubts, filterClass, filterStudentId, filterSubject, students]);

  const handleSendReply = (doubtId: string, studentName: string) => {
    const text = replyDraft[doubtId]?.trim() ?? "";
    const photo = photoDraft[doubtId];
    if (!text && !photo) {
      toast.error("Please enter a text explanation or attach a solution photo");
      return;
    }

    replyStudentDoubt(doubtId, {
      ...(text ? { text } : {}),
      ...(photo ? { photoName: photo.name, photoUrl: photo.url } : {}),
    });
    setReopeningId(null);
    setReplyDraft((p) => {
      const next = { ...p };
      delete next[doubtId];
      return next;
    });
    setPhotoDraft((p) => {
      const next = { ...p };
      delete next[doubtId];
      return next;
    });
    toast.success(`Reply sent to ${studentName}`);
  };

  return (
    <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageCircleQuestion className="h-4 w-4 shrink-0 text-primary" />
          <div>
            <h3 className="font-display text-base font-bold">Student Doubt Desk</h3>
            <p className="text-xs text-muted-foreground">
              Filter class-wise, subject-wise & student-wise and reply with text or photos
            </p>
          </div>
        </div>
        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
          {filteredDoubts.length} Doubt{filteredDoubts.length === 1 ? "" : "s"}
        </span>
      </div>

      {/* Class, Subject & Student Filters */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="min-w-0 space-y-1">
          <label
            htmlFor="dbt-filter-class"
            className="block text-[11px] font-medium text-muted-foreground"
          >
            Class
          </label>
          <select
            id="dbt-filter-class"
            value={filterClass}
            onChange={(e) => handleClassFilterChange(e.target.value)}
            className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2.5 text-xs font-semibold"
          >
            <option value="ALL">All Classes</option>
            {classOptions.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0 space-y-1">
          <label
            htmlFor="dbt-filter-subject"
            className="block text-[11px] font-medium text-muted-foreground"
          >
            Subject
          </label>
          <select
            id="dbt-filter-subject"
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2.5 text-xs font-semibold"
          >
            <option value="ALL">All Subjects</option>
            {SUBJECT_OPTIONS.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0 space-y-1">
          <label
            htmlFor="dbt-filter-student"
            className="block text-[11px] font-medium text-muted-foreground"
          >
            Student
          </label>
          <select
            id="dbt-filter-student"
            value={filterStudentId}
            onChange={(e) => setFilterStudentId(e.target.value)}
            className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2.5 text-xs font-semibold"
          >
            <option value="ALL">All Students</option>
            {studentOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredDoubts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-background/60 p-5 text-center text-xs text-muted-foreground">
          No student doubts match the selected Class, Subject, and Student.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredDoubts.map((d) => {
            const isReplying = d.status !== "Resolved" || reopeningId === d.id;
            const pendingPhoto = photoDraft[d.id];

            return (
              <div
                key={d.id}
                className="min-w-0 rounded-xl border border-border bg-background/40 p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                    <span className="text-foreground">{d.studentName}</span>
                    <span className="rounded-md bg-kpi-sky px-2 py-0.5 text-[10px] font-bold text-primary">
                      {d.className}
                    </span>
                    <span className="rounded-md bg-secondary px-2 py-0.5 text-[10px] font-semibold">
                      {d.subject}
                    </span>
                    <span className="text-[11px] font-normal text-muted-foreground">
                      • {d.time}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                      d.status === "Resolved"
                        ? "bg-kpi-mint text-status-present"
                        : "bg-kpi-peach text-status-leave",
                    )}
                  >
                    {d.status}
                  </span>
                </div>

                <p className="text-sm font-medium break-words">{d.question}</p>

                {!isReplying ? (
                  <div className="rounded-xl bg-kpi-mint/50 p-3 space-y-2 text-xs">
                    {d.reply && (
                      <p className="font-medium text-foreground break-words">
                        Faculty Reply: {d.reply}
                      </p>
                    )}
                    {d.replyPhotoUrl && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-semibold text-muted-foreground">
                          Attached Solution Photo: {d.replyPhotoName}
                        </p>
                        <img
                          src={d.replyPhotoUrl}
                          alt={d.replyPhotoName ?? "Doubt solution photo"}
                          className="max-h-48 w-auto max-w-full rounded-lg border border-border object-contain bg-surface"
                        />
                      </div>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setReopeningId(d.id);
                          setReplyDraft((p) => ({ ...p, [d.id]: d.reply ?? "" }));
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold hover:bg-accent"
                      >
                        <Pencil className="h-3 w-3 text-primary" />
                        Update Reply
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 border-t border-border pt-2.5">
                    <Input
                      aria-label={`Reply to ${d.studentName}`}
                      value={replyDraft[d.id] ?? ""}
                      onChange={(e) => setReplyDraft((p) => ({ ...p, [d.id]: e.target.value }))}
                      placeholder="Write explanation or attach photo solution..."
                      className="h-9 text-xs sm:text-sm"
                    />

                    {pendingPhoto && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-2.5 py-1.5 text-xs">
                        <span className="truncate font-medium">Photo: {pendingPhoto.name}</span>
                        <button
                          type="button"
                          aria-label={`Remove photo for ${d.studentName}`}
                          onClick={() =>
                            setPhotoDraft((p) => {
                              const next = { ...p };
                              delete next[d.id];
                              return next;
                            })
                          }
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold hover:bg-accent">
                        <ImagePlus className="h-3.5 w-3.5 text-primary" />
                        <span>{pendingPhoto ? "Change Photo" : "Attach Photo"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          aria-label={`Attach photo reply for ${d.studentName}`}
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            readFileAsDataOrBlobUrl(file, ({ name, url }) => {
                              setPhotoDraft((p) => ({ ...p, [d.id]: { name, url } }));
                            });
                          }}
                        />
                      </label>

                      <div className="flex items-center gap-1.5">
                        {reopeningId === d.id && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setReopeningId(null)}
                          >
                            Cancel
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleSendReply(d.id, d.studentName)}
                        >
                          <Send className="mr-1 h-3.5 w-3.5" />
                          Reply
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
