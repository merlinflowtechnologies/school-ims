import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FacultyAnalyticsView } from "@/components/FacultyAnalyticsView";
import { FacultyQuizView } from "@/components/FacultyQuizView";
import { StudentMoreServices } from "@/components/StudentMoreServices";
import { INITIAL_STUDENTS } from "@/lib/erp-seed";
import { DEMO_SEED_STATE, ErpProvider, useErp } from "@/lib/erp-store";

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

function AdminRoleToggleHarness({ children }: { children: React.ReactNode }) {
  const { updateStaffRoleAccess } = useErp();
  return (
    <div>
      <button
        type="button"
        data-testid="make-subject-only"
        onClick={() =>
          updateStaffRoleAccess("stf-1", {
            isClassTeacher: false,
            teachingSubjects: ["Mathematics"],
          })
        }
      >
        Make Subject Only
      </button>
      <button
        type="button"
        data-testid="make-class-teacher-vi"
        onClick={() =>
          updateStaffRoleAccess("stf-1", {
            isClassTeacher: true,
            classTeacherOf: "Class VI - B",
            teachingSubjects: ["Mathematics", "Science"],
          })
        }
      >
        Make Class VI-B CT
      </button>
      {children}
    </div>
  );
}

describe("Admin-Scoped FacultyQuizView & FacultyAnalyticsView", () => {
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

  it("houses Quiz Analytics inside Quiz Creator and enforces Admin Class-Teacher vs Subject-Only scope", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <AdminRoleToggleHarness>
            <FacultyQuizView />
          </AdminRoleToggleHarness>
        </ErpProvider>,
      );
    });

    // Quiz Analytics is now inside Quiz Creator
    expect(container.textContent).toContain("Quiz Analytics Dashboard");
    expect(container.textContent).toContain("Class-Wise Quiz Avg");
    expect(container.textContent).toContain("Subject-Wise Quiz Avg");
    expect(container.textContent).toContain("Class Teacher of Class X - A");

    // In Create Quiz: Class X - A (Class Teacher) allows all subjects; Class VI - B only allows Mathematics
    const createTab = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Create Quiz"),
    );
    act(() => {
      createTab?.click();
    });

    const classSel = container.querySelector("#quiz-class") as HTMLSelectElement;
    const subSel = container.querySelector("#quiz-subject") as HTMLSelectElement;
    const classXSubjects = Array.from(subSel.options).map((o) => o.value);
    expect(classXSubjects).toContain("Science");
    expect(classXSubjects).toContain("English");

    act(() => {
      setSelectValue(classSel, "Class VI - B");
    });
    const classViSubjects = Array.from(subSel.options).map((o) => o.value);
    expect(classViSubjects).toEqual(["Mathematics"]);

    // Switch back to Class X - A, pick Science, create 2-MCQ quiz
    act(() => {
      setSelectValue(classSel, "Class X - A");
    });
    act(() => {
      setSelectValue(subSel, "Science");
      setInputValue(container.querySelector("#quiz-unit") as HTMLInputElement, "Unit 3: Reactions");
      setInputValue(container.querySelector("#quiz-topic") as HTMLInputElement, "Oxidation");
      setInputValue(container.querySelector("#quiz-title") as HTMLInputElement, "Oxidation Check");
    });

    const addQBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Add Question"),
    );
    act(() => {
      addQBtn?.click();
    });

    act(() => {
      setInputValue(
        container.querySelector('input[aria-label="Question 1 text"]') as HTMLInputElement,
        "Oxidation involves gain of:",
      );
      setInputValue(
        container.querySelector('input[aria-label="Question 1 Option A"]') as HTMLInputElement,
        "Oxygen",
      );
      setInputValue(
        container.querySelector('input[aria-label="Question 1 Option B"]') as HTMLInputElement,
        "Hydrogen",
      );
      setInputValue(
        container.querySelector('input[aria-label="Question 1 Option C"]') as HTMLInputElement,
        "Neutrons",
      );
      setInputValue(
        container.querySelector('input[aria-label="Question 1 Option D"]') as HTMLInputElement,
        "Helium",
      );

      setInputValue(
        container.querySelector('input[aria-label="Question 2 text"]') as HTMLInputElement,
        "Rusting of iron requires moisture and:",
      );
      setInputValue(
        container.querySelector('input[aria-label="Question 2 Option A"]') as HTMLInputElement,
        "Nitrogen",
      );
      setInputValue(
        container.querySelector('input[aria-label="Question 2 Option B"]') as HTMLInputElement,
        "Oxygen",
      );
      setInputValue(
        container.querySelector('input[aria-label="Question 2 Option C"]') as HTMLInputElement,
        "Argon",
      );
      setInputValue(
        container.querySelector('input[aria-label="Question 2 Option D"]') as HTMLInputElement,
        "Neon",
      );
      (
        container.querySelector(
          'button[aria-label="Question 2 correct option B"]',
        ) as HTMLButtonElement
      ).click();
    });

    const form = container.querySelector("form") as HTMLFormElement;
    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain("Oxidation Check");
    expect(container.textContent).toContain("Not Completed (4)");

    // Flip Admin setting to Subject-Only Teacher -> Science disappears from Create & History scope!
    const subjectOnlyBtn = container.querySelector(
      'button[data-testid="make-subject-only"]',
    ) as HTMLButtonElement;
    act(() => {
      subjectOnlyBtn.click();
    });

    expect(container.textContent).toContain("Quiz Access: Subject Faculty Only");
    act(() => {
      createTab?.click();
    });
    const restrictedSubs = Array.from(
      (container.querySelector("#quiz-subject") as HTMLSelectElement).options,
    ).map((o) => o.value);
    expect(restrictedSubs).toEqual(["Mathematics"]);
  });

  it("renders Term I & II and 4 FAs in Class Insights and auto-updates visibility from Admin Class Teacher policy", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <AdminRoleToggleHarness>
            <FacultyAnalyticsView />
          </AdminRoleToggleHarness>
        </ErpProvider>,
      );
    });

    // Class Insights focuses on Term I / II and 4 FAs (not Quiz Analytics)
    expect(container.textContent).toContain("Term I Avg");
    expect(container.textContent).toContain("Term II Avg");
    expect(container.textContent).toContain("FA 1");
    expect(container.textContent).toContain("FA 2");
    expect(container.textContent).toContain("FA 3");
    expect(container.textContent).toContain("FA 4");
    expect(container.textContent).not.toContain("Quiz Analytics Dashboard");

    // When Class Teacher of Class X - A -> selecting Class X - A shows all subjects
    const classSel = container.querySelector("#ana-class") as HTMLSelectElement;
    const subSel = container.querySelector("#ana-subject") as HTMLSelectElement;
    act(() => {
      setSelectValue(classSel, "Class X - A");
    });
    const fullSubs = Array.from(subSel.options).map((o) => o.value);
    expect(fullSubs).toContain("Science");
    expect(fullSubs).toContain("English");

    // Selecting Class IX - B (not Class Teacher) -> shows ONLY Mathematics
    act(() => {
      setSelectValue(classSel, "Class IX - B");
    });
    const otherClassSubs = Array.from(subSel.options).map((o) => o.value);
    expect(otherClassSubs).toEqual(["ALL", "Mathematics"]);

    // Filter to Term II and FA 3 cleanly
    const term2Btn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Term II",
    );
    const fa3Btn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "FA 3",
    );
    act(() => {
      term2Btn?.click();
      fa3Btn?.click();
    });
    expect(container.textContent).toContain("FA 3 Avg");

    // Admin removes Class Teacher role -> Class X - A immediately restricts to teaching subject(s) only
    act(() => {
      setSelectValue(classSel, "Class X - A");
      (
        container.querySelector('button[data-testid="make-subject-only"]') as HTMLButtonElement
      ).click();
    });
    expect(container.textContent).toContain("Subject Faculty Access Only (Decided by Admin)");
    const restrictedAnaSubs = Array.from(
      (container.querySelector("#ana-subject") as HTMLSelectElement).options,
    ).map((o) => o.value);
    expect(restrictedAnaSubs).toEqual(["ALL", "Mathematics"]);
  });

  it("records a Student Portal quiz attempt cleanly into shared completion tracking", () => {
    const charan = INITIAL_STUDENTS.find((s) => s.id === "stu-4")!;
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <StudentMoreServices student={charan} activeService="quiz" hideNav />
        </ErpProvider>,
      );
    });

    expect(container.textContent).toContain("Practice Quizzes (Class X - A)");
    const submitBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Submit Practice Quiz"),
    );
    act(() => {
      submitBtn?.click();
    });

    expect(container.textContent).toContain("Completed:");
  });
});
