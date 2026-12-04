import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FacultyBehaviorView } from "@/components/FacultyBehaviorView";
import { DEMO_SEED_STATE, ErpProvider } from "@/lib/erp-store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function setInputValue(el: HTMLInputElement | HTMLTextAreaElement, val: string) {
  const proto =
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter?.call(el, val);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

function setSelectValue(el: HTMLSelectElement, val: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
  setter?.call(el, val);
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("FacultyBehaviorView", () => {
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

  it("logs class-wise and student-wise records with manual performance category, rating, and observation, and edits records later", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyBehaviorView />
        </ErpProvider>,
      );
    });

    const classSelect = container.querySelector("#beh-class") as HTMLSelectElement;
    const studentSelect = container.querySelector("#beh-stu") as HTMLSelectElement;

    // Switching log class to Class VI - B filters student dropdown to Ananya Rao
    act(() => {
      setSelectValue(classSelect, "Class VI - B");
    });
    const classViStudents = Array.from(studentSelect.options).map((o) => o.textContent);
    expect(classViStudents).toEqual(["Ananya Rao"]);

    // Switch back to Class X - A and pick Charan S (stu-4)
    act(() => {
      setSelectValue(classSelect, "Class X - A");
    });
    act(() => {
      setSelectValue(studentSelect, "stu-4");
    });

    // Enter custom performance category, select rating 4/5, and enter manual observation
    const catInput = container.querySelector("#beh-category") as HTMLInputElement;
    const descInput = container.querySelector("#beh-desc") as HTMLTextAreaElement;
    const rate4Btn = container.querySelector(
      'button[aria-label="Rate 4 out of 5"]',
    ) as HTMLButtonElement;

    act(() => {
      setInputValue(catInput, "Problem Solving");
      rate4Btn.click();
      setInputValue(descInput, "Solved board exercises confidently during Maths period.");
    });

    const form = container.querySelector("form") as HTMLFormElement;
    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain("Problem Solving");
    expect(container.textContent).toContain("4/5");
    expect(container.textContent).toContain(
      "Solved board exercises confidently during Maths period.",
    );

    // Filter records Class-Wise (Class VI - B) and verify only Ananya Rao appears
    const filterClass = container.querySelector("#beh-filter-class") as HTMLSelectElement;
    const filterStudent = container.querySelector("#beh-filter-student") as HTMLSelectElement;
    act(() => {
      setSelectValue(filterClass, "Class VI - B");
    });
    expect(container.textContent).toContain("Ananya Rao");
    expect(container.textContent).not.toContain("Solved board exercises confidently");

    // Reset filter to Class X - A and filter specifically to Charan S
    act(() => {
      setSelectValue(filterClass, "Class X - A");
    });
    act(() => {
      setSelectValue(filterStudent, "stu-4");
    });
    expect(container.textContent).toContain("Charan S");
    expect(container.textContent).not.toContain("Ananya Rao");

    // Edit Charan S's latest record later based on improved student behavior
    const editButtons = container.querySelectorAll(
      'button[aria-label="Edit behavior record for Charan S"]',
    );
    expect(editButtons.length).toBeGreaterThan(0);
    act(() => {
      (editButtons[0] as HTMLButtonElement).click();
    });

    const editCat = container.querySelector(
      'input[aria-label="Edit performance category"]',
    ) as HTMLInputElement;
    const editObs = container.querySelector(
      'textarea[aria-label="Edit observation"]',
    ) as HTMLTextAreaElement;
    const editRate5 = container.querySelector(
      'button[aria-label="Edit rating 5 out of 5"]',
    ) as HTMLButtonElement;

    act(() => {
      setInputValue(editCat, "Peer Mentoring");
      editRate5.click();
      setInputValue(editObs, "Assisted classmates with quadratic derivations cleanly.");
    });

    const saveBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Save Changes"),
    );
    act(() => {
      saveBtn?.click();
    });

    expect(container.textContent).toContain("Peer Mentoring");
    expect(container.textContent).toContain("5/5");
    expect(container.textContent).toContain(
      "Assisted classmates with quadratic derivations cleanly.",
    );
    expect(container.textContent).toContain("Updated");
  });
});
