import { useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, BookOpenCheck, CheckCircle2, Clock } from "lucide-react";
import { toast } from "sonner";
import { getLessonUrgencyInfo, type LessonPlan } from "@/lib/erp-services-data";
import { formatAttendanceDateLabel, getLocalTodayIso } from "@/lib/erp-seed";
import { useErp } from "@/lib/erp-store";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

const SUBJECT_OPTIONS = ["Mathematics", "Science", "English", "Social Studies", "Hindi"];
const TERM_FILTERS: Array<"Term I" | "Term II" | "ALL"> = ["Term I", "Term II", "ALL"];

export function FacultyLessonPlannerView() {
  const { students, lessonPlans, addLessonPlan, updateLessonPlanProgress } = useErp();
  const todayIso = getLocalTodayIso();

  const classOptions = useMemo(
    () =>
      Array.from(
        new Set([...students.map((s) => s.className), ...lessonPlans.map((lp) => lp.className)]),
      ),
    [lessonPlans, students],
  );

  // Filters: Term I & II separately + Class-wise + Subject-wise
  const [termFilter, setTermFilter] = useState<"Term I" | "Term II" | "ALL">("Term I");
  const [filterClass, setFilterClass] = useState<string>("ALL");
  const [filterSubject, setFilterSubject] = useState<string>("ALL");

  // Add Syllabus Unit Form
  const [formClass, setFormClass] = useState<string>(classOptions[0] ?? "Class X - A");
  const [formSubject, setFormSubject] = useState<string>("Mathematics");
  const [formTerm, setFormTerm] = useState<"Term I" | "Term II">("Term I");
  const [formUnit, setFormUnit] = useState<string>("");
  const [formTargetDate, setFormTargetDate] = useState<string>(todayIso);
  const [formDays, setFormDays] = useState<string>("5");

  const termCounts = useMemo(() => {
    const counts = {
      "Term I": { total: 0, urgent: 0 },
      "Term II": { total: 0, urgent: 0 },
    };
    for (const lp of lessonPlans) {
      if (filterClass !== "ALL" && lp.className !== filterClass) continue;
      if (filterSubject !== "ALL" && lp.subject !== filterSubject) continue;
      const urgency = getLessonUrgencyInfo(lp, todayIso);
      counts[lp.term].total += 1;
      if (urgency.isUrgent) counts[lp.term].urgent += 1;
    }
    return counts;
  }, [filterClass, filterSubject, lessonPlans, todayIso]);

  const filteredPlans = useMemo(() => {
    return lessonPlans
      .filter((lp) => {
        if (termFilter !== "ALL" && lp.term !== termFilter) return false;
        if (filterClass !== "ALL" && lp.className !== filterClass) return false;
        if (filterSubject !== "ALL" && lp.subject !== filterSubject) return false;
        return true;
      })
      .sort((a, b) => {
        const ua = getLessonUrgencyInfo(a, todayIso);
        const ub = getLessonUrgencyInfo(b, todayIso);
        if (ua.isUrgent !== ub.isUrgent) return ua.isUrgent ? -1 : 1;
        return a.targetDate.localeCompare(b.targetDate);
      });
  }, [filterClass, filterSubject, lessonPlans, termFilter, todayIso]);

  const handleAddUnit = (e: FormEvent) => {
    e.preventDefault();
    const cleanUnit = formUnit.trim();
    if (!cleanUnit) {
      toast.error("Please enter syllabus chapter / unit name");
      return;
    }
    const parsedDays = Number(formDays);
    addLessonPlan({
      className: formClass,
      subject: formSubject,
      term: formTerm,
      unit: cleanUnit,
      targetDate: formTargetDate,
      ...(Number.isFinite(parsedDays) && parsedDays > 0 ? { dedicatedDays: parsedDays } : {}),
    });
    setFormUnit("");
    setTermFilter(formTerm);
    const previewUrgency = getLessonUrgencyInfo(
      { targetDate: formTargetDate, progress: 0, status: "Upcoming" },
      todayIso,
    );
    toast.success(
      previewUrgency.isUrgent
        ? `Added "${cleanUnit}" to ${formTerm} — Marked URGENT priority (${previewUrgency.label})`
        : `Added "${cleanUnit}" to ${formTerm}`,
    );
  };

  return (
    <div className="grid w-full grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
      {/* Add Syllabus Unit Form */}
      <form
        onSubmit={handleAddUnit}
        className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center gap-2">
          <BookOpenCheck className="h-4 w-4 shrink-0 text-primary" />
          <h3 className="font-display text-base font-bold">Add Syllabus Unit</h3>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 space-y-1">
            <Label htmlFor="lp-class" className="text-xs font-semibold">
              Class
            </Label>
            <select
              id="lp-class"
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
            <Label htmlFor="lp-subject" className="text-xs font-semibold">
              Subject
            </Label>
            <select
              id="lp-subject"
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
          <span className="block text-xs font-semibold">Term Schedule</span>
          <div className="grid grid-cols-2 gap-2">
            {(["Term I", "Term II"] as const).map((term) => (
              <button
                key={term}
                type="button"
                aria-pressed={formTerm === term}
                onClick={() => setFormTerm(term)}
                className={cn(
                  "rounded-xl border py-2 text-xs font-bold transition-colors",
                  formTerm === term
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:bg-accent",
                )}
              >
                {term}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="lp-unit" className="text-xs font-semibold">
            Syllabus Chapter / Unit
          </Label>
          <Input
            id="lp-unit"
            value={formUnit}
            onChange={(e) => setFormUnit(e.target.value)}
            placeholder="e.g. Unit 7: Coordinate Geometry"
            className="h-9 text-xs sm:text-sm"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 space-y-1">
            <Label htmlFor="lp-target-date" className="text-xs font-semibold">
              Target Completion Date
            </Label>
            <input
              id="lp-target-date"
              type="date"
              value={formTargetDate}
              onChange={(e) => {
                if (e.target.value) setFormTargetDate(e.target.value);
              }}
              className="h-9 w-full min-w-0 rounded-xl border border-input bg-background px-2.5 text-xs font-medium"
              required
            />
          </div>
          <div className="min-w-0 space-y-1">
            <Label htmlFor="lp-days" className="text-xs font-semibold">
              Dedicated Days
            </Label>
            <Input
              id="lp-days"
              type="number"
              min={1}
              max={60}
              value={formDays}
              onChange={(e) => setFormDays(e.target.value)}
              className="h-9 text-xs sm:text-sm"
            />
          </div>
        </div>

        <Button type="submit" className="w-full rounded-xl">
          Add to {formTerm} Plan
        </Button>
      </form>

      {/* Term I & Term II Syllabus Tracker */}
      <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold">
              Syllabus Timeline (Term I & Term II)
            </h3>
            <p className="text-xs text-muted-foreground">
              Units due within 7 days are automatically flagged Urgent
            </p>
          </div>
        </div>

        {/* Term I & Term II Separate Tabs */}
        <div
          className="flex flex-wrap gap-1.5"
          role="tablist"
          aria-label="Lesson planner term filter"
        >
          {TERM_FILTERS.map((t) => {
            const meta = t === "ALL" ? null : termCounts[t];
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={termFilter === t}
                onClick={() => setTermFilter(t)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                  termFilter === t
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground hover:bg-secondary/80",
                )}
              >
                <span>{t === "ALL" ? "All Terms" : t}</span>
                {meta && meta.urgent > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                      termFilter === t
                        ? "bg-destructive text-destructive-foreground"
                        : "bg-destructive/15 text-destructive",
                    )}
                  >
                    {meta.urgent} Urgent
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Class & Subject Filters */}
        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="lp-filter-class"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Class
            </label>
            <select
              id="lp-filter-class"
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
              htmlFor="lp-filter-subject"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Subject
            </label>
            <select
              id="lp-filter-subject"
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

        {filteredPlans.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background/60 p-5 text-center text-xs text-muted-foreground">
            No syllabus units planned for {termFilter === "ALL" ? "selected filters" : termFilter}.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredPlans.map((lp: LessonPlan) => {
              const urgency = getLessonUrgencyInfo(lp, todayIso);
              return (
                <div
                  key={lp.id}
                  className={cn(
                    "min-w-0 rounded-xl border p-3.5 space-y-2",
                    urgency.isUrgent
                      ? "border-destructive/50 bg-destructive/5"
                      : "border-border bg-background/40",
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-kpi-sky px-2 py-0.5 text-[10px] font-bold text-primary">
                          {lp.className}
                        </span>
                        <span className="rounded-md bg-secondary px-2 py-0.5 text-[10px] font-semibold">
                          {lp.subject}
                        </span>
                        <span className="rounded-md bg-kpi-lavender px-2 py-0.5 text-[10px] font-bold text-primary">
                          {lp.term}
                        </span>
                      </div>
                      <p className="mt-1 font-display text-sm font-bold break-words">{lp.unit}</p>
                    </div>

                    {urgency.isUrgent ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-destructive px-2.5 py-0.5 text-[11px] font-bold text-destructive-foreground">
                        <AlertTriangle className="h-3 w-3" />
                        Urgent Priority
                      </span>
                    ) : lp.progress === 100 ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-kpi-mint px-2.5 py-0.5 text-[11px] font-bold text-status-present">
                        <CheckCircle2 className="h-3 w-3" />
                        Completed
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                        {lp.status}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-primary" />
                      Target: {formatAttendanceDateLabel(lp.targetDate)}
                      {lp.dedicatedDays ? ` • ${lp.dedicatedDays} days` : ""}
                      {" • "}
                      <span className={cn(urgency.isUrgent && "font-bold text-destructive")}>
                        {urgency.label}
                      </span>
                    </span>
                    <span className="font-bold text-primary">{lp.progress}%</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      aria-label={`${lp.unit} completion percentage`}
                      min={0}
                      max={100}
                      value={lp.progress}
                      onChange={(e) => updateLessonPlanProgress(lp.id, Number(e.target.value))}
                      className="flex-1 accent-primary"
                    />
                    {lp.progress < 100 && (
                      <button
                        type="button"
                        onClick={() => {
                          updateLessonPlanProgress(lp.id, 100);
                          toast.success(`Marked "${lp.unit}" complete`);
                        }}
                        className="shrink-0 rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold hover:bg-accent"
                      >
                        Mark Done
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
