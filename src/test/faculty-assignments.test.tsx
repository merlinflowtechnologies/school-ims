import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FacultyAssignmentsView } from "@/components/FacultyAssignmentsView";
import { DEMO_SEED_STATE, ErpProvider } from "@/lib/erp-store";
import { buildSubmissionPdfBytes } from "@/lib/pdf-preview";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("FacultyAssignmentsView", () => {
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

  it("shows student uploads across different classes and approves or rejects submissions", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyAssignmentsView />
        </ErpProvider>,
      );
    });

    const findButton = (text: string) =>
      Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(text));

    // Initially shows submissions across Class X - A, Class VI - B, and Class IX - B
    expect(container.textContent).toContain("Aditya Rao");
    expect(container.textContent).toContain("Ananya Rao");
    expect(container.textContent).toContain("Eshwar G");

    // Filter to Class VI - B
    act(() => {
      findButton("Class VI - B")?.click();
    });
    expect(container.textContent).toContain("Ananya Rao");
    expect(container.textContent).not.toContain("Aditya Rao");

    // Approve Ananya Rao's upload with remark
    const remarkInput = container.querySelector(
      'input[aria-label="Review remark for Ananya Rao"]',
    ) as HTMLInputElement;
    const setInput = (el: HTMLInputElement, val: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(el, val);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    };

    act(() => {
      setInput(remarkInput, "Clear fraction steps!");
    });
    act(() => {
      findButton("Approve")?.click();
    });

    expect(container.textContent).toContain("approved");
    expect(container.textContent).toContain("Clear fraction steps!");

    // Filter to Class IX - B and reject Eshwar G's work
    act(() => {
      findButton("Class IX - B")?.click();
    });
    expect(container.textContent).toContain("Eshwar G");
    const eshwarRemark = container.querySelector(
      'input[aria-label="Review remark for Eshwar G"]',
    ) as HTMLInputElement;
    act(() => {
      setInput(eshwarRemark, "Please attach theorem 2 diagram");
    });
    act(() => {
      findButton("Reject")?.click();
    });

    expect(container.textContent).toContain("rejected");
    expect(container.textContent).toContain("Please attach theorem 2 diagram");
  });

  it("creates class-wise and subject-wise assignments with manual unit and topic", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyAssignmentsView />
        </ErpProvider>,
      );
    });

    const findButton = (text: string) =>
      Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(text));

    act(() => {
      findButton("+ Assign Work")?.click();
    });

    const classSelect = container.querySelector("#assign-class") as HTMLSelectElement;
    const subjectSelect = container.querySelector("#assign-subject") as HTMLSelectElement;
    const unitInput = container.querySelector("#assign-unit") as HTMLInputElement;
    const topicInput = container.querySelector("#assign-topic") as HTMLInputElement;
    const titleInput = container.querySelector("#assign-title") as HTMLInputElement;

    const setInput = (el: HTMLInputElement, val: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(el, val);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    };

    act(() => {
      classSelect.value = "Class VI - B";
      classSelect.dispatchEvent(new Event("change", { bubbles: true }));
      subjectSelect.value = "Science";
      subjectSelect.dispatchEvent(new Event("change", { bubbles: true }));
      setInput(unitInput, "Unit 2: Light & Shadows");
      setInput(topicInput, "Pinhole Camera");
      setInput(titleInput, "Build a Pinhole Camera Model");
    });

    const form = container.querySelector("form") as HTMLFormElement;
    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain("Build a Pinhole Camera Model");
    expect(container.textContent).toContain("Unit 2: Light & Shadows • Pinhole Camera");
  });

  it("filters uploads date-wise and opens/closes PDF preview dialog", () => {
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = () => "blob:mock-preview-pdf";
    URL.revokeObjectURL = () => {};

    try {
      const samplePdf = buildSubmissionPdfBytes({
        id: "sub-test",
        assignmentId: "hw-1",
        assignmentTitle: "Quadratic Practice",
        studentId: "stu-1",
        studentName: "Aditya Rao",
        className: "Class X - A",
        subject: "Mathematics",
        unit: "Unit 4",
        topic: "Quadratic Equations",
        submittedDate: "2026-12-03",
        submittedAt: "03 Dec 2026, 04:15 PM",
        workNote: "Solved exercises 1 to 10.",
        attachmentName: "aditya_hw.pdf",
        status: "pending",
      });
      const pdfHeader = new TextDecoder().decode(samplePdf.slice(0, 8));
      expect(pdfHeader).toBe("%PDF-1.4");

      act(() => {
        root.render(
          <ErpProvider initialData={DEMO_SEED_STATE}>
            <FacultyAssignmentsView />
          </ErpProvider>,
        );
      });

      const setInput = (el: HTMLInputElement, val: string) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
        setter?.call(el, val);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      };

      // Filter to a date with no submissions -> empty message
      const dateInput = container.querySelector("#assign-filter-date") as HTMLInputElement;
      expect(dateInput).not.toBeNull();
      act(() => {
        setInput(dateInput, "2099-01-01");
      });
      expect(container.textContent).toContain(
        "No student assignment uploads match the selected date and class.",
      );

      // Click All Dates to restore all submissions
      const allDatesBtn = Array.from(container.querySelectorAll("button")).find((b) =>
        b.textContent?.includes("All Dates"),
      );
      act(() => {
        allDatesBtn?.click();
      });
      expect(container.textContent).toContain("Aditya Rao");

      // Open View PDF dialog
      const viewPdfBtn = Array.from(container.querySelectorAll("button")).find((b) =>
        b.textContent?.includes("View PDF"),
      );
      expect(viewPdfBtn).not.toBeUndefined();
      act(() => {
        viewPdfBtn?.click();
      });

      const dialog = container.querySelector('div[role="dialog"]');
      expect(dialog).not.toBeNull();
      expect(dialog?.querySelector("iframe")?.getAttribute("src")).toBe("blob:mock-preview-pdf");

      // Close PDF preview dialog
      const closeBtn = container.querySelector(
        'button[aria-label="Close PDF preview"]',
      ) as HTMLButtonElement;
      act(() => {
        closeBtn.click();
      });
      expect(container.querySelector('div[role="dialog"]')).toBeNull();
    } finally {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });
});
