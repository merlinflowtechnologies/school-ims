import { useMemo, useState } from "react";
import { CalendarDays, CalendarRange, Search } from "lucide-react";
import type { AcademicCalendarEvent } from "@/lib/erp-services-data";
import { useErp } from "@/lib/erp-store";
import { cn } from "@/lib/utils";
import { Input } from "./ui/input";

const MONTH_LABELS: Record<string, string> = {
  "2026-12": "December 2026",
  "2027-01": "January 2027",
  "2027-02": "February 2027",
  "2027-03": "March 2027",
};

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
  const { school, academicCalendar: rawEvents } = useErp();
  const events = useMemo(() => (Array.isArray(rawEvents) ? rawEvents : []), [rawEvents]);

  const [catFilter, setCatFilter] = useState<"All" | AcademicCalendarEvent["category"]>("All");
  const [monthFilter, setMonthFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const monthOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const ev of events) {
      keys.add(ev.date.slice(0, 7));
    }
    return Array.from(keys).sort();
  }, [events]);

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
          <span className="rounded-full bg-kpi-sky px-3 py-1 text-[11px] font-bold text-primary">
            {events.length} Scheduled Items
          </span>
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
                {MONTH_LABELS[mk] ?? mk}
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
