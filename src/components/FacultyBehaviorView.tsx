import { useMemo, useState, type FormEvent } from "react";
import { Check, Pencil, ShieldAlert, Star, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useErp } from "@/lib/erp-store";
import type { BehaviorRating, BehaviorRecord } from "@/lib/erp-types";
import { cn } from "@/lib/utils";

const BEHAVIOR_TYPES: Array<BehaviorRecord["type"]> = [
  "Positive",
  "Remark",
  "Disciplinary",
  "Incident",
];

const PERFORMANCE_CATEGORY_PRESETS = [
  "Academic Participation",
  "Classroom Conduct",
  "Teamwork & Leadership",
  "Discipline & Punctuality",
  "Lab & Practicals",
];

const RATING_LABELS: Record<BehaviorRating, string> = {
  1: "1/5 Needs Support",
  2: "2/5 Fair",
  3: "3/5 Satisfactory",
  4: "4/5 Good",
  5: "5/5 Excellent",
};

const RATINGS: BehaviorRating[] = [1, 2, 3, 4, 5];

function getTypeBadgeClass(type: BehaviorRecord["type"]): string {
  switch (type) {
    case "Positive":
      return "bg-kpi-mint text-status-present";
    case "Remark":
      return "bg-kpi-peach text-status-leave";
    case "Disciplinary":
    case "Incident":
      return "bg-destructive/10 text-destructive";
  }
}

