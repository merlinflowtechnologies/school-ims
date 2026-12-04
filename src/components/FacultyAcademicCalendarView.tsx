import { useMemo, useState, type FormEvent } from "react";
import { CalendarDays, CalendarRange, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { getLocalTodayIso } from "@/lib/erp-seed";
import type { AcademicCalendarEvent } from "@/lib/erp-services-data";
import { useErp } from "@/lib/erp-store";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const MONTH_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function buildAcademicYearMonthKeys(academicYear: string): string[] {
  const match = /(\d{4})\s*[-–]\s*(\d{4})/.exec(academicYear);
  const startYear = match ? Number(match[1]) : 2026;
  const keys: string[] = [];
  // Standard academic year runs April (month 4) through March (month 3 of startYear + 1)
  for (let m = 4; m <= 12; m += 1) {
    keys.push(`${startYear}-${String(m).padStart(2, "0")}`);
  }
  for (let m = 1; m <= 3; m += 1) {
    keys.push(`${startYear + 1}-${String(m).padStart(2, "0")}`);
  }
  return keys;
}

function formatMonthLabel(monthKey: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return monthKey;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return MONTH_FORMATTER.format(dt);
}

function getCategoryBadge(category: AcademicCalendarEvent["category"]) {
  switch (category) {
    case "Exam":
      return "bg-destructive/10 text-destructive";
    case "Holiday":
      return "bg-kpi-mint text-status-present";
    case "Activity":
      return "bg-kpi-lavender text-primary";
    case "Event":
      return "bg-kpi-sky text-primary";
  }
}

export function FacultyAcademicCalendarView() {
  const { school, academicCalendar: rawEvents, addAcademicCalendarEvent } = useErp();
  const events = useMemo(() => (Array.isArray(rawEvents) ? rawEvents : []), [rawEvents]);

  const [catFilter, setCatFilter] = useState<"All" | AcademicCalendarEvent["category"]>("All");
  const [monthFilter, setMonthFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<AcademicCalendarEvent["category"]>("Event");
  const [newDate, setNewDate] = useState(getLocalTodayIso());
  const [newEndDate, setNewEndDate] = useState("");
  const [newAudience, setNewAudience] = useState("All Students & Faculty");
  const [newDescription, setNewDescription] = useState("");

  const monthOptions = useMemo(() => {
    const keys = new Set<string>(buildAcademicYearMonthKeys(school.academicYear));
    for (const ev of events) {
      const mk = ev.date.slice(0, 7);
      if (mk) keys.add(mk);
    }
    return Array.from(keys).sort();
  }, [events, school.academicYear]);

  const filteredEvents = useMemo(
    () =>
      events
        .filter((ev) => {
          if (catFilter !== "All" && ev.category !== catFilter) return false;
          if (monthFilter !== "ALL" && ev.date.slice(0, 7) !== monthFilter) return false;
          if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            if (!ev.title.toLowerCase().includes(q) && !ev.description.toLowerCase().includes(q)) {
              return false;
            }
          }
          return true;
        })
        .sort((a, b) => a.date.localeCompare(b.date)),
    [catFilter, events, monthFilter, searchQuery],
  );

  const counts = useMemo(
    () => ({
      exams: events.filter((e) => e.category === "Exam").length,
      holidays: events.filter((e) => e.category === "Holiday").length,
      events: events.filter((e) => e.category === "Event").length,
      activities: events.filter((e) => e.category === "Activity").length,
    }),
    [events],
  );

  const handleCreateEvent = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate) {
      toast.error("Please enter event title and date.");
      return;
    }
    addAcademicCalendarEvent({
      title: newTitle.trim(),
      category: newCategory,
      date: newDate,
      ...(newEndDate && newEndDate >= newDate ? { endDate: newEndDate } : {}),
      audience: newAudience.trim() || "All Students & Faculty",
      description:
        newDescription.trim() || `${newCategory} scheduled in Academic Year ${school.academicYear}.`,
    });
    toast.success(`Added "${newTitle.trim()}" to Academic Calendar`);
    setNewTitle("");
    setNewEndDate("");
    setNewDescription("");
    setShowAddForm(false);
  };

  return (
    <div className="space-y-4 min-w-0">
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <CalendarRange className="h-5 w-5 text-primary" /> Academic Calendar
            </h2>
            <p className="text-xs text-muted-foreground">
              AY {school.academicYear} examinations, gazetted holidays, events, and student
              activities.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-kpi-sky px-3 py-1 text-[11px] font-bold text-primary">
              {events.length} Scheduled Items
            </span>
            <Button
              type="button"
              size="sm"
              variant={showAddForm ? "outline" : "default"}
              onClick={() => setShowAddForm((v) => !v)}
              className="h-8 rounded-full px-3 text-xs font-bold"
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {showAddForm ? "Close" : "Add Event"}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-center">
          <div className="rounded-xl bg-destructive/10 p-2.5">
            <p className="text-[11px] text-muted-foreground">Examinations</p>
            <p className="font-display text-lg font-extrabold text-destructive">{counts.exams}</p>
          </div>
          <div className="rounded-xl bg-kpi-mint p-2.5">
            <p className="text-[11px] text-muted-foreground">Holidays</p>
            <p className="font-display text-lg font-extrabold text-status-present">
              {counts.holidays}
            </p>
          </div>
          <div className="rounded-xl bg-kpi-sky p-2.5">
            <p className="text-[11px] text-muted-foreground">School Events</p>
            <p className="font-display text-lg font-extrabold text-primary">{counts.events}</p>
          </div>
          <div className="rounded-xl bg-kpi-lavender p-2.5">
            <p className="text-[11px] text-muted-foreground">Activities</p>
            <p className="font-display text-lg font-extrabold text-primary">{counts.activities}</p>
          </div>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleCreateEvent}
            className="rounded-xl border border-border bg-secondary/35 p-3.5 space-y-2.5"
          >
            <p className="text-xs font-bold text-foreground">Schedule Academic Calendar Entry</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input
                aria-label="Calendar event title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Unit Test II / Annual Science Fair"
                className="h-9 text-xs"
                required
              />
              <select
                aria-label="Calendar event category"
                value={newCategory}
                onChange={(e) =>
                  setNewCategory(e.target.value as AcademicCalendarEvent["category"])
                }
                className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
              >
                <option value="Event">Event</option>
                <option value="Exam">Exam</option>
                <option value="Holiday">Holiday</option>
                <option value="Activity">Activity</option>
              </select>
              <Input
                aria-label="Calendar event start date"
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="h-9 text-xs"
                required
              />
              <Input
                aria-label="Calendar event end date"
                type="date"
                value={newEndDate}
                onChange={(e) => setNewEndDate(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input
                aria-label="Calendar event audience"
                value={newAudience}
                onChange={(e) => setNewAudience(e.target.value)}
                placeholder="Audience (e.g., Class X - A & Parents)"
                className="h-9 text-xs"
              />
              <Input
                aria-label="Calendar event description"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Short details or timing..."
                className="h-9 text-xs"
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" className="rounded-xl px-4 text-xs font-bold">
                Save to Calendar
              </Button>
            </div>
          </form>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {(["All", "Exam", "Holiday", "Event", "Activity"] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                catFilter === cat
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary/70 text-muted-foreground hover:bg-secondary",
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search academic calendar"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search exams, holidays, or events..."
              className="h-9 pl-8 text-xs"
            />
          </div>
          <select
            aria-label="Filter calendar by month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
          >
            <option value="ALL">All Months</option>
            {monthOptions.map((mk) => (
              <option key={mk} value={mk}>
                {formatMonthLabel(mk)}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2.5">
          {filteredEvents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
              No academic calendar entries match the selected filters.
            </div>
          ) : (
            filteredEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col gap-2 rounded-xl border border-border bg-background/60 p-3.5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                        getCategoryBadge(ev.category),
                      )}
                    >
                      {ev.category}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                      <CalendarDays className="h-3 w-3" />
                      {ev.date}
                      {ev.endDate ? ` → ${ev.endDate}` : ""}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold">{ev.title}</h3>
                  <p className="text-xs text-muted-foreground">{ev.description}</p>
                </div>
                <span className="shrink-0 self-start rounded-lg bg-secondary/70 px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">
                  {ev.audience}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
