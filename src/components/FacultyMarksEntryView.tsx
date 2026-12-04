import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { CheckCircle2, Download, FileSpreadsheet, Save, Upload } from "lucide-react";
import { toast } from "sonner";
import { calculateGrade, DEFAULT_SUBJECTS, FA_ASSESSMENTS, MARKS_TERMS } from "@/lib/erp-seed";
import { useErp } from "@/lib/erp-store";
import type { AttendanceTerm, FaAssessment } from "@/lib/erp-types";
import { downloadMarksTemplate, parseMarksExcelBuffer } from "@/lib/marks-excel";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

interface UploadSummary {
  fileName: string;
  matchedCount: number;
  totalStudents: number;
  detectedColumn?: string;
  unmatchedRows: string[];
}

export function FacultyMarksEntryView() {
  const { students, results, timetable, faMarks, saveFaMarksBatch } = useErp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const classOptions = useMemo(() => {
    const unique = Array.from(new Set(students.map((s) => s.className)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [students]);

  const subjectOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_SUBJECTS);
    for (const r of results) {
      for (const s of r.subjects) set.add(s.subject);
    }
    for (const t of timetable) set.add(t.subject);
    return Array.from(set);
  }, [results, timetable]);

  const [selectedClass, setSelectedClass] = useState<string>(() =>
    classOptions.includes("Class X - A") ? "Class X - A" : (classOptions[0] ?? "Class X - A"),
  );
  const [selectedSubject, setSelectedSubject] = useState<string>("Mathematics");
  const [selectedTerm, setSelectedTerm] = useState<AttendanceTerm>("Term I");
  const [selectedFa, setSelectedFa] = useState<FaAssessment>("FA 1");
  const [maxMarks, setMaxMarks] = useState<number>(100);
  const [marksDraft, setMarksDraft] = useState<Record<string, string>>({});
  const [autoFilledIds, setAutoFilledIds] = useState<Set<string>>(() => new Set());
  const [uploadSummary, setUploadSummary] = useState<UploadSummary | null>(null);

  const classStudents = useMemo(
    () => students.filter((s) => s.className === selectedClass).sort((a, b) => a.rollNo - b.rollNo),
    [students, selectedClass],
  );

  const savedByStudentId = useMemo(() => {
    const map = new Map<string, { marks: number; maxMarks: number; grade: string }>();
    for (const entry of faMarks) {
      if (
        entry.className === selectedClass &&
        entry.subject === selectedSubject &&
        entry.term === selectedTerm &&
        entry.fa === selectedFa
      ) {
        map.set(entry.studentId, {
          marks: entry.marks,
          maxMarks: entry.maxMarks,
          grade: entry.grade,
        });
      }
    }
    return map;
  }, [faMarks, selectedClass, selectedSubject, selectedTerm, selectedFa]);

  // Sync draft marks whenever class, subject, term, FA, or saved faMarks changes.
  useEffect(() => {
    const nextDraft: Record<string, string> = {};
    let nextMax: number | null = null;
    for (const stu of classStudents) {
      const saved = savedByStudentId.get(stu.id);
      if (saved) {
        nextDraft[stu.id] = String(saved.marks);
        if (nextMax === null) nextMax = saved.maxMarks;
      } else {
        nextDraft[stu.id] = "";
      }
    }
    setMarksDraft(nextDraft);
    if (nextMax !== null) setMaxMarks(nextMax);
  }, [classStudents, savedByStudentId]);

  const handleFilterChange = (
    nextClass: string,
    nextSubject: string,
    nextTerm: AttendanceTerm,
    nextFa: FaAssessment,
  ) => {
    setSelectedClass(nextClass);
    setSelectedSubject(nextSubject);
    setSelectedTerm(nextTerm);
    setSelectedFa(nextFa);
    setAutoFilledIds(new Set());
    setUploadSummary(null);
  };

  const handleExcelFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseMarksExcelBuffer(buffer, {
        students,
        selectedClass,
        subject: selectedSubject,
        fa: selectedFa,
        defaultMaxMarks: maxMarks,
      });

      if (parsed.matchedCount === 0) {
        toast.error(
          `No matching ${selectedClass} student marks found in "${file.name}". Check Roll No, Admission No, or Name columns.`,
        );
        return;
      }

      if (parsed.detectedMaxMarks) {
        setMaxMarks(parsed.detectedMaxMarks);
      }

      setMarksDraft((prev) => ({ ...prev, ...parsed.matchedMarks }));
      setAutoFilledIds(new Set(Object.keys(parsed.matchedMarks)));
      setUploadSummary({
        fileName: file.name,
        matchedCount: parsed.matchedCount,
        totalStudents: classStudents.length,
        unmatchedRows: parsed.unmatchedRows,
        ...(parsed.detectedColumn ? { detectedColumn: parsed.detectedColumn } : {}),
      });
      toast.success(
        `Auto-filled marks for ${parsed.matchedCount} of ${classStudents.length} students from ${file.name}`,
      );
    } catch {
      toast.error("Could not read this Excel file. Please upload a valid .xlsx, .xls, or .csv.");
    }
  };

  const handleSaveSingle = (studentId: string, studentName: string) => {
    const raw = (marksDraft[studentId] ?? "").trim();
    const num = Number(raw);
    if (raw === "" || Number.isNaN(num) || num < 0 || num > maxMarks) {
      toast.error(`Enter valid marks between 0 and ${maxMarks}`);
      return;
    }
    saveFaMarksBatch({
      className: selectedClass,
      subject: selectedSubject,
      term: selectedTerm,
      fa: selectedFa,
      maxMarks,
      scores: { [studentId]: num },
    });
    setAutoFilledIds((prev) => {
      const next = new Set(prev);
      next.delete(studentId);
      return next;
    });
    toast.success(`Saved ${num}/${maxMarks} for ${studentName} (${selectedTerm} • ${selectedFa})`);
  };

  const handleSaveAll = () => {
    const scores: Record<string, number> = {};
    for (const stu of classStudents) {
      const raw = (marksDraft[stu.id] ?? "").trim();
      if (raw === "") continue;
      const num = Number(raw);
      if (Number.isNaN(num) || num < 0 || num > maxMarks) {
        toast.error(`Invalid marks for ${stu.name} (must be 0 – ${maxMarks})`);
        return;
      }
      scores[stu.id] = num;
    }

    const count = Object.keys(scores).length;
    if (count === 0) {
      toast.error("Enter or upload marks for at least one student before saving.");
      return;
    }

    saveFaMarksBatch({
      className: selectedClass,
      subject: selectedSubject,
      term: selectedTerm,
      fa: selectedFa,
      maxMarks,
      scores,
    });
    setAutoFilledIds(new Set());
    toast.success(
      `Saved ${count} student marks for ${selectedClass} • ${selectedSubject} (${selectedTerm} ${selectedFa})`,
    );
  };

  const enteredCount = classStudents.filter((s) => (marksDraft[s.id] ?? "").trim() !== "").length;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold">Marks Entry</h3>
            <p className="text-xs text-muted-foreground">
              Class, Subject, Term (2) & FA (4) wise entry with Excel auto-fill
            </p>
          </div>
          <span className="rounded-full bg-kpi-lavender px-3 py-1 text-xs font-bold text-primary">
            {enteredCount}/{classStudents.length} Entered
          </span>
        </div>

        {/* Class & Subject Selectors */}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="marks-class" className="text-xs font-semibold">
              1. Class
            </Label>
            <select
              id="marks-class"
              value={selectedClass}
              onChange={(e) =>
                handleFilterChange(e.target.value, selectedSubject, selectedTerm, selectedFa)
              }
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-semibold"
            >
              {classOptions.map((cls) => {
                const count = students.filter((s) => s.className === cls).length;
                return (
                  <option key={cls} value={cls}>
                    {cls} ({count} {count === 1 ? "student" : "students"})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="marks-subject" className="text-xs font-semibold">
              2. Subject
            </Label>
            <select
              id="marks-subject"
              value={selectedSubject}
              onChange={(e) =>
                handleFilterChange(selectedClass, e.target.value, selectedTerm, selectedFa)
              }
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-semibold"
            >
              {subjectOptions.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Term (2) & FA (4) & Max Marks */}
        <div className="space-y-2.5 rounded-xl bg-secondary/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1 flex-1 min-w-[160px]">
              <span className="block text-[11px] font-semibold text-muted-foreground">
                3. Term (2 Terms)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {MARKS_TERMS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    aria-pressed={selectedTerm === term}
                    onClick={() =>
                      handleFilterChange(selectedClass, selectedSubject, term, selectedFa)
                    }
                    className={cn(
                      "rounded-lg py-1.5 text-xs font-bold transition-colors",
                      selectedTerm === term
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-background text-muted-foreground border border-border",
                    )}
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-24 space-y-1">
              <Label
                htmlFor="marks-max"
                className="text-[11px] font-semibold text-muted-foreground"
              >
                Max Marks
              </Label>
              <Input
                id="marks-max"
                type="number"
                min={1}
                max={500}
                value={maxMarks}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val > 0) setMaxMarks(val);
                }}
                className="h-8 rounded-lg bg-background text-center text-xs font-bold"
              />
            </div>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-semibold text-muted-foreground">
              4. Formative Assessment (4 FAs)
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {FA_ASSESSMENTS.map((fa) => (
                <button
                  key={fa}
                  type="button"
                  aria-pressed={selectedFa === fa}
                  onClick={() =>
                    handleFilterChange(selectedClass, selectedSubject, selectedTerm, fa)
                  }
                  className={cn(
                    "rounded-lg py-1.5 text-xs font-bold transition-colors",
                    selectedFa === fa
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-background text-muted-foreground border border-border",
                  )}
                >
                  {fa}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Excel Upload & Template Card */}
        <div className="rounded-xl border border-dashed border-primary/35 bg-primary/[0.03] p-3.5 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-foreground">Upload Excel to Auto-Fill Marks</p>
              <p className="text-[11px] text-muted-foreground">
                Supports .xlsx, .xls, or .csv with Roll No, Admission No, or Student Name and Marks
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            id="marks-excel-input"
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleExcelFile}
            className="hidden"
          />

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                downloadMarksTemplate({
                  students,
                  className: selectedClass,
                  subject: selectedSubject,
                  term: selectedTerm,
                  fa: selectedFa,
                  maxMarks,
                  currentDraft: marksDraft,
                })
              }
              className="h-auto min-h-10 whitespace-normal rounded-xl py-2 text-center text-xs font-semibold"
            >
              <Download className="mr-1 h-3.5 w-3.5 shrink-0" />
              Sample Excel
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              className="h-auto min-h-10 whitespace-normal rounded-xl py-2 text-center text-xs font-bold"
            >
              <Upload className="mr-1 h-3.5 w-3.5 shrink-0" />
              Upload Excel
            </Button>
          </div>

          {uploadSummary && (
            <div className="flex items-start gap-2 rounded-lg bg-kpi-mint px-3 py-2 text-xs text-status-present">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div className="min-w-0">
                <p className="font-bold">
                  Auto-filled {uploadSummary.matchedCount}/{uploadSummary.totalStudents} students
                  from {uploadSummary.fileName}
                </p>
                {uploadSummary.detectedColumn && (
                  <p className="text-[11px] opacity-90">
                    Matched marks column: {uploadSummary.detectedColumn} • Click Save All Marks
                    below to publish
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Student Marks List */}
        <div className="space-y-2">
          {classStudents.map((stu) => {
            const val = marksDraft[stu.id] ?? "";
            const num = Number(val);
            const hasValidScore =
              val.trim() !== "" && !Number.isNaN(num) && num >= 0 && num <= maxMarks;
            const liveGrade = hasValidScore ? calculateGrade(num, maxMarks) : "–";
            const isAutoFilled = autoFilledIds.has(stu.id);
            const isSaved = savedByStudentId.has(stu.id) && !isAutoFilled;

            return (
              <div
                key={stu.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5",
                  isAutoFilled ? "border-status-present/50 bg-kpi-mint/25" : "border-border",
                )}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-semibold">
                      {stu.rollNo}. {stu.name}
                    </p>
                    {isAutoFilled && (
                      <span className="rounded-full bg-kpi-mint px-2 py-0.5 text-[10px] font-bold text-status-present">
                        Auto-filled
                      </span>
                    )}
                    {isSaved && (
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-primary">
                        Saved
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Adm: {stu.admissionNo} • Grade: {liveGrade}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    min={0}
                    max={maxMarks}
                    aria-label={`Marks for ${stu.name}`}
                    placeholder="–"
                    value={val}
                    onChange={(e) => {
                      const next = e.target.value;
                      setMarksDraft((p) => ({ ...p, [stu.id]: next }));
                    }}
                    className="h-9 w-16 text-center font-bold"
                  />
                  <span className="text-xs text-muted-foreground">/{maxMarks}</span>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleSaveSingle(stu.id, stu.name)}
                  >
                    Save
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <Button
          type="button"
          onClick={handleSaveAll}
          className="h-auto min-h-11 w-full whitespace-normal rounded-xl py-2.5 text-center font-semibold"
        >
          <Save className="mr-1.5 h-4 w-4 shrink-0" />
          Save All Marks ({selectedTerm} • {selectedFa})
        </Button>
      </div>
    </div>
  );
}
