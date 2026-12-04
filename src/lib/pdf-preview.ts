import type { SalaryRecord } from "./erp-services-data";
import type { AssignmentSubmission } from "./erp-types";

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, "-")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapLines(text: string, maxChars = 72): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length > maxChars) {
      if (current) lines.push(current);
      current = w;
    } else {
      current = current ? `${current} ${w}` : w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function buildTextPdfBytes(lines: string[]): Uint8Array {
  const commands: string[] = ["BT", "/F1 12 Tf", "48 740 Td", "18 TL"];
  lines.forEach((line, idx) => {
    commands.push(`(${escapePdfText(line)}) Tj`);
    if (idx < lines.length - 1) commands.push("T*");
  });
  commands.push("ET");
  const streamBody = commands.join("\n");
  const encoder = new TextEncoder();
  const streamByteLen = encoder.encode(streamBody).length;

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${streamByteLen} >>\nstream\n${streamBody}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(encoder.encode(pdf).length);
    pdf += obj;
  }

  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return encoder.encode(pdf);
}

/**
 * Generates a valid single-page PDF-1.4 document in memory for any assignment
 * submission so seeded/mock PDFs can be previewed and downloaded cleanly.
 */
export function buildSubmissionPdfBytes(sub: AssignmentSubmission): Uint8Array {
  const lines = [
    "MERLINFLOW SCHOOL ERP - STUDENT ASSIGNMENT SUBMISSION",
    "------------------------------------------------------------------",
    `File: ${sub.attachmentName}`,
    `Student: ${sub.studentName} (${sub.className})`,
    `Subject: ${sub.subject}`,
    `Unit: ${sub.unit}`,
    `Topic: ${sub.topic}`,
    `Assignment: ${sub.assignmentTitle}`,
    `Submitted: ${sub.submittedAt}`,
    `Status: ${sub.status.toUpperCase()}`,
    "------------------------------------------------------------------",
    "Student Submitted Work:",
    ...wrapLines(sub.workNote, 74),
    ...(sub.facultyRemark ? ["", `Faculty Remark: ${sub.facultyRemark}`] : []),
  ];

  return buildTextPdfBytes(lines);
}

export function createDocumentPdfUrl(
  lines: string[],
  existingUrl?: string,
): {
  url: string;
  isRevocable: boolean;
} {
  if (existingUrl) {
    return { url: existingUrl, isRevocable: false };
  }
  const pdfBytes = buildTextPdfBytes(lines);
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
  return {
    url: URL.createObjectURL(blob),
    isRevocable: true,
  };
}

export function createSubmissionPreviewUrl(sub: AssignmentSubmission): {
  url: string;
  isRevocable: boolean;
  isImage: boolean;
} {
  const isImage =
    Boolean(sub.attachmentType?.startsWith("image/")) ||
    /\.(png|jpe?g|webp|gif)$/i.test(sub.attachmentName);

  if (sub.attachmentUrl) {
    return { url: sub.attachmentUrl, isRevocable: false, isImage };
  }

  const pdfBytes = buildSubmissionPdfBytes(sub);
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
  return {
    url: URL.createObjectURL(blob),
    isRevocable: true,
    isImage: false,
  };
}

function formatRs(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-IN")}`;
}

export function buildSalarySlipPdfBytes(slip: SalaryRecord): Uint8Array {
  const lines = [
    "MERLINFLOW SCHOOL ERP - OFFICIAL MONTHLY SALARY SLIP",
    "==================================================================",
    `Salary Month: ${slip.monthLabel}   |   Academic Year: ${slip.academicYear}`,
    `Paid On: ${slip.paidOn}              |   Status: ${slip.status}`,
    "------------------------------------------------------------------",
    `Faculty Name : ${slip.facultyName}`,
    `Employee ID  : ${slip.empId}`,
    `Designation  : ${slip.designation}`,
    `Department   : ${slip.department}`,
    "------------------------------------------------------------------",
    "EARNINGS",
    `  Basic Salary                   : ${formatRs(slip.basicSalary)}`,
    `  Allowances & Additional Pay    : ${formatRs(slip.allowances)}`,
    ...wrapLines(`    (${slip.allowanceBreakdown})`, 72),
    `  GROSS SALARY                   : ${formatRs(slip.grossSalary)}`,
    "------------------------------------------------------------------",
    "DEDUCTIONS",
    `  Provident Fund (PF)            : ${formatRs(slip.pfDeduction)}`,
    `  Leave-Related Deductions       : ${formatRs(slip.leaveDeduction)}`,
    `  Other Deductions / Extra Cuts  : ${formatRs(slip.otherDeductions)}`,
    ...(slip.deductionNotes ? wrapLines(`    (${slip.deductionNotes})`, 72) : []),
    `  TOTAL DEDUCTIONS               : ${formatRs(slip.totalDeductions)}`,
    "==================================================================",
    `FINAL NET SALARY PAYABLE         : ${formatRs(slip.netSalary)}`,
    "==================================================================",
    "This is a computer-generated salary slip.",
  ];

  return buildTextPdfBytes(lines);
}

export function createSalarySlipPdfUrl(slip: SalaryRecord): {
  url: string;
  isRevocable: boolean;
} {
  const pdfBytes = buildSalarySlipPdfBytes(slip);
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
  return {
    url: URL.createObjectURL(blob),
    isRevocable: true,
  };
}
