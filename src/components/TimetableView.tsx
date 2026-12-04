import { useMemo, useState } from "react";
import { CalendarDays, Clock3, CalendarRange } from "lucide-react";
import { useErp } from "@/lib/erp-store";
import { formatAttendanceDateLabel, getLocalTodayIso } from "@/lib/erp-seed";
import type { TimetableSlot } from "@/lib/erp-types";
import { cn } from "@/lib/utils";

const WEEKDAYS: Array<TimetableSlot["day"]> = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const DAY_LABELS: Record<TimetableSlot["day"] | "Sun", string> = {
  Sun: "Sunday",
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
};

const JS_DAY_TO_TIMETABLE_DAY: Array<TimetableSlot["day"] | "Sun"> = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
];

function getWeekdayFromIsoDate(isoDate: string): TimetableSlot["day"] | "Sun" {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return "Mon";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  return JS_DAY_TO_TIMETABLE_DAY[dt.getDay()] ?? "Mon";
}

function getToneClasses(tone: TimetableSlot["tone"]): string {
  switch (tone) {
    case "sky":
      return "bg-kpi-sky";
    case "mint":
      return "bg-kpi-mint";
    case "lavender":
      return "bg-kpi-lavender";
    case "peach":
      return "bg-kpi-peach";
  }
}

interface TimetableViewProps {
  fixedClass?: string;
  title?: string;
}

export function TimetableView({ fixedClass, title }: TimetableViewProps) {
  const { timetable, students } = useErp();
  const todayIso = getLocalTodayIso();

  const [mode, setMode] = useState<"date" | "weekly">("date");
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [selectedWeekDay, setSelectedWeekDay] = useState<TimetableSlot["day"] | "ALL">("ALL");
  const [classFilter, setClassFilter] = useState<string>(fixedClass ?? "ALL");

  const classOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const s of students) unique.add(s.className);
    for (const t of timetable) unique.add(t.className);
    return Array.from(unique);
  }, [students, timetable]);

  const effectiveClass = fixedClass ?? classFilter;

  const classFilteredSlots = useMemo(() => {
    if (effectiveClass === "ALL") return timetable;
    return timetable.filter((slot) => slot.className === effectiveClass);
  }, [effectiveClass, timetable]);

  const dateWeekday = getWeekdayFromIsoDate(selectedDate);

  const dateSlots = useMemo(() => {
    if (dateWeekday === "Sun") return [];
    return classFilteredSlots.filter((slot) => slot.day === dateWeekday);
  }, [classFilteredSlots, dateWeekday]);

  const weeklyDaysToShow = useMemo(() => {
    if (selectedWeekDay === "ALL") return WEEKDAYS;
    return [selectedWeekDay];
  }, [selectedWeekDay]);

  const headingTitle = title ?? (fixedClass ? `Timetable — ${fixedClass}` : "Class Timetable");

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">{headingTitle}</h2>
            <p className="text-xs text-muted-foreground">
              Switch between Date-Wise daily schedule and full Weekly timetable
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Timetable view mode"
            className="inline-flex rounded-xl border border-border bg-secondary/40 p-1 self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "date"}
              onClick={() => setMode("date")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                mode === "date"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              <span>Date-Wise</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "weekly"}
              onClick={() => setMode("weekly")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                mode === "weekly"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <CalendarRange className="h-3.5 w-3.5" />
              <span>Weekly</span>
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {!fixedClass && (
            <div className="space-y-1">
              <label
                htmlFor="timetable-class-filter"
                className="text-xs font-medium text-muted-foreground"
              >
                Class
              </label>
              <select
                id="timetable-class-filter"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium"
              >
                <option value="ALL">All Classes</option>
                {classOptions.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === "date" ? (
            <div className="space-y-1">
              <label htmlFor="timetable-date" className="text-xs font-medium text-muted-foreground">
                Select Date
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="timetable-date"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    if (e.target.value) setSelectedDate(e.target.value);
                  }}
                  className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium"
                />
                {selectedDate !== todayIso && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(todayIso)}
                    className="rounded-xl border border-border bg-secondary px-3 py-2 text-xs font-semibold hover:bg-secondary/80"
                  >
                    Today
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className={cn("space-y-1", fixedClass && "sm:col-span-2")}>
              <span className="block text-xs font-medium text-muted-foreground">Day Filter</span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedWeekDay("ALL")}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold transition",
                    selectedWeekDay === "ALL"
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground hover:bg-secondary/80",
                  )}
                >
                  All Week
                </button>
                {WEEKDAYS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedWeekDay(day)}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-semibold transition",
                      selectedWeekDay === day
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-secondary-foreground hover:bg-secondary/80",
                    )}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {mode === "date" ? (
        <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold">
                {formatAttendanceDateLabel(selectedDate)} ({DAY_LABELS[dateWeekday]})
              </h3>
              <p className="text-xs text-muted-foreground">
                {effectiveClass === "ALL" ? "All Classes" : effectiveClass}
              </p>
            </div>
            <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
              {dateWeekday === "Sun"
                ? "Holiday"
                : `${dateSlots.length} Period${dateSlots.length === 1 ? "" : "s"}`}
            </span>
          </div>

          {dateWeekday === "Sun" ? (
            <div className="rounded-xl border border-dashed border-border bg-background/60 p-6 text-center text-sm text-muted-foreground">
              Sunday — Weekly Holiday. No scheduled classes on{" "}
              {formatAttendanceDateLabel(selectedDate)}.
            </div>
          ) : dateSlots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background/60 p-6 text-center text-sm text-muted-foreground">
              No periods scheduled for {DAY_LABELS[dateWeekday]} (
              {effectiveClass === "ALL" ? "All Classes" : effectiveClass}).
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {dateSlots.map((slot) => (
                <div
                  key={slot.id}
                  className={cn(
                    "rounded-2xl p-4 flex items-center justify-between gap-3 border border-border/40",
                    getToneClasses(slot.tone),
                  )}
                >
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                      <Clock3 className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {slot.day} • {slot.time}
                      </span>
                    </p>
                    <p className="mt-0.5 font-display text-base font-bold truncate">
                      {slot.subject}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {slot.className} • {slot.teacher}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-surface/90 px-2.5 py-1 text-xs font-semibold">
                    {slot.room}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {weeklyDaysToShow.map((day) => {
            const daySlots = classFilteredSlots.filter((slot) => slot.day === day);
            return (
              <div
                key={day}
                className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold">{DAY_LABELS[day]}</h3>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
                    {daySlots.length} Period{daySlots.length === 1 ? "" : "s"}
                  </span>
                </div>

                {daySlots.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border bg-background/60 p-3 text-xs text-muted-foreground">
                    No periods scheduled on {DAY_LABELS[day]} for{" "}
                    {effectiveClass === "ALL" ? "All Classes" : effectiveClass}.
                  </p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2">
                    {daySlots.map((slot) => (
                      <div
                        key={slot.id}
                        className={cn(
                          "rounded-2xl p-4 flex items-center justify-between gap-3 border border-border/40",
                          getToneClasses(slot.tone),
                        )}
                      >
                        <div className="min-w-0">
                          <p className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                            <Clock3 className="h-3.5 w-3.5 shrink-0" />
                            <span>{slot.time}</span>
                          </p>
                          <p className="mt-0.5 font-display text-base font-bold truncate">
                            {slot.subject}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {slot.className} • {slot.teacher}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-lg bg-surface/90 px-2.5 py-1 text-xs font-semibold">
                          {slot.room}
                        </span>
                      </div>
                    ))}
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
