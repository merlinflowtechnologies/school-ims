import * as XLSX from "xlsx";
import type { AttendanceTerm, FaAssessment, StudentProfile } from "./erp-types";

export interface ParsedMarksResult {
  matchedMarks: Record<string, string>;
  matchedCount: number;
  skippedOtherClass: number;
  unmatchedRows: string[];
  detectedMaxMarks?: number;
  detectedColumn?: string;
}

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function normalizeName(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function normalizeClassLabel(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "");
}

function findHeaderRowIndex(rows: unknown[][]): number {
  const limit = Math.min(rows.length, 10);
  for (let i = 0; i < limit; i++) {
    const row = rows[i] ?? [];
    const normalized = row.map(normalizeHeader);
    const hasStudentCol = normalized.some(
      (h) =>
        h.includes("adm") ||
        h.includes("roll") ||
        h.includes("student") ||
        h === "name" ||
        h === "fullname",
    );
    const hasScoreCol = normalized.some(
      (h) =>
        h.includes("mark") ||
        h.includes("score") ||
        h.startsWith("fa") ||
        h === "total" ||
        h === "obtained",
    );
    if (hasStudentCol && hasScoreCol) return i;
    if (hasStudentCol && normalized.filter(Boolean).length >= 2) return i;
  }
  return 0;
}

/**
 * Parses an Excel (.xlsx, .xls, or .csv) buffer and maps rows to students in
 * the selected class by Admission No, Roll No, or Student Name.
 */
