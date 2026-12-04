import { SCHOOL_SUBJECTS } from "./erp-seed";
import type { ExamCode, ExamResult } from "./erp-types";

export interface ExamComparisonPoint {
  examCode: ExamCode;
  termGroup: "Term 1" | "Term 2";
  examDate: string;
  studentPct: number;
  classAvgPct: number;
  deltaVsClass: number;
}

export interface SubjectPerformanceComparison {
  subject: string;
  firstPct: number;
  latestPct: number;
  growthPct: number;
  studentAvgPct: number;
  classAvgPct: number;
  deltaVsClass: number;
}

export interface StudentPerformanceAnalytics {
  overallExamAvgPct: number;
  classBenchmarkAvgPct: number;
  overallDeltaVsClass: number;
  term1AvgPct: number;
  term2AvgPct: number;
  termGrowthPct: number;
  examGrowthPct: number;
  strongestSubject: SubjectPerformanceComparison | null;
  focusSubject: SubjectPerformanceComparison | null;
  examTimeline: ExamComparisonPoint[];
  subjectComparisons: SubjectPerformanceComparison[];
}

const EXAM_ORDER: ExamCode[] = ["FA1", "FA2", "SA1", "FA3", "FA4", "SA2"];

const DEFAULT_CLASS_EXAM_BENCHMARK: Record<ExamCode, number> = {
  FA1: 82,
  FA2: 84,
  SA1: 85,
  FA3: 86,
  FA4: 87,
  SA2: 88,
};

const DEFAULT_CLASS_SUBJECT_BENCHMARK: Record<string, number> = {
  Telugu: 85,
  Hindi: 86,
  English: 84,
  Maths: 83,
  Science: 82,
  Social: 84,
  EVS: 88,
};

function calcExamPct(result: ExamResult): number {
  const marks = result.subjects.reduce((sum, s) => sum + s.marks, 0);
  const max = result.subjects.reduce((sum, s) => sum + s.maxMarks, 0);
  return max > 0 ? Math.round((marks / max) * 100) : 0;
}

function normalizeTermGroup(termGroup: ExamResult["termGroup"]): "Term 1" | "Term 2" {
  return termGroup === "Term 2" || termGroup === "Term II" ? "Term 2" : "Term 1";
}

/** Builds chronological, term-over-term, and class-benchmark comparison analytics for a student. */
export function buildStudentPerformanceAnalytics(
  results: ExamResult[],
  studentId: string,
): StudentPerformanceAnalytics {
  const studentResults = results
    .filter((r) => r.studentId === studentId && r.published)
    .sort((a, b) => EXAM_ORDER.indexOf(a.examCode) - EXAM_ORDER.indexOf(b.examCode));

  const examTimeline: ExamComparisonPoint[] = studentResults.map((res) => {
    const studentPct = calcExamPct(res);
    const classAvgPct = DEFAULT_CLASS_EXAM_BENCHMARK[res.examCode];

    return {
      examCode: res.examCode,
      termGroup: normalizeTermGroup(res.termGroup),
      examDate: res.examDate,
      studentPct,
      classAvgPct,
      deltaVsClass: studentPct - classAvgPct,
    };
  });

  const overallExamAvgPct =
    examTimeline.length > 0
      ? Math.round(examTimeline.reduce((sum, e) => sum + e.studentPct, 0) / examTimeline.length)
      : 0;

  const classBenchmarkAvgPct =
    examTimeline.length > 0
      ? Math.round(examTimeline.reduce((sum, e) => sum + e.classAvgPct, 0) / examTimeline.length)
      : 85;

  const term1Exams = examTimeline.filter((e) => e.termGroup === "Term 1");
  const term2Exams = examTimeline.filter((e) => e.termGroup === "Term 2");
  const term1AvgPct =
    term1Exams.length > 0
      ? Math.round(term1Exams.reduce((sum, e) => sum + e.studentPct, 0) / term1Exams.length)
      : 0;
  const term2AvgPct =
    term2Exams.length > 0
      ? Math.round(term2Exams.reduce((sum, e) => sum + e.studentPct, 0) / term2Exams.length)
      : 0;

  const firstExam = examTimeline[0];
  const latestExam = examTimeline[examTimeline.length - 1];
  const examGrowthPct = firstExam && latestExam ? latestExam.studentPct - firstExam.studentPct : 0;

  const subjectComparisons: SubjectPerformanceComparison[] = SCHOOL_SUBJECTS.map((subject) => {
    const entries = studentResults
      .map((res) => {
        const mark = res.subjects.find((s) => s.subject === subject);
        return mark && mark.maxMarks > 0 ? Math.round((mark.marks / mark.maxMarks) * 100) : null;
      })
      .filter((v): v is number => v !== null);

    const firstPct = entries[0] ?? 0;
    const latestPct = entries[entries.length - 1] ?? 0;
    const studentAvgPct =
      entries.length > 0 ? Math.round(entries.reduce((s, v) => s + v, 0) / entries.length) : 0;

    const classAvgPct = DEFAULT_CLASS_SUBJECT_BENCHMARK[subject] ?? 84;

    return {
      subject,
      firstPct,
      latestPct,
      growthPct: latestPct - firstPct,
      studentAvgPct,
      classAvgPct,
      deltaVsClass: studentAvgPct - classAvgPct,
    };
  });

  const ranked = [...subjectComparisons].sort((a, b) => b.latestPct - a.latestPct);

  return {
    overallExamAvgPct,
    classBenchmarkAvgPct,
    overallDeltaVsClass: overallExamAvgPct - classBenchmarkAvgPct,
    term1AvgPct,
    term2AvgPct,
    termGrowthPct: term2AvgPct - term1AvgPct,
    examGrowthPct,
    strongestSubject: ranked[0] ?? null,
    focusSubject: ranked[ranked.length - 1] ?? null,
    examTimeline,
    subjectComparisons,
  };
}
