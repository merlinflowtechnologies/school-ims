import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { FacultyMarksEntryView } from "@/components/FacultyMarksEntryView";
import { INITIAL_STUDENTS } from "@/lib/erp-seed";
import { DEMO_SEED_STATE, ErpProvider } from "@/lib/erp-store";
import { buildMarksTemplateBytes, parseMarksExcelBuffer } from "@/lib/marks-excel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

describe("Marks Entry & Excel auto-fill", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("parses Excel files by Admission No, Roll No, or Name and respects class filter", () => {
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.json_to_sheet([
      {
        "Admission No": "A1024",
        "Student Name": "Aditya Rao",
        Class: "Class X - A",
        "FA 2": 24,
        "Max Marks": 25,
      },
      {
        "Roll No": 2,
        "Student Name": "Bhavana K",
        Class: "Class X - A",
        "FA 2": 22,
        "Max Marks": 25,
      },
      { "Student Name": "Charan S", Class: "Class X - A", "FA 2": 19, "Max Marks": 25 },
      {
        "Admission No": "A1025",
        "Student Name": "Ananya Rao",
        Class: "Class VI - B",
        "FA 2": 25,
        "Max Marks": 25,
      },
    ]);
    XLSX.utils.book_append_sheet(wb, sheet, "Marks");
    const buffer = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

    const parsed = parseMarksExcelBuffer(buffer, {
      students: INITIAL_STUDENTS,
      selectedClass: "Class X - A",
      subject: "Mathematics",
      fa: "FA 2",
      defaultMaxMarks: 100,
    });

    expect(parsed.matchedCount).toBe(3);
    expect(parsed.skippedOtherClass).toBe(1);
    expect(parsed.detectedMaxMarks).toBe(25);
    expect(parsed.matchedMarks["stu-1"]).toBe("24");
    expect(parsed.matchedMarks["stu-3"]).toBe("22");
    expect(parsed.matchedMarks["stu-4"]).toBe("19");
    expect(parsed.matchedMarks["stu-2"]).toBeUndefined();
  });

  it("exports an Excel template that round-trips cleanly back into parseMarksExcelBuffer", () => {
    const bytes = buildMarksTemplateBytes({
      students: INITIAL_STUDENTS,
      className: "Class X - A",
      subject: "Science",
      term: "Term II",
      fa: "FA 3",
      maxMarks: 50,
      currentDraft: { "stu-1": "47", "stu-5": "44" },
    });

    const parsed = parseMarksExcelBuffer(toArrayBuffer(bytes), {
      students: INITIAL_STUDENTS,
      selectedClass: "Class X - A",
      subject: "Science",
      fa: "FA 3",
      defaultMaxMarks: 50,
    });

    expect(parsed.matchedCount).toBe(2);
    expect(parsed.matchedMarks["stu-1"]).toBe("47");
    expect(parsed.matchedMarks["stu-5"]).toBe("44");
  });

  it("renders Class, Subject, 2 Terms, 4 FAs, and auto-fills student inputs upon Excel upload", async () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyMarksEntryView />
        </ErpProvider>,
      );
    });

    // Verify 2 Terms and 4 FAs exist
    const buttons = Array.from(container.querySelectorAll("button"));
    expect(buttons.some((b) => b.textContent?.trim() === "Term I")).toBe(true);
    expect(buttons.some((b) => b.textContent?.trim() === "Term II")).toBe(true);
    expect(buttons.some((b) => b.textContent?.trim() === "FA 1")).toBe(true);
    expect(buttons.some((b) => b.textContent?.trim() === "FA 2")).toBe(true);
    expect(buttons.some((b) => b.textContent?.trim() === "FA 3")).toBe(true);
    expect(buttons.some((b) => b.textContent?.trim() === "FA 4")).toBe(true);

    // Switch to Term II -> FA 4 -> Science
    const subjectSelect = container.querySelector("#marks-subject") as HTMLSelectElement;
    act(() => {
      subjectSelect.value = "Science";
      subjectSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    act(() => {
      buttons.find((b) => b.textContent?.trim() === "Term II")?.click();
    });
    act(() => {
      buttons.find((b) => b.textContent?.trim() === "FA 4")?.click();
    });

    // Upload an Excel workbook with marks for Class X - A
    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.json_to_sheet([
      { "Roll No": 1, "Student Name": "Aditya Rao", Marks: 23, "Max Marks": 25 },
      { "Roll No": 2, "Student Name": "Bhavana K", Marks: 21, "Max Marks": 25 },
      { "Roll No": 3, "Student Name": "Charan S", Marks: 18, "Max Marks": 25 },
      { "Roll No": 4, "Student Name": "Deepika P", Marks: 24, "Max Marks": 25 },
    ]);
    XLSX.utils.book_append_sheet(wb, sheet, "Term II FA 4");
    const buffer = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

    const fileInput = container.querySelector("#marks-excel-input") as HTMLInputElement;
    const file = new File([buffer], "class_x_science_fa4.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    Object.defineProperty(file, "arrayBuffer", { value: async () => buffer });
    Object.defineProperty(fileInput, "files", { configurable: true, value: [file] });

    await act(async () => {
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const adityaInput = container.querySelector(
      'input[aria-label="Marks for Aditya Rao"]',
    ) as HTMLInputElement;
    const deepikaInput = container.querySelector(
      'input[aria-label="Marks for Deepika P"]',
    ) as HTMLInputElement;

    expect(adityaInput.value).toBe("23");
    expect(deepikaInput.value).toBe("24");
    expect(container.textContent).toContain("Auto-filled 4/4 students");

    // Save all marks and verify persistence
    act(() => {
      Array.from(container.querySelectorAll("button"))
        .find((b) => b.textContent?.includes("Save All Marks"))
        ?.click();
    });

    const savedState = JSON.parse(window.localStorage.getItem("merlinflow_erp_fresh_v1") ?? "{}");
    const savedFa4 = (savedState.faMarks as Array<{ id: string; marks: number }>).find(
      (m) => m.id === "stu-1__Science__Term II__FA 4",
    );
    expect(savedFa4?.marks).toBe(23);
  });
});
