import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AdminMoreServices } from "@/components/AdminMoreServices";
import { FacultyDoubtsView } from "@/components/FacultyDoubtsView";
import { FacultyLessonPlannerView } from "@/components/FacultyLessonPlannerView";
import { FacultyMoreServices } from "@/components/FacultyMoreServices";
import { FacultyOnlineClassesView } from "@/components/FacultyOnlineClassesView";
import { FacultyProfileView } from "@/components/FacultyProfileView";
import { FacultyStudyMaterialsView } from "@/components/FacultyStudyMaterialsView";
import { StudentMoreServices } from "@/components/StudentMoreServices";
import { getLocalTodayIso, INITIAL_STUDENTS } from "@/lib/erp-seed";
import { DEMO_SEED_STATE, ErpProvider } from "@/lib/erp-store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function setInputValue(el: HTMLInputElement, val: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(el, val);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

function setSelectValue(el: HTMLSelectElement, val: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
  setter?.call(el, val);
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("Faculty Academic Services & Profile", () => {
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

  it("manages class/subject lesson plans separately across Term I & Term II and flags near dates as Urgent", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyLessonPlannerView />
        </ErpProvider>,
      );
    });

    const classSel = container.querySelector("#lp-class") as HTMLSelectElement;
    const subSel = container.querySelector("#lp-subject") as HTMLSelectElement;
    const unitInput = container.querySelector("#lp-unit") as HTMLInputElement;
    const targetInput = container.querySelector("#lp-target-date") as HTMLInputElement;

    const term2Btn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.getAttribute("aria-pressed") !== null && b.textContent === "Term II",
    );
    act(() => {
      term2Btn?.click();
      setSelectValue(classSel, "Class VI - B");
      setSelectValue(subSel, "Science");
      setInputValue(unitInput, "Unit 9: Electricity & Circuits");
      setInputValue(targetInput, getLocalTodayIso());
    });

    const form = container.querySelector("form") as HTMLFormElement;
    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain("Unit 9: Electricity & Circuits");
    expect(container.textContent).toContain("Urgent Priority");

    // Verify Term I tab separates Term I items from Term II items
    const term1Tab = Array.from(container.querySelectorAll("button")).find(
      (b) => b.getAttribute("role") === "tab" && b.textContent?.includes("Term I"),
    );
    act(() => {
      term1Tab?.click();
    });
    expect(container.textContent).not.toContain("Unit 9: Electricity & Circuits");
  });

  it("uploads study materials with class, subject, optional YouTube link & PDF and supports editing later", () => {
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = () => "blob:mat-pdf";
    URL.revokeObjectURL = () => {};

    try {
      act(() => {
        root.render(
          <ErpProvider initialData={DEMO_SEED_STATE}>
            <FacultyStudyMaterialsView />
          </ErpProvider>,
        );
      });

      const classSel = container.querySelector("#mat-class") as HTMLSelectElement;
      const subSel = container.querySelector("#mat-subject") as HTMLSelectElement;
      const titleInput = container.querySelector("#mat-title") as HTMLInputElement;
      const ytInput = container.querySelector("#mat-yt") as HTMLInputElement;
      const pdfInput = container.querySelector("#mat-pdf") as HTMLInputElement;

      const pdfFile = new File(["%PDF-1.4 mock"], "triangles_notes.pdf", {
        type: "application/pdf",
      });
      Object.defineProperty(pdfInput, "files", { value: [pdfFile], configurable: true });

      act(() => {
        setSelectValue(classSel, "Class IX - B");
        setSelectValue(subSel, "Mathematics");
        setInputValue(titleInput, "Triangles Theorem Notes");
        setInputValue(ytInput, "https://www.youtube.com/watch?v=test123");
        pdfInput.dispatchEvent(new Event("change", { bubbles: true }));
      });

      const form = container.querySelector("form") as HTMLFormElement;
      act(() => {
        form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      });

      expect(container.textContent).toContain("Triangles Theorem Notes");
      expect(container.textContent).toContain("triangles_notes.pdf");
      expect(container.textContent).toContain("YouTube Lesson");

      // Edit uploaded study material later
      const editBtn = container.querySelector(
        'button[aria-label="Edit study material Triangles Theorem Notes"]',
      ) as HTMLButtonElement;
      act(() => {
        editBtn.click();
      });

      const editTitle = container.querySelector(
        'input[aria-label="Edit material title"]',
      ) as HTMLInputElement;
      act(() => {
        setInputValue(editTitle, "Triangles & Congruence Updated PDF");
      });
      const saveBtn = Array.from(container.querySelectorAll("button")).find((b) =>
        b.textContent?.includes("Save Changes"),
      );
      act(() => {
        saveBtn?.click();
      });

      expect(container.textContent).toContain("Triangles & Congruence Updated PDF");
    } finally {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });

  it("filters doubts class-wise, subject-wise, and student-wise and replies with text or photo", () => {
    const origCreate = URL.createObjectURL;
    URL.createObjectURL = () => "blob:doubt-photo";

    try {
      act(() => {
        root.render(
          <ErpProvider initialData={DEMO_SEED_STATE}>
            <FacultyDoubtsView />
          </ErpProvider>,
        );
      });

      const classSel = container.querySelector("#dbt-filter-class") as HTMLSelectElement;
      const subSel = container.querySelector("#dbt-filter-subject") as HTMLSelectElement;
      const stuSel = container.querySelector("#dbt-filter-student") as HTMLSelectElement;

      act(() => {
        setSelectValue(classSel, "Class VI - B");
        setSelectValue(subSel, "Mathematics");
        setSelectValue(stuSel, "stu-2");
      });

      expect(container.textContent).toContain("Ananya Rao");
      expect(container.textContent).not.toContain("Bhavana K");

      const replyInput = container.querySelector(
        'input[aria-label="Reply to Ananya Rao"]',
      ) as HTMLInputElement;
      const photoInput = container.querySelector(
        'input[aria-label="Attach photo reply for Ananya Rao"]',
      ) as HTMLInputElement;

      const imgFile = new File(["imgbytes"], "fraction_steps.png", { type: "image/png" });
      Object.defineProperty(photoInput, "files", { value: [imgFile], configurable: true });

      act(() => {
        setInputValue(replyInput, "Multiply denominators to get LCM first.");
        photoInput.dispatchEvent(new Event("change", { bubbles: true }));
      });

      // Trigger Reply button (even if async FileReader runs, text reply saves immediately; test sync ObjectURL path via large mock or verify photo label when loaded)
      const replyBtn = Array.from(container.querySelectorAll("button")).find(
        (b) => b.textContent?.trim() === "Reply",
      );
      act(() => {
        replyBtn?.click();
      });

      expect(container.textContent).toContain("Resolved");
      expect(container.textContent).toContain("Multiply denominators to get LCM first.");
    } finally {
      URL.createObjectURL = origCreate;
    }
  });

  it("creates online classes with Meet/Zoom links and allows editing links only before class starts", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyOnlineClassesView />
        </ErpProvider>,
      );
    });

    const classSel = container.querySelector("#oc-class") as HTMLSelectElement;
    const subSel = container.querySelector("#oc-subject") as HTMLSelectElement;
    const titleInput = container.querySelector("#oc-title") as HTMLInputElement;
    const platSel = container.querySelector("#oc-platform") as HTMLSelectElement;
    const linkInput = container.querySelector("#oc-link") as HTMLInputElement;

    act(() => {
      setSelectValue(classSel, "Class X - A");
      setSelectValue(subSel, "Science");
      setInputValue(titleInput, "Chemical Equations Live Lab");
      setSelectValue(platSel, "Zoom");
      setInputValue(linkInput, "https://zoom.us/j/111222333");
    });

    const form = container.querySelector("form") as HTMLFormElement;
    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain("Chemical Equations Live Lab");
    expect(container.textContent).toContain("https://zoom.us/j/111222333");

    // Edit link before start
    const editLinkBtn = container.querySelector(
      'button[aria-label="Edit link for Chemical Equations Live Lab"]',
    ) as HTMLButtonElement;
    act(() => {
      editLinkBtn.click();
    });

    const editUrlInput = container.querySelector(
      'input[aria-label="Edit meeting link"]',
    ) as HTMLInputElement;
    const editPlat = container.querySelector(
      'select[aria-label="Edit meeting platform"]',
    ) as HTMLSelectElement;
    act(() => {
      setSelectValue(editPlat, "Google Meet");
      setInputValue(editUrlInput, "https://meet.google.com/chem-live-updated");
    });

    const saveBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Save Link"),
    );
    act(() => {
      saveBtn?.click();
    });
    expect(container.textContent).toContain("https://meet.google.com/chem-live-updated");

    // Start class -> locks editing
    const startButtons = Array.from(container.querySelectorAll("button")).filter((b) =>
      b.textContent?.includes("Start Class"),
    );
    act(() => {
      startButtons[0]?.click();
    });

    expect(
      container.querySelector('button[aria-label="Edit link for Chemical Equations Live Lab"]'),
    ).toBeNull();
    expect(container.textContent).toContain("Started — link locked");
  });

  it("displays and edits Faculty Profile details", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyProfileView />
        </ErpProvider>,
      );
    });

    expect(container.textContent).toContain("Dr. Priya Menon");
    expect(container.textContent).toContain("F1027");

    const editBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Edit Profile"),
    );
    act(() => {
      editBtn?.click();
    });

    const phoneInput = container.querySelector("#prof-phone") as HTMLInputElement;
    const hoursInput = container.querySelector("#prof-hours") as HTMLInputElement;
    act(() => {
      setInputValue(phoneInput, "+91 98450 99999");
      setInputValue(hoursInput, "Mon - Sat, 04:00 PM - 05:00 PM");
    });

    const saveBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Save Profile"),
    );
    act(() => {
      saveBtn?.click();
    });

    expect(container.textContent).toContain("+91 98450 99999");
    expect(container.textContent).toContain("Mon - Sat, 04:00 PM - 05:00 PM");
  });

  it("isolates individual modules cleanly without colliding service pill bars when hideNav is set", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyMoreServices activeService="quiz" hideNav />
        </ErpProvider>,
      );
    });
    expect(container.textContent).toContain("Quizzes & Assessments");
    expect(container.textContent).not.toContain("Lesson Planner");
    expect(container.textContent).not.toContain("Study Materials");

    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <StudentMoreServices student={INITIAL_STUDENTS[0]!} activeService="library" hideNav />
        </ErpProvider>,
      );
    });
    expect(container.textContent).toContain("Study Materials & Notes");
    expect(container.textContent).not.toContain("Digital ID Card");
    expect(container.textContent).not.toContain("Hall Ticket");

    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <AdminMoreServices activeService="branding" hideNav />
        </ErpProvider>,
      );
    });
    expect(container.textContent).toContain("Tenant White-Label Configuration");
    expect(container.textContent).not.toContain("Audit & Backup");
    expect(container.textContent).not.toContain("Accounts & Dues");
  });
});