export function parseMarksExcelBuffer(
  buffer: ArrayBuffer,
  options: {
    students: StudentProfile[];
    selectedClass: string;
    subject: string;
    fa: FaAssessment;
    defaultMaxMarks: number;
  },
): ParsedMarksResult {
  const workbook = XLSX.read(new Uint8Array(buffer), { type: "array" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    return { matchedMarks: {}, matchedCount: 0, skippedOtherClass: 0, unmatchedRows: [] };
  }

  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    return { matchedMarks: {}, matchedCount: 0, skippedOtherClass: 0, unmatchedRows: [] };
  }

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "" });
  if (matrix.length < 2) {
    return { matchedMarks: {}, matchedCount: 0, skippedOtherClass: 0, unmatchedRows: [] };
  }

  const headerRowIdx = findHeaderRowIndex(matrix);
  const rawHeaders = (matrix[headerRowIdx] ?? []).map((cell) => String(cell ?? "").trim());
  const normHeaders = rawHeaders.map(normalizeHeader);

  const findCol = (predicate: (norm: string, index: number) => boolean): number =>
    normHeaders.findIndex(predicate);

  const admCol = findCol(
    (h) => h === "adm" || h === "admno" || h === "admissionno" || h === "admissionnumber",
  );
  const rollCol = findCol(
    (h) => h === "roll" || h === "rollno" || h === "rollnumber" || h === "rno",
  );
  const nameCol = findCol(
    (h) => h === "studentname" || h === "name" || h === "student" || h === "fullname",
  );
  const classCol = findCol((h) => h === "class" || h === "classname" || h === "grade");
  const maxMarksCol = findCol((h) => h === "maxmarks" || h === "max" || h === "outof");

  const normFa = normalizeHeader(options.fa);
  const normSubject = normalizeHeader(options.subject);

  let marksCol = findCol((h) => h === normFa);
  if (marksCol < 0) marksCol = findCol((h) => h === normSubject);
  if (marksCol < 0) {
    marksCol = findCol(
      (h) =>
        h === "marks" ||
        h === "mark" ||
        h === "score" ||
        h === "marksobtained" ||
        h === "obtainedmarks" ||
        h === "obtained" ||
        h === "total",
    );
  }
  if (marksCol < 0) {
    marksCol = findCol(
      (h, idx) =>
        Boolean(h) &&
        idx !== admCol &&
        idx !== rollCol &&
        idx !== nameCol &&
        idx !== classCol &&
        idx !== maxMarksCol &&
        h !== "sno" &&
        h !== "srno" &&
        h !== "slno",
    );
  }

  if (marksCol < 0) {
    return { matchedMarks: {}, matchedCount: 0, skippedOtherClass: 0, unmatchedRows: [] };
  }

  const classStudents = options.students.filter((s) => s.className === options.selectedClass);
  const normTargetClass = normalizeClassLabel(options.selectedClass);

  // Detect optional maxMarks from the first populated row
  let detectedMaxMarks: number | undefined;
  if (maxMarksCol >= 0) {
    for (let r = headerRowIdx + 1; r < matrix.length; r++) {
      const candidate = Number(matrix[r]?.[maxMarksCol]);
      if (Number.isFinite(candidate) && candidate > 0) {
        detectedMaxMarks = candidate;
        break;
      }
    }
  }
  const effectiveMax = detectedMaxMarks ?? options.defaultMaxMarks;

  const matchedMarks: Record<string, string> = {};
  const unmatchedRows: string[] = [];
  let skippedOtherClass = 0;

  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r];
    if (!row || row.every((cell) => String(cell ?? "").trim() === "")) continue;

    if (classCol >= 0) {
      const rowClass = normalizeClassLabel(row[classCol]);
      if (rowClass && rowClass !== normTargetClass) {
        skippedOtherClass += 1;
        continue;
      }
    }

    const rawAdm =
      admCol >= 0
        ? String(row[admCol] ?? "")
            .trim()
            .toLowerCase()
        : "";
    const rawRoll = rollCol >= 0 ? Number(row[rollCol]) : NaN;
    const rawName = nameCol >= 0 ? normalizeName(row[nameCol]) : "";

    const matchedStudent = classStudents.find((stu) => {
      if (rawAdm && stu.admissionNo.toLowerCase() === rawAdm) return true;
      if (Number.isFinite(rawRoll) && rawRoll > 0 && stu.rollNo === rawRoll) return true;
      if (rawName && normalizeName(stu.name) === rawName) return true;
      return false;
    });

    if (!matchedStudent) {
      const label =
        (nameCol >= 0 ? String(row[nameCol] ?? "").trim() : "") ||
        (admCol >= 0 ? String(row[admCol] ?? "").trim() : "") ||
        (rollCol >= 0 ? `Roll ${String(row[rollCol] ?? "").trim()}` : `Row ${r + 1}`);
      if (label) unmatchedRows.push(label);
      continue;
    }

    const rawScore = String(row[marksCol] ?? "").trim();
    if (rawScore === "") continue;
    const parsedScore = Number(rawScore);
    if (!Number.isFinite(parsedScore) || parsedScore < 0 || parsedScore > effectiveMax) {
      continue;
    }

    matchedMarks[matchedStudent.id] = String(parsedScore);
  }

  return {
    matchedMarks,
    matchedCount: Object.keys(matchedMarks).length,
    skippedOtherClass,
    unmatchedRows,
    ...(detectedMaxMarks ? { detectedMaxMarks } : {}),
    ...(rawHeaders[marksCol] ? { detectedColumn: rawHeaders[marksCol] } : {}),
  };
}

export function buildMarksTemplateBytes(options: {
  students: StudentProfile[];
  className: string;
  subject: string;
  term: AttendanceTerm;
  fa: FaAssessment;
  maxMarks: number;
  currentDraft: Record<string, string>;
}): Uint8Array {
  const classStudents = options.students
    .filter((s) => s.className === options.className)
    .sort((a, b) => a.rollNo - b.rollNo);

  const rows = classStudents.map((stu) => ({
    "Roll No": stu.rollNo,
    "Admission No": stu.admissionNo,
    "Student Name": stu.name,
    Class: options.className,
    Subject: options.subject,
    Term: options.term,
    Assessment: options.fa,
    Marks: options.currentDraft[stu.id] ?? "",
    "Max Marks": options.maxMarks,
  }));

  const sheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, `${options.term} ${options.fa}`);
  const out = XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new Uint8Array(out);
}

export function downloadMarksTemplate(options: {
  students: StudentProfile[];
  className: string;
  subject: string;
  term: AttendanceTerm;
  fa: FaAssessment;
  maxMarks: number;
  currentDraft: Record<string, string>;
}): void {
  const bytes = buildMarksTemplateBytes(options);
  const blob = new Blob([new Uint8Array(bytes)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const safeName = `${options.className}_${options.subject}_${options.term}_${options.fa}`
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeName}_Marks.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
