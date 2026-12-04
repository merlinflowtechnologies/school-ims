import { useMemo, useState, type FormEvent } from "react";
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock3,
  History,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type { QuizMcqQuestion } from "@/lib/erp-services-data";
import { useErp } from "@/lib/erp-store";
import {
  ALL_ACADEMIC_SUBJECTS,
  canFacultyAccessRecord,
  getAllowedSubjectsForScope,
  isFullClassAllowed,
} from "@/lib/faculty-access";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

const OPTION_LABELS = ["A", "B", "C", "D"] as const;

type DraftQuestion = Omit<QuizMcqQuestion, "id">;

function makeEmptyQuestion(): DraftQuestion {
  return {
    question: "",
    options: ["", "", "", ""],
    correctIndex: 0,
  };
}

export function FacultyQuizView() {
  const {
    students,
    quizzes: rawQuizzes,
    facultyQuizAttempts: rawQuizAttempts,
    facultyAccess,
    createQuiz,
  } = useErp();

  const quizzes = useMemo(() => (Array.isArray(rawQuizzes) ? rawQuizzes : []), [rawQuizzes]);
  const quizAttempts = useMemo(
    () => (Array.isArray(rawQuizAttempts) ? rawQuizAttempts : []),
    [rawQuizAttempts],
  );

  const classOptions = useMemo(
    () => Array.from(new Set(students.map((s) => s.className))),
    [students],
  );

  const [sectionView, setSectionView] = useState<"analytics" | "completion" | "create" | "history">(
    "analytics",
  );

  // Scope Quizzes & Attempts strictly by Admin Class Teacher / Subject Faculty rules
  const accessibleQuizzes = useMemo(
    () => quizzes.filter((q) => canFacultyAccessRecord(facultyAccess, q.className, q.subject)),
    [facultyAccess, quizzes],
  );
  const accessibleAttempts = useMemo(
    () => quizAttempts.filter((a) => canFacultyAccessRecord(facultyAccess, a.className, a.subject)),
    [facultyAccess, quizAttempts],
  );

  // Create Quiz state (Class -> Subject -> Unit -> Topic -> N 4-option MCQs)
  const [formClass, setFormClass] = useState<string>(classOptions[0] ?? "Class X - A");
  const formAllowedSubjects = useMemo(
    () => getAllowedSubjectsForScope(facultyAccess, formClass, ALL_ACADEMIC_SUBJECTS),
    [facultyAccess, formClass],
  );
  const [formSubject, setFormSubject] = useState<string>(formAllowedSubjects[0] ?? "Mathematics");
  const effectiveFormSubject = formAllowedSubjects.includes(formSubject)
    ? formSubject
    : (formAllowedSubjects[0] ?? "Mathematics");

  const [formUnit, setFormUnit] = useState<string>("");
  const [formTopic, setFormTopic] = useState<string>("");
  const [formTitle, setFormTitle] = useState<string>("");
  const [draftQuestions, setDraftQuestions] = useState<DraftQuestion[]>([makeEmptyQuestion()]);

  // Quiz Analytics Dashboard Filters (moved cleanly here from Class Insights!)
  const [anaClass, setAnaClass] = useState<string>("ALL");
  const anaAllowedSubjects = useMemo(
    () => getAllowedSubjectsForScope(facultyAccess, anaClass, ALL_ACADEMIC_SUBJECTS),
    [anaClass, facultyAccess],
  );
  const [anaSubject, setAnaSubject] = useState<string>("ALL");
  const effectiveAnaSubject =
    anaSubject === "ALL" || anaAllowedSubjects.includes(anaSubject) ? anaSubject : "ALL";
  const [anaStudentId, setAnaStudentId] = useState<string>("ALL");

  // Completion Tracker filters (Class -> Subject -> Quiz)
  const [compClass, setCompClass] = useState<string>(classOptions[0] ?? "Class X - A");
  const compAllowedSubjects = useMemo(
    () => getAllowedSubjectsForScope(facultyAccess, compClass, ALL_ACADEMIC_SUBJECTS),
    [compClass, facultyAccess],
  );
  const [compSubject, setCompSubject] = useState<string>("ALL");
  const effectiveCompSubject =
    compSubject === "ALL" || compAllowedSubjects.includes(compSubject) ? compSubject : "ALL";
  const [compQuizId, setCompQuizId] = useState<string>(accessibleQuizzes[0]?.id ?? "");

  // All Student Quiz History filters (Class -> Subject -> Student)
  const [histClass, setHistClass] = useState<string>("ALL");
  const histAllowedSubjects = useMemo(
    () => getAllowedSubjectsForScope(facultyAccess, histClass, ALL_ACADEMIC_SUBJECTS),
    [facultyAccess, histClass],
  );
  const [histSubject, setHistSubject] = useState<string>("ALL");
  const effectiveHistSubject =
    histSubject === "ALL" || histAllowedSubjects.includes(histSubject) ? histSubject : "ALL";
  const [histStudentId, setHistStudentId] = useState<string>("ALL");

  // --- Analytics Computations (respecting Admin policy) ---
  const anaClassStudents = useMemo(
    () => (anaClass === "ALL" ? students : students.filter((s) => s.className === anaClass)),
    [anaClass, students],
  );
  const anaScopedQuizzes = useMemo(
    () =>
      accessibleQuizzes.filter((q) => {
        if (anaClass !== "ALL" && q.className !== anaClass) return false;
        if (effectiveAnaSubject !== "ALL" && q.subject !== effectiveAnaSubject) return false;
        return true;
      }),
    [accessibleQuizzes, anaClass, effectiveAnaSubject],
  );
  const anaScopedAttempts = useMemo(
    () =>
      accessibleAttempts.filter((a) => {
        if (anaClass !== "ALL" && a.className !== anaClass) return false;
        if (effectiveAnaSubject !== "ALL" && a.subject !== effectiveAnaSubject) return false;
        if (anaStudentId !== "ALL" && a.studentId !== anaStudentId) return false;
        return true;
      }),
    [accessibleAttempts, anaClass, anaStudentId, effectiveAnaSubject],
  );

  const avgQuizPct = useMemo(() => {
    if (anaScopedAttempts.length === 0) return 0;
    return Math.round(
      anaScopedAttempts.reduce((acc, a) => acc + a.percentage, 0) / anaScopedAttempts.length,
    );
  }, [anaScopedAttempts]);

  const quizCompletionRate = useMemo(() => {
    let expected = 0;
    let completed = 0;
    for (const q of anaScopedQuizzes) {
      const clsStudents = students.filter(
        (s) => s.className === q.className && (anaStudentId === "ALL" || s.id === anaStudentId),
      );
      expected += clsStudents.length;
      const attemptedSet = new Set(
        accessibleAttempts.filter((a) => a.quizId === q.id).map((a) => a.studentId),
      );
      for (const stu of clsStudents) {
        if (attemptedSet.has(stu.id)) completed += 1;
      }
    }
    return expected > 0 ? Math.round((completed / expected) * 100) : 0;
  }, [accessibleAttempts, anaScopedQuizzes, anaStudentId, students]);

  const quizClassAnalytics = useMemo(
    () =>
      classOptions.map((cls) => {
        const clsQuizzes = accessibleQuizzes.filter(
          (q) =>
            q.className === cls &&
            (effectiveAnaSubject === "ALL" || q.subject === effectiveAnaSubject),
        );
        const clsAttempts = accessibleAttempts.filter(
          (a) =>
            a.className === cls &&
            (effectiveAnaSubject === "ALL" || a.subject === effectiveAnaSubject),
        );
        const avg =
          clsAttempts.length > 0
            ? Math.round(clsAttempts.reduce((sum, a) => sum + a.percentage, 0) / clsAttempts.length)
            : 0;
        return {
          className: cls,
          fullAccess: isFullClassAllowed(facultyAccess, cls),
          quizCount: clsQuizzes.length,
          attemptCount: clsAttempts.length,
          avg,
        };
      }),
    [accessibleAttempts, accessibleQuizzes, classOptions, effectiveAnaSubject, facultyAccess],
  );

  const quizSubjectAnalytics = useMemo(
    () =>
      anaAllowedSubjects
        .map((sub) => {
          const rows = anaScopedAttempts.filter((a) => a.subject === sub);
          const qCount = anaScopedQuizzes.filter((q) => q.subject === sub).length;
          const avg =
            rows.length > 0
              ? Math.round(rows.reduce((sum, a) => sum + a.percentage, 0) / rows.length)
              : 0;
          return {
            subject: sub,
            quizCount: qCount,
            attemptCount: rows.length,
            avg,
          };
        })
        .filter((x) => x.quizCount > 0 || x.attemptCount > 0),
    [anaAllowedSubjects, anaScopedAttempts, anaScopedQuizzes],
  );

  // --- Completion Tracker ---
  const compMatchingQuizzes = useMemo(
    () =>
      accessibleQuizzes.filter(
        (q) =>
          q.className === compClass &&
          (effectiveCompSubject === "ALL" || q.subject === effectiveCompSubject),
      ),
    [accessibleQuizzes, compClass, effectiveCompSubject],
  );

  const selectedQuiz = useMemo(
    () => compMatchingQuizzes.find((q) => q.id === compQuizId) ?? compMatchingQuizzes[0] ?? null,
    [compMatchingQuizzes, compQuizId],
  );

  const completionBreakdown = useMemo(() => {
    const classStudents = students.filter((s) => s.className === compClass);
    if (!selectedQuiz) {
      return {
        completed: [] as Array<{
          studentId: string;
          name: string;
          rollNo: number;
          score: number;
          total: number;
          pct: number;
          submittedAt: string;
        }>,
        notCompleted: classStudents,
        avgPct: 0,
      };
    }

    const attemptsForQuiz = accessibleAttempts.filter((a) => a.quizId === selectedQuiz.id);
    const attemptByStudent = new Map(attemptsForQuiz.map((a) => [a.studentId, a]));

    const completed: Array<{
      studentId: string;
      name: string;
      rollNo: number;
      score: number;
      total: number;
      pct: number;
      submittedAt: string;
    }> = [];
    const notCompleted: typeof classStudents = [];

    for (const stu of classStudents) {
      const attempt = attemptByStudent.get(stu.id);
      if (attempt) {
        completed.push({
          studentId: stu.id,
          name: stu.name,
          rollNo: stu.rollNo,
          score: attempt.score,
          total: attempt.totalQuestions,
          pct: attempt.percentage,
          submittedAt: attempt.submittedAt,
        });
      } else {
        notCompleted.push(stu);
      }
    }

    const avgPct =
      completed.length > 0
        ? Math.round(completed.reduce((sum, c) => sum + c.pct, 0) / completed.length)
        : 0;

    return { completed, notCompleted, avgPct };
  }, [accessibleAttempts, compClass, selectedQuiz, students]);

  // --- History ---
  const historyStudentOptions = useMemo(
    () => (histClass === "ALL" ? students : students.filter((s) => s.className === histClass)),
    [histClass, students],
  );

  const filteredHistory = useMemo(
    () =>
      accessibleAttempts.filter((a) => {
        if (histClass !== "ALL" && a.className !== histClass) return false;
        if (effectiveHistSubject !== "ALL" && a.subject !== effectiveHistSubject) return false;
        if (histStudentId !== "ALL" && a.studentId !== histStudentId) return false;
        return true;
      }),
    [accessibleAttempts, effectiveHistSubject, histClass, histStudentId],
  );

  const updateQuestionText = (qIdx: number, text: string) => {
    setDraftQuestions((prev) =>
      prev.map((q, idx) => (idx === qIdx ? { ...q, question: text } : q)),
    );
  };

  const updateQuestionOption = (qIdx: number, optIdx: number, val: string) => {
    setDraftQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx) return q;
        const nextOpts: [string, string, string, string] = [
          q.options[0],
          q.options[1],
          q.options[2],
          q.options[3],
        ];
        nextOpts[optIdx] = val;
        return { ...q, options: nextOpts };
      }),
    );
  };

  const updateQuestionCorrect = (qIdx: number, correctIdx: number) => {
    setDraftQuestions((prev) =>
      prev.map((q, idx) => (idx === qIdx ? { ...q, correctIndex: correctIdx } : q)),
    );
  };

  const handlePublishQuiz = (e: FormEvent) => {
    e.preventDefault();
    if (!formUnit.trim() || !formTopic.trim()) {
      toast.error("Please enter both Unit and Topic");
      return;
    }

    const invalidIndex = draftQuestions.findIndex(
      (q) => !q.question.trim() || q.options.some((opt) => !opt.trim()),
    );
    if (invalidIndex !== -1) {
      toast.error(`Please complete question ${invalidIndex + 1} and all 4 options`);
      return;
    }

    const title = formTitle.trim() || `${formTopic.trim()} Quiz`;
    const newId = createQuiz({
      className: formClass,
      subject: effectiveFormSubject,
      unit: formUnit.trim(),
      topic: formTopic.trim(),
      title,
      questions: draftQuestions.map((q) => ({
        question: q.question.trim(),
        options: [
          q.options[0].trim(),
          q.options[1].trim(),
          q.options[2].trim(),
          q.options[3].trim(),
        ],
        correctIndex: q.correctIndex,
      })),
    });

    setCompClass(formClass);
    setCompSubject(effectiveFormSubject);
    setCompQuizId(newId);
    setFormUnit("");
    setFormTopic("");
    setFormTitle("");
    setDraftQuestions([makeEmptyQuestion()]);
    setSectionView("completion");
    toast.success(`Quiz "${title}" (${draftQuestions.length} MCQs) published for ${formClass}`);
  };

  return (
    <div className="space-y-3.5 min-w-0">
      {/* Admin Access Policy Banner */}
      <div className="rounded-2xl border border-primary/25 bg-kpi-sky/70 p-3.5 text-xs flex items-start gap-2">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="font-bold text-primary">
            {facultyAccess.isClassTeacher && facultyAccess.classTeacherOf
              ? `Quiz Access: Class Teacher of ${facultyAccess.classTeacherOf}`
              : "Quiz Access: Subject Faculty Only (Admin Policy)"}
          </p>
          <p className="text-muted-foreground break-words">
            {facultyAccess.isClassTeacher && facultyAccess.classTeacherOf
              ? `All subjects permitted in ${facultyAccess.classTeacherOf}. Other classes are limited to ${facultyAccess.teachingSubjects.join(", ")}.`
              : `Quiz creation, completion & quiz analytics are scoped to your teaching subject(s): ${facultyAccess.teachingSubjects.join(", ")}.`}
          </p>
        </div>
      </div>

      {/* Header + Inner Tabs */}
      <div className="rounded-2xl border border-border bg-surface p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-primary" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold">Quizzes & Assessments</h2>
              <p className="text-xs text-muted-foreground">
                Create N-MCQ quizzes, track student completion, history & quiz analytics
              </p>
            </div>
          </div>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
            {accessibleQuizzes.length} Accessible Quizzes
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <button
            type="button"
            aria-pressed={sectionView === "analytics"}
            onClick={() => setSectionView("analytics")}
            className={cn(
              "inline-flex items-center justify-center gap-1 rounded-xl py-2 px-2 text-xs font-bold transition-colors",
              sectionView === "analytics"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-background text-muted-foreground",
            )}
          >
            <BarChart3 className="h-3.5 w-3.5 shrink-0" />
            <span>Quiz Analytics</span>
          </button>
          <button
            type="button"
            aria-pressed={sectionView === "completion"}
            onClick={() => setSectionView("completion")}
            className={cn(
              "inline-flex items-center justify-center gap-1 rounded-xl py-2 px-2 text-xs font-bold transition-colors",
              sectionView === "completion"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-background text-muted-foreground",
            )}
          >
            <Users className="h-3.5 w-3.5 shrink-0" />
            <span>Completion</span>
          </button>
          <button
            type="button"
            aria-pressed={sectionView === "create"}
            onClick={() => setSectionView("create")}
            className={cn(
              "inline-flex items-center justify-center gap-1 rounded-xl py-2 px-2 text-xs font-bold transition-colors",
              sectionView === "create"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-background text-muted-foreground",
            )}
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Create Quiz</span>
          </button>
          <button
            type="button"
            aria-pressed={sectionView === "history"}
            onClick={() => setSectionView("history")}
            className={cn(
              "inline-flex items-center justify-center gap-1 rounded-xl py-2 px-2 text-xs font-bold transition-colors",
              sectionView === "history"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-background text-muted-foreground",
            )}
          >
            <History className="h-3.5 w-3.5 shrink-0" />
            <span>All History</span>
          </button>
        </div>
      </div>

      {/* View 1: Quiz Analytics Dashboard (Moved into Quiz Creator!) */}
      {sectionView === "analytics" && (
        <div className="space-y-3.5 min-w-0">
          <div className="rounded-2xl border border-border bg-surface p-3.5 sm:p-4 space-y-2.5">
            <h3 className="font-display text-sm sm:text-base font-bold">
              Quiz Analytics Dashboard
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="min-w-0 space-y-1">
                <label
                  htmlFor="quiz-ana-class"
                  className="block text-[11px] font-medium text-muted-foreground"
                >
                  Class
                </label>
                <select
                  id="quiz-ana-class"
                  value={anaClass}
                  onChange={(e) => {
                    const nextCls = e.target.value;
                    setAnaClass(nextCls);
                    const nextAllowed = getAllowedSubjectsForScope(
                      facultyAccess,
                      nextCls,
                      ALL_ACADEMIC_SUBJECTS,
                    );
                    if (anaSubject !== "ALL" && !nextAllowed.includes(anaSubject)) {
                      setAnaSubject("ALL");
                    }
                    if (
                      nextCls !== "ALL" &&
                      !students.some((s) => s.id === anaStudentId && s.className === nextCls)
                    ) {
                      setAnaStudentId("ALL");
                    }
                  }}
                  className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
                >
                  <option value="ALL">All Classes</option>
                  {classOptions.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                      {isFullClassAllowed(facultyAccess, cls)
                        ? " (Class Teacher)"
                        : " (Subject Only)"}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0 space-y-1">
                <label
                  htmlFor="quiz-ana-subject"
                  className="block text-[11px] font-medium text-muted-foreground"
                >
                  Subject ({anaAllowedSubjects.length} Allowed)
                </label>
                <select
                  id="quiz-ana-subject"
                  value={effectiveAnaSubject}
                  onChange={(e) => setAnaSubject(e.target.value)}
                  className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
                >
                  <option value="ALL">All Allowed Subjects</option>
                  {anaAllowedSubjects.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0 space-y-1">
                <label
                  htmlFor="quiz-ana-student"
                  className="block text-[11px] font-medium text-muted-foreground"
                >
                  Student
                </label>
                <select
                  id="quiz-ana-student"
                  value={anaStudentId}
                  onChange={(e) => setAnaStudentId(e.target.value)}
                  className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
                >
                  <option value="ALL">All Students</option>
                  {anaClassStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl bg-kpi-sky p-3.5">
              <p className="text-[11px] text-muted-foreground">Quizzes</p>
              <p className="font-display text-xl font-extrabold text-primary">
                {anaScopedQuizzes.length}
              </p>
            </div>
            <div className="rounded-2xl bg-kpi-mint p-3.5">
              <p className="text-[11px] text-muted-foreground">Attempts</p>
              <p className="font-display text-xl font-extrabold text-status-present">
                {anaScopedAttempts.length}
              </p>
            </div>
            <div className="rounded-2xl bg-kpi-lavender p-3.5">
              <p className="text-[11px] text-muted-foreground">Avg Quiz Score</p>
              <p className="font-display text-xl font-extrabold text-primary">{avgQuizPct}%</p>
            </div>
            <div className="rounded-2xl bg-kpi-peach p-3.5">
              <p className="text-[11px] text-muted-foreground">Completion Rate</p>
              <p className="font-display text-xl font-extrabold text-foreground">
                {quizCompletionRate}%
              </p>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            {/* Class-Wise Quiz Performance */}
            <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 space-y-2.5">
              <h4 className="flex items-center gap-1.5 font-display text-sm font-bold">
                <Users className="h-4 w-4 text-primary" />
                Class-Wise Quiz Avg
              </h4>
              {quizClassAnalytics.map((c) => (
                <div
                  key={c.className}
                  className="rounded-xl border border-border bg-background/40 p-2.5 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold">
                      {c.className}{" "}
                      <span className="text-[10px] font-normal text-muted-foreground">
                        ({c.fullAccess ? "All Subjects" : facultyAccess.teachingSubjects.join(", ")}
                        )
                      </span>
                    </span>
                    <span className="font-bold text-primary">{c.avg}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.min(100, c.avg)}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    {c.quizCount} quizzes • {c.attemptCount} submissions
                  </p>
                </div>
              ))}
            </div>

            {/* Subject-Wise Quiz Performance */}
            <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 space-y-2.5">
              <h4 className="flex items-center gap-1.5 font-display text-sm font-bold">
                <BookOpen className="h-4 w-4 text-primary" />
                Subject-Wise Quiz Avg
              </h4>
              {quizSubjectAnalytics.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No quizzes match the selected filters & Admin scope.
                </p>
              ) : (
                quizSubjectAnalytics.map((s) => (
                  <div
                    key={s.subject}
                    className="rounded-xl border border-border bg-background/40 p-2.5 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold">{s.subject}</span>
                      <span className="font-bold text-status-present">{s.avg}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-status-present"
                        style={{ width: `${Math.min(100, s.avg)}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      {s.quizCount} quizzes • {s.attemptCount} submissions
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* View 2: Create Quiz (Class -> Subject (Admin-scoped!) -> Unit -> Topic -> N MCQs) */}
      {sectionView === "create" && (
        <form
          onSubmit={handlePublishQuiz}
          className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3.5"
        >
          <h3 className="font-display text-base font-bold">
            Create MCQ Quiz (Class → Subject → Unit → Topic)
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0 space-y-1">
              <Label htmlFor="quiz-class" className="text-xs font-semibold">
                1. Class
              </Label>
              <select
                id="quiz-class"
                value={formClass}
                onChange={(e) => {
                  const nextCls = e.target.value;
                  setFormClass(nextCls);
                  const nextAllowed = getAllowedSubjectsForScope(
                    facultyAccess,
                    nextCls,
                    ALL_ACADEMIC_SUBJECTS,
                  );
                  if (!nextAllowed.includes(formSubject)) {
                    setFormSubject(nextAllowed[0] ?? "Mathematics");
                  }
                }}
                className="h-9 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
              >
                {classOptions.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0 space-y-1">
              <Label htmlFor="quiz-subject" className="text-xs font-semibold">
                2. Subject ({formAllowedSubjects.length} Allowed)
              </Label>
              <select
                id="quiz-subject"
                value={effectiveFormSubject}
                onChange={(e) => setFormSubject(e.target.value)}
                className="h-9 w-full min-w-0 max-w-full rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
              >
                {formAllowedSubjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="min-w-0 space-y-1">
              <Label htmlFor="quiz-unit" className="text-xs font-semibold">
                3. Unit
              </Label>
              <Input
                id="quiz-unit"
                value={formUnit}
                onChange={(e) => setFormUnit(e.target.value)}
                placeholder="e.g. Unit 4: Equations"
                className="h-9 text-xs"
                required
              />
            </div>
            <div className="min-w-0 space-y-1">
              <Label htmlFor="quiz-topic" className="text-xs font-semibold">
                4. Topic
              </Label>
              <Input
                id="quiz-topic"
                value={formTopic}
                onChange={(e) => setFormTopic(e.target.value)}
                placeholder="e.g. Completing Square"
                className="h-9 text-xs"
                required
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="quiz-title" className="text-xs font-semibold">
              Quiz Title (Optional)
            </Label>
            <Input
              id="quiz-title"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Defaults to Topic Quiz if left blank"
              className="h-9 text-xs"
            />
          </div>

          <div className="space-y-3 border-t border-border pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold">MCQ Questions ({draftQuestions.length})</span>
              <button
                type="button"
                onClick={() => setDraftQuestions((p) => [...p, makeEmptyQuestion()])}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-secondary px-2.5 py-1.5 text-xs font-semibold hover:bg-accent"
              >
                <Plus className="h-3.5 w-3.5 text-primary" />
                Add Question
              </button>
            </div>

            {draftQuestions.map((q, qIdx) => (
              <div
                key={qIdx}
                className="min-w-0 rounded-xl border border-border bg-background/50 p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-primary">Question {qIdx + 1}</span>
                  {draftQuestions.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove question ${qIdx + 1}`}
                      onClick={() => setDraftQuestions((p) => p.filter((_, idx) => idx !== qIdx))}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-destructive hover:underline"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove
                    </button>
                  )}
                </div>

                <Input
                  aria-label={`Question ${qIdx + 1} text`}
                  value={q.question}
                  onChange={(e) => updateQuestionText(qIdx, e.target.value)}
                  placeholder={`Enter question ${qIdx + 1}...`}
                  className="h-9 text-xs"
                  required
                />

                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {OPTION_LABELS.map((letter, optIdx) => (
                    <div key={letter} className="flex items-center gap-1.5 min-w-0">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-secondary text-[11px] font-bold">
                        {letter}
                      </span>
                      <Input
                        aria-label={`Question ${qIdx + 1} Option ${letter}`}
                        value={q.options[optIdx] ?? ""}
                        onChange={(e) => updateQuestionOption(qIdx, optIdx, e.target.value)}
                        placeholder={`Option ${letter}`}
                        className="h-8 min-w-0 flex-1 text-xs"
                        required
                      />
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Correct Answer:
                  </span>
                  {OPTION_LABELS.map((letter, optIdx) => (
                    <button
                      key={letter}
                      type="button"
                      aria-label={`Question ${qIdx + 1} correct option ${letter}`}
                      onClick={() => updateQuestionCorrect(qIdx, optIdx)}
                      className={cn(
                        "rounded-lg border px-2.5 py-1 text-[11px] font-bold",
                        q.correctIndex === optIdx
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-surface text-foreground",
                      )}
                    >
                      Option {letter}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <Button type="submit" className="w-full rounded-xl">
            Publish Quiz ({draftQuestions.length} Question
            {draftQuestions.length === 1 ? "" : "s"})
          </Button>
        </form>
      )}

      {/* View 3: Completion Status */}
      {sectionView === "completion" && (
        <div className="space-y-3 min-w-0">
          <div className="rounded-2xl border border-border bg-surface p-3.5 sm:p-4 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0 space-y-1">
                <label
                  htmlFor="quiz-comp-class"
                  className="block text-[11px] font-medium text-muted-foreground"
                >
                  Class
                </label>
                <select
                  id="quiz-comp-class"
                  value={compClass}
                  onChange={(e) => {
                    const nextCls = e.target.value;
                    setCompClass(nextCls);
                    const nextAllowed = getAllowedSubjectsForScope(
                      facultyAccess,
                      nextCls,
                      ALL_ACADEMIC_SUBJECTS,
                    );
                    const nextSub =
                      compSubject !== "ALL" && !nextAllowed.includes(compSubject)
                        ? "ALL"
                        : compSubject;
                    if (nextSub !== compSubject) setCompSubject(nextSub);
                    const first = accessibleQuizzes.find(
                      (q) =>
                        q.className === nextCls && (nextSub === "ALL" || q.subject === nextSub),
                    );
                    setCompQuizId(first?.id ?? "");
                  }}
                  className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
                >
                  {classOptions.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0 space-y-1">
                <label
                  htmlFor="quiz-comp-subject"
                  className="block text-[11px] font-medium text-muted-foreground"
                >
                  Subject
                </label>
                <select
                  id="quiz-comp-subject"
                  value={effectiveCompSubject}
                  onChange={(e) => {
                    const nextSub = e.target.value;
                    setCompSubject(nextSub);
                    const first = accessibleQuizzes.find(
                      (q) =>
                        q.className === compClass && (nextSub === "ALL" || q.subject === nextSub),
                    );
                    setCompQuizId(first?.id ?? "");
                  }}
                  className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
                >
                  <option value="ALL">All Allowed Subjects</option>
                  {compAllowedSubjects.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="quiz-comp-select"
                className="block text-[11px] font-medium text-muted-foreground"
              >
                Select Quiz ({compMatchingQuizzes.length} available)
              </label>
              <select
                id="quiz-comp-select"
                value={selectedQuiz?.id ?? ""}
                onChange={(e) => setCompQuizId(e.target.value)}
                className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2.5 text-xs font-semibold"
              >
                {compMatchingQuizzes.length === 0 ? (
                  <option value="">No accessible quizzes for this selection</option>
                ) : (
                  compMatchingQuizzes.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.subject}: {q.title} ({q.questions.length} MCQs)
                    </option>
                  ))
                )}
              </select>
            </div>

            {selectedQuiz && (
              <div className="rounded-xl bg-secondary/45 px-3 py-2 text-xs">
                <p className="font-bold text-foreground">
                  {selectedQuiz.unit} • {selectedQuiz.topic}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {selectedQuiz.className} • {selectedQuiz.subject} •{" "}
                  {selectedQuiz.questions.length} Questions • Created {selectedQuiz.createdAtLabel}
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-kpi-mint p-3 text-center">
              <p className="text-[11px] font-medium text-muted-foreground">Completed</p>
              <p className="font-display text-lg font-extrabold text-status-present">
                {completionBreakdown.completed.length}
              </p>
            </div>
            <div className="rounded-xl bg-kpi-peach p-3 text-center">
              <p className="text-[11px] font-medium text-muted-foreground">Not Completed</p>
              <p className="font-display text-lg font-extrabold text-status-leave">
                {completionBreakdown.notCompleted.length}
              </p>
            </div>
            <div className="rounded-xl bg-kpi-sky p-3 text-center">
              <p className="text-[11px] font-medium text-muted-foreground">Avg Score</p>
              <p className="font-display text-lg font-extrabold text-primary">
                {completionBreakdown.avgPct}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
            <div className="min-w-0 rounded-2xl border border-border bg-surface p-3.5 space-y-2">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-status-present">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Completed Students ({completionBreakdown.completed.length})
              </h3>
              {completionBreakdown.completed.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No student submissions yet for this selection.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {completionBreakdown.completed.map((c) => (
                    <div
                      key={c.studentId}
                      className="flex items-center justify-between gap-2 rounded-xl bg-kpi-mint/45 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold truncate">{c.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Roll {c.rollNo} • {c.submittedAt}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-surface px-2.5 py-0.5 font-bold text-status-present">
                        {c.score}/{c.total} ({c.pct}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="min-w-0 rounded-2xl border border-border bg-surface p-3.5 space-y-2">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-status-leave">
                <Clock3 className="h-4 w-4 shrink-0" />
                Not Completed ({completionBreakdown.notCompleted.length})
              </h3>
              {completionBreakdown.notCompleted.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  All students in {compClass} have completed this quiz.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {completionBreakdown.notCompleted.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-kpi-peach/45 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold truncate">{s.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Roll {s.rollNo} • Adm {s.admissionNo}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-bold text-destructive">
                        Not Completed
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* View 4: Quiz History of All Students */}
      {sectionView === "history" && (
        <div className="min-w-0 rounded-2xl border border-border bg-surface p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold">
              Quiz History of All Students ({filteredHistory.length})
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="min-w-0 space-y-1">
              <label
                htmlFor="quiz-hist-class"
                className="block text-[11px] font-medium text-muted-foreground"
              >
                Class
              </label>
              <select
                id="quiz-hist-class"
                value={histClass}
                onChange={(e) => {
                  const next = e.target.value;
                  setHistClass(next);
                  const nextAllowed = getAllowedSubjectsForScope(
                    facultyAccess,
                    next,
                    ALL_ACADEMIC_SUBJECTS,
                  );
                  if (histSubject !== "ALL" && !nextAllowed.includes(histSubject)) {
                    setHistSubject("ALL");
                  }
                  if (
                    next !== "ALL" &&
                    !students.some((s) => s.id === histStudentId && s.className === next)
                  ) {
                    setHistStudentId("ALL");
                  }
                }}
                className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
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
                htmlFor="quiz-hist-subject"
                className="block text-[11px] font-medium text-muted-foreground"
              >
                Subject
              </label>
              <select
                id="quiz-hist-subject"
                value={effectiveHistSubject}
                onChange={(e) => setHistSubject(e.target.value)}
                className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
              >
                <option value="ALL">All Allowed Subjects</option>
                {histAllowedSubjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0 space-y-1">
              <label
                htmlFor="quiz-hist-student"
                className="block text-[11px] font-medium text-muted-foreground"
              >
                Student
              </label>
              <select
                id="quiz-hist-student"
                value={histStudentId}
                onChange={(e) => setHistStudentId(e.target.value)}
                className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
              >
                <option value="ALL">All Students</option>
                {historyStudentOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              No quiz attempts match the selected filters & Admin permissions.
            </p>
          ) : (
            <div className="space-y-2">
              {filteredHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/40 p-3 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-sm text-foreground">{item.studentName}</span>
                      <span className="rounded-md bg-kpi-sky px-2 py-0.5 text-[10px] font-bold text-primary">
                        {item.className}
                      </span>
                      <span className="rounded-md bg-secondary px-2 py-0.5 text-[10px] font-semibold">
                        {item.subject}
                      </span>
                    </div>
                    <p className="font-semibold text-primary">
                      {item.quizTitle} • {item.unit} ({item.topic})
                    </p>
                    <p className="text-[11px] text-muted-foreground">{item.submittedAt}</p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-3 py-1 text-xs font-bold",
                      item.percentage >= 80
                        ? "bg-kpi-mint text-status-present"
                        : item.percentage >= 50
                          ? "bg-kpi-sky text-primary"
                          : "bg-kpi-peach text-status-leave",
                    )}
                  >
                    {item.score}/{item.totalQuestions} ({item.percentage}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
