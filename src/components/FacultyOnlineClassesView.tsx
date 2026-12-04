import { useMemo, useState, type FormEvent } from "react";
import { Check, ExternalLink, Lock, Pencil, Play, Video, X } from "lucide-react";
import { toast } from "sonner";
import type { OnlineClassSession } from "@/lib/erp-services-data";
import { formatAttendanceDateLabel, getLocalTodayIso } from "@/lib/erp-seed";
import { useErp } from "@/lib/erp-store";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

const SUBJECT_OPTIONS = ["Mathematics", "Science", "English", "Social Studies", "Hindi"];
const PLATFORMS: Array<OnlineClassSession["platform"]> = ["Google Meet", "Zoom"];

export function FacultyOnlineClassesView() {
  const { students, onlineClasses, addOnlineClass, updateOnlineClassLink, startOnlineClass } =
    useErp();

  const classOptions = useMemo(
    () =>
      Array.from(
        new Set([...students.map((s) => s.className), ...onlineClasses.map((o) => o.className)]),
      ),
    [onlineClasses, students],
  );

  // Filters
  const [filterClass, setFilterClass] = useState<string>("ALL");
  const [filterSubject, setFilterSubject] = useState<string>("ALL");

  // Create Online Class Form
  const [formClass, setFormClass] = useState<string>(classOptions[0] ?? "Class X - A");
  const [formSubject, setFormSubject] = useState<string>("Mathematics");
  const [formTitle, setFormTitle] = useState<string>("");
  const [formDate, setFormDate] = useState<string>(getLocalTodayIso());
  const [formTime, setFormTime] = useState<string>("05:00 PM");
  const [formPlatform, setFormPlatform] = useState<OnlineClassSession["platform"]>("Google Meet");
  const [formLink, setFormLink] = useState<string>("");

  // Edit Link Before Start
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPlatform, setEditPlatform] = useState<OnlineClassSession["platform"]>("Google Meet");
  const [editLink, setEditLink] = useState<string>("");
  const [editDate, setEditDate] = useState<string>("");
  const [editTime, setEditTime] = useState<string>("");

  const filteredSessions = useMemo(
    () =>
      onlineClasses.filter((oc) => {
        if (filterClass !== "ALL" && oc.className !== filterClass) return false;
        if (filterSubject !== "ALL" && oc.subject !== filterSubject) return false;
        return true;
      }),
    [filterClass, filterSubject, onlineClasses],
  );

  const handleCreateSession = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = formTitle.trim();
    const cleanLink = formLink.trim();
    if (!cleanTitle || !cleanLink) {
      toast.error("Please enter class topic and Meet/Zoom link");
      return;
    }

    addOnlineClass({
      className: formClass,
      subject: formSubject,
      title: cleanTitle,
      date: formDate,
      time: formTime.trim() || "05:00 PM",
      platform: formPlatform,
      link: cleanLink,
    });
    setFormTitle("");
    setFormLink("");
    toast.success(`Online ${formPlatform} class scheduled for ${formClass} (${formSubject})`);
  };

  const beginEditLink = (oc: OnlineClassSession) => {
    if (oc.status !== "Scheduled") return;
    setEditingId(oc.id);
    setEditPlatform(oc.platform);
    setEditLink(oc.link);
    setEditDate(oc.date);
    setEditTime(oc.time);
  };

  const handleSaveEditLink = (oc: OnlineClassSession) => {
    const cleanLink = editLink.trim();
    if (!cleanLink) {
      toast.error("Meeting link cannot be empty");
      return;
    }
    updateOnlineClassLink(oc.id, {
      platform: editPlatform,
      link: cleanLink,
      date: editDate,
      time: editTime.trim() || oc.time,
    });
    setEditingId(null);
    toast.success(`Updated ${editPlatform} link for "${oc.title}"`);
  };

  return (
    <div className="grid w-full grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
      {/* Create Online Class Form */}
      <form
        onSubmit={handleCreateSession}
        className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center gap-2">
          <Video className="h-4 w-4 shrink-0 text-primary" />
          <h3 className="font-display text-base font-bold">Schedule Online Class</h3>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 space-y-1">
            <Label htmlFor="oc-class" className="text-xs font-semibold">
              Class
            </Label>
            <select
              id="oc-class"
              value={formClass}
              onChange={(e) => setFormClass(e.target.value)}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-2.5 text-xs sm:text-sm font-medium"
            >
              {classOptions.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0 space-y-1">
            <Label htmlFor="oc-subject" className="text-xs font-semibold">
              Subject
            </Label>
            <select
              id="oc-subject"
              value={formSubject}
              onChange={(e) => setFormSubject(e.target.value)}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-2.5 text-xs sm:text-sm font-medium"
            >
              {SUBJECT_OPTIONS.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="oc-title" className="text-xs font-semibold">
            Class Topic / Title
          </Label>
          <Input
            id="oc-title"
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            placeholder="e.g. Trigonometry Live Problem Solving"
            className="h-9 text-xs sm:text-sm"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 space-y-1">
            <Label htmlFor="oc-date" className="text-xs font-semibold">
              Date
            </Label>
            <input
              id="oc-date"
              type="date"
              value={formDate}
              onChange={(e) => {
                if (e.target.value) setFormDate(e.target.value);
              }}
              className="h-9 w-full min-w-0 rounded-xl border border-input bg-background px-2.5 text-xs font-medium"
              required
            />
          </div>
          <div className="min-w-0 space-y-1">
            <Label htmlFor="oc-time" className="text-xs font-semibold">
              Time
            </Label>
            <Input
              id="oc-time"
              value={formTime}
              onChange={(e) => setFormTime(e.target.value)}
              placeholder="05:00 PM"
              className="h-9 text-xs sm:text-sm"
              required
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="oc-platform" className="text-xs font-semibold">
            Meeting Platform
          </Label>
          <select
            id="oc-platform"
            value={formPlatform}
            onChange={(e) => setFormPlatform(e.target.value as OnlineClassSession["platform"])}
            className="h-9 w-full min-w-0 rounded-xl border border-input bg-background px-2.5 text-xs sm:text-sm font-medium"
          >
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="oc-link" className="text-xs font-semibold">
            Google Meet / Zoom Link
          </Label>
          <Input
            id="oc-link"
            type="url"
            value={formLink}
            onChange={(e) => setFormLink(e.target.value)}
            placeholder={
              formPlatform === "Zoom"
                ? "https://zoom.us/j/123456789"
                : "https://meet.google.com/abc-defg-hij"
            }
            className="h-9 text-xs sm:text-sm"
            required
          />
        </div>

        <Button type="submit" className="w-full rounded-xl">
          Schedule Online Class
        </Button>
      </form>

      {/* Online Sessions List */}
      <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold">
              Online Classroom Sessions ({filteredSessions.length})
            </h3>
            <p className="text-xs text-muted-foreground">
              Meet/Zoom links can be edited anytime before the class starts
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="oc-filter-class"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Class
            </label>
            <select
              id="oc-filter-class"
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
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
              htmlFor="oc-filter-subject"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Subject
            </label>
            <select
              id="oc-filter-subject"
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
        </div>

        {filteredSessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background/60 p-5 text-center text-xs text-muted-foreground">
            No online classes match the selected class & subject.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredSessions.map((oc) => {
              const isEditing = editingId === oc.id;
              const canEdit = oc.status === "Scheduled";

              return (
                <div
                  key={oc.id}
                  className="min-w-0 rounded-xl border border-border bg-background/40 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-kpi-sky px-2 py-0.5 text-[10px] font-bold text-primary">
                          {oc.className}
                        </span>
                        <span className="rounded-md bg-secondary px-2 py-0.5 text-[10px] font-semibold">
                          {oc.subject}
                        </span>
                        <span className="rounded-md bg-kpi-lavender px-2 py-0.5 text-[10px] font-bold text-primary">
                          {oc.platform}
                        </span>
                      </div>
                      <p className="mt-1 font-display text-sm font-bold break-words">{oc.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatAttendanceDateLabel(oc.date)} • {oc.time}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                        oc.status === "Live"
                          ? "bg-kpi-mint text-status-present"
                          : oc.status === "Scheduled"
                            ? "bg-kpi-peach text-status-leave"
                            : "bg-secondary text-muted-foreground",
                      )}
                    >
                      {oc.status}
                    </span>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2 border-t border-border pt-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          aria-label="Edit meeting platform"
                          value={editPlatform}
                          onChange={(e) =>
                            setEditPlatform(e.target.value as OnlineClassSession["platform"])
                          }
                          className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs font-semibold"
                        >
                          {PLATFORMS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                        <Input
                          aria-label="Edit class time"
                          value={editTime}
                          onChange={(e) => setEditTime(e.target.value)}
                          className="h-8 text-xs"
                        />
                      </div>
                      <input
                        type="date"
                        aria-label="Edit class date"
                        value={editDate}
                        onChange={(e) => {
                          if (e.target.value) setEditDate(e.target.value);
                        }}
                        className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs font-medium"
                      />
                      <Input
                        aria-label="Edit meeting link"
                        type="url"
                        value={editLink}
                        onChange={(e) => setEditLink(e.target.value)}
                        className="h-8 text-xs"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold hover:bg-accent"
                        >
                          <X className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEditLink(oc)}
                          className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Save Link
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <a
                        href={oc.link}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1.5 rounded-lg bg-secondary/50 px-2.5 py-1.5 text-xs font-medium text-primary hover:underline break-all"
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        <span>{oc.link}</span>
                      </a>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        {canEdit ? (
                          <button
                            type="button"
                            aria-label={`Edit link for ${oc.title}`}
                            onClick={() => beginEditLink(oc)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-semibold hover:bg-accent"
                          >
                            <Pencil className="h-3 w-3 text-primary" />
                            Edit Link
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                            <Lock className="h-3 w-3" />
                            Started — link locked
                          </span>
                        )}

                        {oc.status === "Scheduled" ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              startOnlineClass(oc.id);
                              toast.success(`Started ${oc.platform} room: ${oc.title}`);
                            }}
                          >
                            <Play className="mr-1 h-3.5 w-3.5" />
                            Start Class
                          </Button>
                        ) : (
                          <a
                            href={oc.link}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-status-present px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Join Live Room
                          </a>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
