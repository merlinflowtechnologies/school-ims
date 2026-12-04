import { useMemo, useState, type FormEvent } from "react";
import { Bell, Lock, Megaphone, Plus, Search, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useErp } from "@/lib/erp-store";
import type { NoticeItem } from "@/lib/erp-types";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

type NoticeScopeFilter = "All" | "Admin" | "MyClass";

export function FacultyNoticeBoardView() {
  const { notices: rawNotices, facultyAccess, addNotice, deleteNotice } = useErp();
  const notices = useMemo(() => (Array.isArray(rawNotices) ? rawNotices : []), [rawNotices]);

  const assignedClass = facultyAccess.isClassTeacher ? facultyAccess.classTeacherOf : null;

  // Class teacher notice composer state
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<NoticeItem["category"]>("Event");
  const [priority, setPriority] = useState<"Normal" | "Important">("Normal");

  // Feed filters
  const [scopeFilter, setScopeFilter] = useState<NoticeScopeFilter>("All");
  const [catFilter, setCatFilter] = useState<"All" | NoticeItem["category"]>("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Faculty receives official Admin notices (All / Faculty) + notices for their own assigned class
  const visibleToFaculty = useMemo(
    () =>
      notices.filter((n) => {
        if (n.className) {
          return Boolean(assignedClass && n.className === assignedClass);
        }
        return n.audience === "All" || n.audience === "Faculty" || n.senderRole === "Admin";
      }),
    [assignedClass, notices],
  );

  const filteredNotices = useMemo(
    () =>
      visibleToFaculty.filter((n) => {
        const isClassNotice = Boolean(n.className);
        if (scopeFilter === "Admin" && isClassNotice) return false;
        if (scopeFilter === "MyClass" && (!assignedClass || n.className !== assignedClass)) {
          return false;
        }
        if (catFilter !== "All" && n.category !== catFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          if (!n.title.toLowerCase().includes(q) && !n.body.toLowerCase().includes(q)) {
            return false;
          }
        }
        return true;
      }),
    [assignedClass, catFilter, scopeFilter, searchQuery, visibleToFaculty],
  );

  const handlePublishClassNotice = (e: FormEvent) => {
    e.preventDefault();
    if (!assignedClass) return;
    if (!title.trim() || !body.trim()) {
      toast.error("Please enter both a notice title and details.");
      return;
    }

    addNotice({
      title: title.trim(),
      body: body.trim(),
      audience: "Class",
      category,
      className: assignedClass,
      publishedBy: `${facultyAccess.facultyName} (Class Teacher)`,
      senderRole: "Class Teacher",
      priority,
    });
    setTitle("");
    setBody("");
    setPriority("Normal");
    toast.success(`Notice published exclusively to ${assignedClass} students & parents.`);
  };

  return (
    <div className="space-y-4 min-w-0">
      {/* Header */}
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" /> Notice Board
            </h2>
            <p className="text-xs text-muted-foreground">
              View official School Administration notices and manage class-specific announcements.
            </p>
          </div>
          {assignedClass ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-kpi-mint px-3 py-1 text-[11px] font-bold text-status-present">
              <ShieldCheck className="h-3.5 w-3.5" /> Class Teacher Publisher: {assignedClass}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold text-muted-foreground">
              <Lock className="h-3 w-3" /> Official Receiver Only
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)]">
        {/* Left: Publish to Assigned Class (Class Teachers) OR Policy Info */}
        <div className="min-w-0">
          {assignedClass ? (
            <form
              onSubmit={handlePublishClassNotice}
              className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
            >
              <div>
                <h3 className="font-display text-base font-bold flex items-center gap-1.5">
                  <Megaphone className="h-4 w-4 text-primary" />
                  Publish Notice to {assignedClass}
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Class notices are strictly scoped to students and parents of{" "}
                  <strong>{assignedClass}</strong>.
                </p>
              </div>

              <div className="rounded-xl bg-kpi-sky/70 px-3 py-2 text-xs">
                <span className="text-muted-foreground">Target Class: </span>
                <span className="font-bold text-primary">{assignedClass} Only</span>
              </div>

              <div>
                <label htmlFor="notice-title" className="mb-1 block text-xs font-semibold">
                  Notice Title
                </label>
                <Input
                  id="notice-title"
                  aria-label="Notice Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={`e.g., ${assignedClass} Science Lab Briefing`}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="notice-cat" className="mb-1 block text-xs font-semibold">
                    Category
                  </label>
                  <select
                    id="notice-cat"
                    aria-label="Notice Category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as NoticeItem["category"])}
                    className="flex h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
                  >
                    <option value="Event">Event</option>
                    <option value="Exam">Exam</option>
                    <option value="Holiday">Holiday</option>
                    <option value="Fee">Fee</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="notice-priority" className="mb-1 block text-xs font-semibold">
                    Priority
                  </label>
                  <select
                    id="notice-priority"
                    aria-label="Notice Priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as "Normal" | "Important")}
                    className="flex h-9 w-full rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
                  >
                    <option value="Normal">Normal</option>
                    <option value="Important">Important</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="notice-body" className="mb-1 block text-xs font-semibold">
                  Notice Message
                </label>
                <textarea
                  id="notice-body"
                  aria-label="Notice Message"
                  rows={3}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write clear instructions for students and parents..."
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                  required
                />
              </div>

              <Button type="submit" className="w-full rounded-xl">
                <Plus className="mr-1.5 h-4 w-4" /> Publish Notice to {assignedClass}
              </Button>
            </form>
          ) : (
            <div className="rounded-2xl border border-border bg-surface p-5 space-y-2 text-center">
              <Lock className="mx-auto h-7 w-7 text-muted-foreground" />
              <h3 className="font-display text-sm font-bold">Class Notice Publishing Restricted</h3>
              <p className="text-xs text-muted-foreground">
                You can view all official School Administration circulars here. Publishing
                class-specific notices is enabled only for faculty assigned as a Class Teacher.
              </p>
            </div>
          )}
        </div>

        {/* Right: Notice Board Feed (Official Admin + Assigned Class Notices) */}
        <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold">
              Notices &amp; Circulars ({filteredNotices.length})
            </h3>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: "All", label: "All" },
                  { id: "Admin", label: "Official Admin" },
                  ...(assignedClass ? [{ id: "MyClass", label: assignedClass }] : []),
                ] as { id: NoticeScopeFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScopeFilter(tab.id)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
                    scopeFilter === tab.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary/70 text-muted-foreground hover:bg-secondary",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search notices"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notices..."
                className="h-9 pl-8 text-xs"
              />
            </div>
            <select
              aria-label="Filter notices by category"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as "All" | NoticeItem["category"])}
              className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
            >
              <option value="All">All Categories</option>
              <option value="Event">Event</option>
              <option value="Exam">Exam</option>
              <option value="Holiday">Holiday</option>
              <option value="Fee">Fee</option>
            </select>
          </div>

          <div className="space-y-2.5">
            {filteredNotices.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                No notices match the selected filters.
              </div>
            ) : (
              filteredNotices.map((n) => {
                const isMine =
                  Boolean(assignedClass) &&
                  n.className === assignedClass &&
                  n.senderRole === "Class Teacher";
                return (
                  <div
                    key={n.id}
                    className="rounded-xl border border-border bg-background/60 p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-foreground">
                          {n.category}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold",
                            n.className
                              ? "bg-kpi-mint text-status-present"
                              : "bg-kpi-sky text-primary",
                          )}
                        >
                          {n.className ? `${n.className} Only` : "Official Admin"}
                        </span>
                        {n.priority === "Important" && (
                          <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-bold text-destructive">
                            Important
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-muted-foreground">{n.date}</span>
                        {isMine && (
                          <button
                            type="button"
                            aria-label={`Remove notice ${n.title}`}
                            onClick={() => {
                              deleteNotice(n.id);
                              toast.info(`Removed "${n.title}"`);
                            }}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <h4 className="font-display text-sm font-bold">{n.title}</h4>
                    <p className="text-xs text-muted-foreground">{n.body}</p>
                    <p className="text-[11px] font-medium text-muted-foreground">
                      From: {n.publishedBy ?? "School Administration"} • Audience:{" "}
                      {n.className ?? n.audience}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