export function FacultyBehaviorView() {
  const { students, behavior, addBehavior, updateBehavior, facultyAccess } = useErp();

  const classOptions = useMemo(
    () => Array.from(new Set(students.map((s) => s.className))),
    [students],
  );

  const initialClass = classOptions[0] ?? "";
  const initialStudent = students.find((s) => s.className === initialClass) ?? students[0];

  // Log form state (class-wise -> student-wise + performance category, rating, observation)
  const [formClass, setFormClass] = useState<string>(initialClass);
  const [formStudentId, setFormStudentId] = useState<string>(initialStudent?.id ?? "");
  const [behType, setBehType] = useState<BehaviorRecord["type"]>("Positive");
  const [behCategory, setBehCategory] = useState<string>("Academic Participation");
  const [behRating, setBehRating] = useState<BehaviorRating>(5);
  const [behDesc, setBehDesc] = useState<string>("");

  // Filter state (class-wise & student-wise view)
  const [filterClass, setFilterClass] = useState<string>("ALL");
  const [filterStudentId, setFilterStudentId] = useState<string>("ALL");

  // Edit record state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editType, setEditType] = useState<BehaviorRecord["type"]>("Positive");
  const [editCategory, setEditCategory] = useState<string>("");
  const [editRating, setEditRating] = useState<BehaviorRating>(5);
  const [editDesc, setEditDesc] = useState<string>("");

  const formClassStudents = useMemo(
    () => students.filter((s) => !formClass || s.className === formClass),
    [formClass, students],
  );

  const filterClassStudents = useMemo(
    () => (filterClass === "ALL" ? students : students.filter((s) => s.className === filterClass)),
    [filterClass, students],
  );

  const filteredRecords = useMemo(
    () =>
      behavior.filter((b) => {
        if (filterClass !== "ALL" && b.className !== filterClass) return false;
        if (filterStudentId !== "ALL" && b.studentId !== filterStudentId) return false;
        return true;
      }),
    [behavior, filterClass, filterStudentId],
  );

  const handleFormClassChange = (nextClass: string) => {
    setFormClass(nextClass);
    const firstInClass = students.find((s) => s.className === nextClass);
    setFormStudentId(firstInClass?.id ?? "");
  };

  const handleFilterClassChange = (nextClass: string) => {
    setFilterClass(nextClass);
    if (nextClass === "ALL") return;
    const valid = students.some((s) => s.id === filterStudentId && s.className === nextClass);
    if (!valid) {
      setFilterStudentId("ALL");
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedDesc = behDesc.trim();
    const trimmedCategory = behCategory.trim();
    if (!trimmedCategory) {
      toast.error("Please enter a performance category");
      return;
    }
    if (!trimmedDesc) {
      toast.error("Please enter an observation");
      return;
    }
    const stu =
      formClassStudents.find((s) => s.id === formStudentId) ??
      students.find((s) => s.id === formStudentId) ??
      formClassStudents[0];
    if (!stu) return;

    addBehavior({
      studentId: stu.id,
      studentName: stu.name,
      className: stu.className,
      type: behType,
      performanceCategory: trimmedCategory,
      rating: behRating,
      description: trimmedDesc,
      loggedBy: facultyAccess.facultyName || "Subject Teacher",
    });
    setBehDesc("");
    toast.success(`Behavior record saved for ${stu.name} (${stu.className})`);
  };

  const startEditing = (record: BehaviorRecord) => {
    setEditingId(record.id);
    setEditType(record.type);
    setEditCategory(record.performanceCategory);
    setEditRating(record.rating);
    setEditDesc(record.description);
  };

  const handleSaveEdit = (id: string, studentName: string) => {
    const trimmedCategory = editCategory.trim();
    const trimmedDesc = editDesc.trim();
    if (!trimmedCategory || !trimmedDesc) {
      toast.error("Category and observation cannot be empty");
      return;
    }
    updateBehavior(id, {
      type: editType,
      performanceCategory: trimmedCategory,
      rating: editRating,
      description: trimmedDesc,
    });
    setEditingId(null);
    toast.success(`Updated behavior record for ${studentName}`);
  };

  return (
    <div className="grid w-full grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2 lg:items-start">
      {/* Log Behavior Record Form */}
      <form
        onSubmit={handleAddSubmit}
        className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0 text-primary" />
          <h3 className="font-display text-base font-bold">Log Student Behavior Record</h3>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="min-w-0 space-y-1">
            <Label htmlFor="beh-class" className="text-xs font-semibold">
              Class
            </Label>
            <select
              id="beh-class"
              value={formClass}
              onChange={(e) => handleFormClassChange(e.target.value)}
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
            <Label htmlFor="beh-stu" className="text-xs font-semibold">
              Student
            </Label>
            <select
              id="beh-stu"
              value={formStudentId}
              onChange={(e) => setFormStudentId(e.target.value)}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-2.5 text-xs sm:text-sm font-medium"
            >
              {formClassStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold">Record Type</span>
          <div className="grid grid-cols-2 gap-2">
            {BEHAVIOR_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={behType === t}
                onClick={() => setBehType(t)}
                className={cn(
                  "rounded-xl border py-2 text-xs font-semibold transition-colors",
                  behType === t
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background hover:bg-accent",
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="beh-category" className="text-xs font-semibold">
            Performance Category
          </Label>
          <Input
            id="beh-category"
            value={behCategory}
            onChange={(e) => setBehCategory(e.target.value)}
            placeholder="Enter performance category manually..."
            className="h-9 text-xs sm:text-sm"
            required
          />
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {PERFORMANCE_CATEGORY_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setBehCategory(preset)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                  behCategory === preset
                    ? "bg-primary/15 text-primary ring-1 ring-primary/30"
                    : "bg-secondary text-muted-foreground hover:text-foreground",
                )}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">Performance Rating</span>
            <span className="text-xs font-bold text-primary">{RATING_LABELS[behRating]}</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {RATINGS.map((r) => {
              const active = behRating >= r;
              return (
                <button
                  key={r}
                  type="button"
                  aria-label={`Rate ${r} out of 5`}
                  aria-pressed={behRating === r}
                  onClick={() => setBehRating(r)}
                  className={cn(
                    "flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-bold transition-colors",
                    behRating === r
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : active
                        ? "border-brand-gold/60 bg-kpi-peach text-foreground"
                        : "border-border bg-background text-muted-foreground",
                  )}
                >
                  <Star className={cn("h-3.5 w-3.5", active ? "fill-current" : "")} />
                  <span>{r}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="beh-desc" className="text-xs font-semibold">
            Observation Text
          </Label>
          <textarea
            id="beh-desc"
            rows={3}
            value={behDesc}
            onChange={(e) => setBehDesc(e.target.value)}
            placeholder="Write detailed student behavior & performance observation manually..."
            required
            className="w-full min-w-0 rounded-xl border border-input bg-background px-3 py-2 text-xs sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <Button type="submit" className="w-full rounded-xl">
          Save Behavior Record
        </Button>
      </form>

      {/* View, Filter (Class-Wise & Student-Wise) and Edit Records */}
      <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold">Behavior & Performance Records</h3>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
            {filteredRecords.length} Record{filteredRecords.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* Class-wise & Student-wise Filters */}
        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="beh-filter-class"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Filter by Class
            </label>
            <select
              id="beh-filter-class"
              value={filterClass}
              onChange={(e) => handleFilterClassChange(e.target.value)}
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
              htmlFor="beh-filter-student"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Filter by Student
            </label>
            <select
              id="beh-filter-student"
              value={filterStudentId}
              onChange={(e) => setFilterStudentId(e.target.value)}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2.5 text-xs font-semibold"
            >
              <option value="ALL">All Students</option>
              {filterClassStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background/60 p-5 text-center text-xs text-muted-foreground">
            No behavior records match the selected class and student.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredRecords.map((b) => {
              const isEditing = editingId === b.id;

              return (
                <div
                  key={b.id}
                  className="min-w-0 rounded-xl border border-border bg-background/40 p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-bold">{b.studentName}</p>
                        <span className="rounded-full bg-kpi-sky px-2 py-0.5 text-[10px] font-semibold text-primary">
                          {b.className}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {b.date}
                        {b.updatedAt ? ` • Updated ${b.updatedAt}` : ""} • {b.loggedBy}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                        getTypeBadgeClass(b.type),
                      )}
                    >
                      {b.type}
                    </span>
                  </div>

                  {isEditing ? (
                    <div className="space-y-2.5 border-t border-border pt-2.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        {BEHAVIOR_TYPES.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setEditType(t)}
                            className={cn(
                              "rounded-lg border py-1.5 text-[11px] font-semibold",
                              editType === t
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-background",
                            )}
                          >
                            {t}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`edit-cat-${b.id}`}
                          className="block text-[11px] font-semibold text-muted-foreground"
                        >
                          Performance Category
                        </label>
                        <Input
                          id={`edit-cat-${b.id}`}
                          aria-label="Edit performance category"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          className="h-8 text-xs"
                        />
                      </div>

                      <div className="space-y-1">
                        <span className="block text-[11px] font-semibold text-muted-foreground">
                          Rating ({editRating}/5)
                        </span>
                        <div className="grid grid-cols-5 gap-1">
                          {RATINGS.map((r) => (
                            <button
                              key={r}
                              type="button"
                              aria-label={`Edit rating ${r} out of 5`}
                              onClick={() => setEditRating(r)}
                              className={cn(
                                "flex items-center justify-center gap-0.5 rounded-lg border py-1 text-xs font-bold",
                                editRating === r
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border bg-background text-muted-foreground",
                              )}
                            >
                              <Star
                                className={cn("h-3 w-3", editRating >= r ? "fill-current" : "")}
                              />
                              <span>{r}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor={`edit-desc-${b.id}`}
                          className="block text-[11px] font-semibold text-muted-foreground"
                        >
                          Observation Text
                        </label>
                        <textarea
                          id={`edit-desc-${b.id}`}
                          aria-label="Edit observation"
                          rows={2}
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          className="w-full min-w-0 rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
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
                          onClick={() => handleSaveEdit(b.id, b.studentName)}
                          className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Save Changes
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground">
                          {b.performanceCategory}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-kpi-peach px-2 py-0.5 text-[11px] font-bold text-foreground">
                          <Star className="h-3 w-3 fill-current text-brand-gold" />
                          {b.rating}/5
                        </span>
                      </div>
                      <p className="break-words text-xs text-muted-foreground">{b.description}</p>
                      <div className="flex justify-end pt-0.5">
                        <button
                          type="button"
                          aria-label={`Edit behavior record for ${b.studentName}`}
                          onClick={() => startEditing(b)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-accent"
                        >
                          <Pencil className="h-3 w-3 text-primary" />
                          Edit Record
                        </button>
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
