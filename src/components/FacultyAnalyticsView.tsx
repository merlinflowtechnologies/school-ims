import { useMemo, useState } from "react";
import { BarChart3, BookOpen, GraduationCap, ShieldCheck, TrendingUp, Users } from "lucide-react";
import { FA_ASSESSMENTS, MARKS_TERMS } from "@/lib/erp-seed";
import type { AttendanceTerm, FaAssessment, FaMarkEntry } from "@/lib/erp-types";
import { useErp } from "@/lib/erp-store";
import {
  ALL_ACADEMIC_SUBJECTS,
  canFacultyAccessRecord,
  getAllowedSubjectsForScope,
  isFullClassAllowed,
} from "@/lib/faculty-access";
import { cn } from "@/lib/utils";

function avgPct(items: FaMarkEntry[]): number {
  if (items.length === 0) return 0;
  const sum = items.reduce(
    (acc, m) => acc + (m.maxMarks > 0 ? (m.marks / m.maxMarks) * 100 : 0),
    0,
  );
  return Math.round(sum / items.length);
}

export function FacultyAnalyticsView() {
  const {
    students,
    faMarks: rawFaMarks,
    assignmentSubmissions: rawAssignmentSubmissions,
    facultyAccess,
  } = useErp();

  const faMarks = useMemo(() => (Array.isArray(rawFaMarks) ? rawFaMarks : []), [rawFaMarks]);
  const assignmentSubmissions = useMemo(
    () => (Array.isArray(rawAssignmentSubmissions) ? rawAssignmentSubmissions : []),
    [rawAssignmentSubmissions],
  );

  const classOptions = useMemo(
    () => Array.from(new Set(students.map((s) => s.className))),
    [students],
  );

  const [selectedClass, setSelectedClass] = useState<string>("ALL");
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [selectedTerm, setSelectedTerm] = useState<AttendanceTerm | "ALL">("ALL");
  const [selectedFa, setSelectedFa] = useState<FaAssessment | "ALL">("ALL");
  const [selectedStudentId, setSelectedStudentId] = useState<string>("ALL");

  const allowedSubjects = useMemo(
    () => getAllowedSubjectsForScope(facultyAccess, selectedClass, ALL_ACADEMIC_SUBJECTS),
    [facultyAccess, selectedClass],
  );

  const effectiveSubject =
    selectedSubject === "ALL" || allowedSubjects.includes(selectedSubject)
      ? selectedSubject
      : "ALL";

  const classStudents = useMemo(
    () =>
      selectedClass === "ALL" ? students : students.filter((s) => s.className === selectedClass),
    [selectedClass, students],
  );

  const scopedStudents = useMemo(
    () =>
      selectedStudentId === "ALL"
        ? classStudents
        : classStudents.filter((s) => s.id === selectedStudentId),
    [classStudents, selectedStudentId],
  );

  // Scoped marks honoring Admin policy (Class Teacher vs Subject-only), Class, Subject, Term, FA, Student
  const scopedMarks = useMemo(
    () =>
      faMarks.filter((m) => {
        if (!canFacultyAccessRecord(facultyAccess, m.className, m.subject)) return false;
        if (selectedClass !== "ALL" && m.className !== selectedClass) return false;
        if (effectiveSubject !== "ALL" && m.subject !== effectiveSubject) return false;
        if (selectedTerm !== "ALL" && m.term !== selectedTerm) return false;
        if (selectedFa !== "ALL" && m.fa !== selectedFa) return false;
        if (selectedStudentId !== "ALL" && m.studentId !== selectedStudentId) return false;
        return true;
      }),
    [
      effectiveSubject,
      facultyAccess,
      faMarks,
      selectedClass,
      selectedFa,
      selectedStudentId,
      selectedTerm,
    ],
  );

  // Marks ignoring Term/FA filters (used for Term I vs Term II and FA 1..4 breakdowns)
  const scopedMarksAllTermsAndFas = useMemo(
    () =>
      faMarks.filter((m) => {
        if (!canFacultyAccessRecord(facultyAccess, m.className, m.subject)) return false;
        if (selectedClass !== "ALL" && m.className !== selectedClass) return false;
        if (effectiveSubject !== "ALL" && m.subject !== effectiveSubject) return false;
        if (selectedStudentId !== "ALL" && m.studentId !== selectedStudentId) return false;
        return true;
      }),
    [effectiveSubject, facultyAccess, faMarks, selectedClass, selectedStudentId],
  );

  const overallMarksAvg = avgPct(scopedMarks);
  const term1Avg = avgPct(
    scopedMarksAllTermsAndFas.filter(
      (m) => m.term === "Term I" && (selectedFa === "ALL" || m.fa === selectedFa),
    ),
  );
  const term2Avg = avgPct(
    scopedMarksAllTermsAndFas.filter(
      (m) => m.term === "Term II" && (selectedFa === "ALL" || m.fa === selectedFa),
    ),
  );

  const faBreakdown = useMemo(
    () =>
      FA_ASSESSMENTS.map((fa) => {
        const rows = scopedMarksAllTermsAndFas.filter(
          (m) => m.fa === fa && (selectedTerm === "ALL" || m.term === selectedTerm),
        );
        return {
          fa,
          avg: avgPct(rows),
          count: rows.length,
        };
      }),
    [scopedMarksAllTermsAndFas, selectedTerm],
  );

  // Class-wise analytics strictly following Admin Class Teacher vs Subject-Only scope
  const classAnalytics = useMemo(
    () =>
      classOptions.map((cls) => {
        const clsStudents = students.filter((s) => s.className === cls);
        const clsMarks = faMarks.filter((m) => {
          if (m.className !== cls) return false;
          if (!canFacultyAccessRecord(facultyAccess, cls, m.subject)) return false;
          if (effectiveSubject !== "ALL" && m.subject !== effectiveSubject) return false;
          if (selectedTerm !== "ALL" && m.term !== selectedTerm) return false;
          if (selectedFa !== "ALL" && m.fa !== selectedFa) return false;
          return true;
        });
        const fullAccess = isFullClassAllowed(facultyAccess, cls);
        return {
          className: cls,
          fullAccess,
          studentCount: clsStudents.length,
          marksAvg: avgPct(clsMarks),
          t1Avg: avgPct(clsMarks.filter((m) => m.term === "Term I")),
          t2Avg: avgPct(clsMarks.filter((m) => m.term === "Term II")),
          attAvg:
            clsStudents.length > 0
              ? Math.round(
                  clsStudents.reduce((a, s) => a + s.attendancePct, 0) / clsStudents.length,
                )
              : 0,
        };
      }),
    [classOptions, effectiveSubject, facultyAccess, faMarks, selectedFa, selectedTerm, students],
  );

  // Subject-wise breakdown strictly constrained to allowedSubjects
  const subjectAnalytics = useMemo(
    () =>
      allowedSubjects
        .map((sub) => {
          const rows = scopedMarks.filter((m) => m.subject === sub);
          const allTermRows = scopedMarksAllTermsAndFas.filter(
            (m) => m.subject === sub && (selectedFa === "ALL" || m.fa === selectedFa),
          );
          return {
            subject: sub,
            marksAvg: avgPct(rows),
            t1Avg: avgPct(allTermRows.filter((m) => m.term === "Term I")),
            t2Avg: avgPct(allTermRows.filter((m) => m.term === "Term II")),
            entryCount: rows.length,
          };
        })
        .filter((item) => item.entryCount > 0 || effectiveSubject === item.subject),
    [allowedSubjects, effectiveSubject, scopedMarks, scopedMarksAllTermsAndFas, selectedFa],
  );

  // Student-wise analytics for selected class
  const studentRows = useMemo(
    () =>
      scopedStudents.map((stu) => {
        const stuMarks = scopedMarks.filter((m) => m.studentId === stu.id);
        const stuAllTerms = scopedMarksAllTermsAndFas.filter(
          (m) => m.studentId === stu.id && (selectedFa === "ALL" || m.fa === selectedFa),
        );
        const stuSubs = assignmentSubmissions.filter(
          (sub) =>
            sub.studentId === stu.id &&
            canFacultyAccessRecord(facultyAccess, sub.className, sub.subject) &&
            (effectiveSubject === "ALL" || sub.subject === effectiveSubject),
        );

        const marksAvg = avgPct(stuMarks);
        const t1Avg = avgPct(stuAllTerms.filter((m) => m.term === "Term I"));
        const t2Avg = avgPct(stuAllTerms.filter((m) => m.term === "Term II"));
        const faAvgs = FA_ASSESSMENTS.map((fa) => ({
          fa,
          avg: avgPct(
            scopedMarksAllTermsAndFas.filter(
              (m) =>
                m.studentId === stu.id &&
                m.fa === fa &&
                (selectedTerm === "ALL" || m.term === selectedTerm),
            ),
          ),
        }));

        const tier =
          marksAvg >= 85 ? "Top Performer" : marksAvg >= 70 ? "On Track" : "Needs Attention";

        return {
          student: stu,
          marksAvg,
          t1Avg,
          t2Avg,
          faAvgs,
          approvedAssignments: stuSubs.filter((s) => s.status === "approved").length,
          totalAssignments: stuSubs.length,
          tier,
        };
      }),
    [
      assignmentSubmissions,
      effectiveSubject,
      facultyAccess,
      scopedMarks,
      scopedMarksAllTermsAndFas,
      scopedStudents,
      selectedFa,
      selectedTerm,
    ],
  );

  return (
    <div className="space-y-4 min-w-0">
      {/* Admin Access Policy Banner */}
      <div className="rounded-2xl border border-primary/25 bg-kpi-sky/70 p-3.5 text-xs flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="font-bold text-primary">
              {facultyAccess.isClassTeacher && facultyAccess.classTeacherOf
                ? `Class Teacher Access: ${facultyAccess.classTeacherOf} (Whole Class — All Subjects)`
                : "Subject Faculty Access Only (Decided by Admin)"}
            </p>
            <p className="text-muted-foreground break-words">
              {facultyAccess.isClassTeacher && facultyAccess.classTeacherOf
                ? `Full class & subject analytics enabled for ${facultyAccess.classTeacherOf}. Other classes show your teaching subjects (${facultyAccess.teachingSubjects.join(", ")}).`
                : `Not assigned as a Class Teacher. Showing only your teaching subject(s): ${facultyAccess.teachingSubjects.join(", ")} across classes.`}
            </p>
          </div>
        </div>
      </div>

      {/* Filters Bar: Class, Subject, Student + Term I/II + 4 FAs */}
      <div className="rounded-2xl border border-border bg-surface p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 shrink-0 text-primary" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold">
                Class, Subject & Student Analytics (Term I / II • 4 FAs)
              </h2>
              <p className="text-xs text-muted-foreground">
                Academic marks performance across terms and formative assessments
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="ana-class"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Class
            </label>
            <select
              id="ana-class"
              value={selectedClass}
              onChange={(e) => {
                const nextCls = e.target.value;
                setSelectedClass(nextCls);
                const nextAllowed = getAllowedSubjectsForScope(
                  facultyAccess,
                  nextCls,
                  ALL_ACADEMIC_SUBJECTS,
                );
                if (selectedSubject !== "ALL" && !nextAllowed.includes(selectedSubject)) {
                  setSelectedSubject("ALL");
                }
                if (
                  nextCls !== "ALL" &&
                  !students.some((s) => s.id === selectedStudentId && s.className === nextCls)
                ) {
                  setSelectedStudentId("ALL");
                }
              }}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
            >
              <option value="ALL">All Classes</option>
              {classOptions.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                  {isFullClassAllowed(facultyAccess, cls) ? " (Class Teacher)" : " (Subject Only)"}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0 space-y-1">
            <label
              htmlFor="ana-subject"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Subject ({allowedSubjects.length} Allowed)
            </label>
            <select
              id="ana-subject"
              value={effectiveSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
            >
              <option value="ALL">All Allowed Subjects</option>
              {allowedSubjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0 space-y-1">
            <label
              htmlFor="ana-student"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Student
            </label>
            <select
              id="ana-student"
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
            >
              <option value="ALL">All Students</option>
              {classStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Term I & Term II + 4 FAs Filter Pills */}
        <div className="grid gap-2.5 sm:grid-cols-2 border-t border-border pt-2.5">
          <div className="space-y-1">
            <span className="block text-[11px] font-medium text-muted-foreground">Term</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Analytics term filter">
              {(["ALL", ...MARKS_TERMS] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={selectedTerm === t}
                  onClick={() => setSelectedTerm(t)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                    selectedTerm === t
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground hover:bg-secondary/80",
                  )}
                >
                  {t === "ALL" ? "All Terms" : t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-medium text-muted-foreground">
              Formative Assessment (4 FAs)
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Analytics FA filter">
              {(["ALL", ...FA_ASSESSMENTS] as const).map((fa) => (
                <button
                  key={fa}
                  type="button"
                  aria-pressed={selectedFa === fa}
                  onClick={() => setSelectedFa(fa)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs font-semibold transition-colors",
                    selectedFa === fa
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground hover:bg-secondary/80",
                  )}
                >
                  {fa === "ALL" ? "All 4 FAs" : fa}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Headline Term & FA KPIs */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl bg-kpi-sky p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Students</p>
          <p className="mt-0.5 font-display text-xl font-extrabold text-primary">
            {scopedStudents.length}
          </p>
        </div>
        <div className="rounded-2xl bg-kpi-mint p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Term I Avg</p>
          <p className="mt-0.5 font-display text-xl font-extrabold text-status-present">
            {term1Avg}%
          </p>
        </div>
        <div className="rounded-2xl bg-kpi-lavender p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Term II Avg</p>
          <p className="mt-0.5 font-display text-xl font-extrabold text-primary">{term2Avg}%</p>
        </div>
        <div className="rounded-2xl bg-kpi-peach p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            {selectedFa === "ALL" ? "4-FA Combined" : `${selectedFa} Avg`}
          </p>
          <p className="mt-0.5 font-display text-xl font-extrabold text-foreground">
            {overallMarksAvg}%
          </p>
        </div>
      </div>

      {/* Term I vs Term II + 4 FAs Breakdown */}
      <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 space-y-3">
        <h3 className="font-display text-sm sm:text-base font-bold">
          Term I & Term II • Four Formative Assessments (FA 1 – FA 4)
        </h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {faBreakdown.map((item) => (
            <div
              key={item.fa}
              className="rounded-xl border border-border bg-background/40 p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-foreground">{item.fa}</span>
                <span className="font-bold text-primary">{item.avg}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.min(100, item.avg)}%` }}
                />
              </div>
              <p className="text-[10px] text-muted-foreground">{item.count} entries</p>
            </div>
          ))}
        </div>
      </div>

      {/* Class-Wise Performance */}
      <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 font-display text-sm sm:text-base font-bold">
            <Users className="h-4 w-4 text-primary" />
            Class-Wise Performance
          </h3>
          <span className="text-[11px] text-muted-foreground">Tap class to filter</span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {classAnalytics.map((cls) => (
            <button
              key={cls.className}
              type="button"
              onClick={() => {
                setSelectedClass(cls.className);
                setSelectedStudentId("ALL");
                const nextAllowed = getAllowedSubjectsForScope(
                  facultyAccess,
                  cls.className,
                  ALL_ACADEMIC_SUBJECTS,
                );
                if (selectedSubject !== "ALL" && !nextAllowed.includes(selectedSubject)) {
                  setSelectedSubject("ALL");
                }
              }}
              className={cn(
                "rounded-xl border p-3 text-left space-y-2 transition-colors",
                selectedClass === cls.className
                  ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                  : "border-border bg-background/40 hover:bg-accent/40",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold">{cls.className}</span>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold">
                  {cls.fullAccess ? "All Subjects" : facultyAccess.teachingSubjects.join(", ")}
                </span>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Marks Avg</span>
                  <span className="font-bold text-primary">{cls.marksAvg}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.min(100, cls.marksAvg)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground pt-0.5">
                  <span>
                    T-I: {cls.t1Avg}% • T-II: {cls.t2Avg}%
                  </span>
                  <span>Att: {cls.attAvg}%</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Subject-Wise Breakdown */}
      <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 space-y-3">
        <h3 className="flex items-center gap-1.5 font-display text-sm sm:text-base font-bold">
          <BookOpen className="h-4 w-4 text-primary" />
          Subject-Wise Performance ({selectedClass === "ALL" ? "Allowed Scope" : selectedClass})
        </h3>
        {subjectAnalytics.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No subject metrics match your current filters and Admin scope.
          </p>
        ) : (
          <div className="space-y-2.5">
            {subjectAnalytics.map((item) => (
              <div
                key={item.subject}
                className="rounded-xl border border-border bg-background/40 p-3 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-sm">{item.subject}</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-kpi-mint px-2 py-0.5 font-bold text-status-present">
                      Avg: {item.marksAvg}%
                    </span>
                    <span className="rounded-md bg-kpi-sky px-2 py-0.5 font-semibold text-primary">
                      Term I: {item.t1Avg}%
                    </span>
                    <span className="rounded-md bg-kpi-lavender px-2 py-0.5 font-semibold text-primary">
                      Term II: {item.t2Avg}%
                    </span>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-status-present transition-all"
                    style={{ width: `${Math.min(100, item.marksAvg)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Students of the Class Performance Table */}
      <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 space-y-3">
        <h3 className="flex items-center gap-1.5 font-display text-sm sm:text-base font-bold">
          <GraduationCap className="h-4 w-4 text-primary" />
          Students of {selectedClass === "ALL" ? "All Classes" : selectedClass} (
          {studentRows.length})
        </h3>

        <div className="space-y-2">
          {studentRows.map((row) => (
            <div
              key={row.student.id}
              className="rounded-xl border border-border bg-background/40 p-3 space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-display text-sm font-bold">{row.student.name}</p>
                    <span className="rounded-md bg-secondary px-2 py-0.5 text-[10px] font-semibold">
                      {row.student.className} • Roll {row.student.rollNo}
                    </span>
                  </div>
                </div>
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                    row.tier === "Top Performer"
                      ? "bg-kpi-mint text-status-present"
                      : row.tier === "On Track"
                        ? "bg-kpi-sky text-primary"
                        : "bg-kpi-peach text-status-leave",
                  )}
                >
                  <TrendingUp className="h-3 w-3" />
                  {row.tier}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
                <div className="rounded-lg bg-secondary/45 px-2.5 py-1.5">
                  <p className="text-[10px] text-muted-foreground">Marks Avg</p>
                  <p className="font-bold text-primary">{row.marksAvg}%</p>
                </div>
                <div className="rounded-lg bg-secondary/45 px-2.5 py-1.5">
                  <p className="text-[10px] text-muted-foreground">Term I / II</p>
                  <p className="font-bold">
                    {row.t1Avg}% / {row.t2Avg}%
                  </p>
                </div>
                <div className="rounded-lg bg-secondary/45 px-2.5 py-1.5">
                  <p className="text-[10px] text-muted-foreground">Attendance</p>
                  <p className="font-bold text-status-present">{row.student.attendancePct}%</p>
                </div>
                <div className="rounded-lg bg-secondary/45 px-2.5 py-1.5">
                  <p className="text-[10px] text-muted-foreground">Assignments</p>
                  <p className="font-bold">
                    {row.approvedAssignments}/{row.totalAssignments} Approved
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                {row.faAvgs.map((f) => (
                  <div key={f.fa} className="rounded-md bg-secondary/35 py-1">
                    <span className="block text-[10px] text-muted-foreground">{f.fa}</span>
                    <span className="font-bold text-foreground">{f.avg}%</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
