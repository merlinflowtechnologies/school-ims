import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FacultyMessagesView } from "@/components/FacultyMessagesView";
import { TimetableView } from "@/components/TimetableView";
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

describe("TimetableView (Date-Wise & Weekly)", () => {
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

  it("switches between Date-Wise daily timetable (including Sunday holiday) and Weekly timetable", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <TimetableView />
        </ErpProvider>,
      );
    });

    const dateInput = container.querySelector("#timetable-date") as HTMLInputElement;
    expect(dateInput).not.toBeNull();

    // Pick Monday 2026-12-07
    act(() => {
      setInputValue(dateInput, "2026-12-07");
    });
    expect(container.textContent).toContain("07 Dec 2026 (Monday)");

    // Filter to Class X - A on Monday
    const classSelect = container.querySelector("#timetable-class-filter") as HTMLSelectElement;
    act(() => {
      setSelectValue(classSelect, "Class X - A");
    });
    expect(container.textContent).toContain("Class X - A");

    // Pick Sunday 2026-12-06 -> Holiday notice
    act(() => {
      setInputValue(dateInput, "2026-12-06");
    });
    expect(container.textContent).toContain("Sunday — Weekly Holiday");

    // Switch to Weekly tab
    const weeklyBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.getAttribute("role") === "tab" && b.textContent?.includes("Weekly"),
    );
    act(() => {
      weeklyBtn?.click();
    });
    expect(container.textContent).toContain("Monday");
    expect(container.textContent).toContain("Saturday");

    // Click Tue pill to isolate Tuesday
    const tueBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Tue",
    );
    act(() => {
      tueBtn?.click();
    });
    expect(container.textContent).toContain("Tuesday");
    expect(container.textContent).not.toContain("Monday");
  });

  it("locks class filter when fixedClass is provided for Student Portal", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <TimetableView fixedClass="Class VI - B" />
        </ErpProvider>,
      );
    });

    expect(container.querySelector("#timetable-class-filter")).toBeNull();
    expect(container.textContent).toContain("Timetable — Class VI - B");
  });
});

describe("FacultyMessagesView (Class & Student select, Edit & Delete sent messages)", () => {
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

  it("selects Class and Student, sends a message, and edits or deletes it", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyMessagesView />
        </ErpProvider>,
      );
    });

    const classSelect = container.querySelector("#chat-class-select") as HTMLSelectElement;
    const studentSelect = container.querySelector("#chat-student-select") as HTMLSelectElement;

    // Switching class to Class VI - B filters students to Ananya Rao
    act(() => {
      setSelectValue(classSelect, "Class VI - B");
    });
    const viOptions = Array.from(studentSelect.options).map((o) => o.textContent);
    expect(viOptions).toEqual(["Ananya Rao"]);

    // Switch to Class X - A and select Bhavana K (stu-3) to start/send message
    act(() => {
      setSelectValue(classSelect, "Class X - A");
    });
    act(() => {
      setSelectValue(studentSelect, "stu-3");
    });
    expect(container.textContent).toContain("Bhavana K");

    const msgInput = container.querySelector(
      'input[aria-label="Message to parent"]',
    ) as HTMLInputElement;
    act(() => {
      setInputValue(msgInput, "Bring geometry kit tomorrow");
    });
    const form = msgInput.closest("form") as HTMLFormElement;
    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain("Bring geometry kit tomorrow");

    // Edit the sent message
    const editBtn = container.querySelector(
      'button[aria-label="Edit message Bring geometry kit tomorrow"]',
    ) as HTMLButtonElement;
    expect(editBtn).not.toBeNull();
    act(() => {
      editBtn.click();
    });

    const editInput = container.querySelector(
      'input[aria-label="Edit message text"]',
    ) as HTMLInputElement;
    act(() => {
      setInputValue(editInput, "Bring geometry kit and ruler tomorrow");
    });
    const saveBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Save",
    );
    act(() => {
      saveBtn?.click();
    });
    expect(container.textContent).toContain("Bring geometry kit and ruler tomorrow");
    expect(container.textContent).toContain("(edited)");

    // Delete the edited message
    const deleteBtn = container.querySelector(
      'button[aria-label="Delete message Bring geometry kit and ruler tomorrow"]',
    ) as HTMLButtonElement;
    expect(deleteBtn).not.toBeNull();
    act(() => {
      deleteBtn.click();
    });
    expect(container.textContent).not.toContain("Bring geometry kit and ruler tomorrow");
  });
});
