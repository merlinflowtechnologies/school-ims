import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FacultyAttendanceView } from "@/components/FacultyAttendanceView";
import { getLocalTodayIso, resolveTermFromDate } from "@/lib/erp-seed";
import { DEMO_SEED_STATE, ErpProvider, useErp } from "@/lib/erp-store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function AdminApproverHarness() {
  const { attendanceEditRequests, resolveAttendanceEditRequest } = useErp();
  if (attendanceEditRequests.length === 0) return null;
  return (
    <div data-testid="admin-requests">
      {attendanceEditRequests.map((req) => (
        <div key={req.id}>
          <span>{req.className}</span>
          {req.status === "pending" && (
            <button
              type="button"
              data-testid="approve-req"
              onClick={() => resolveAttendanceEditRequest(req.id, "approved")}
            >
              Approve {req.className}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function shiftDaysIso(todayIso: string, deltaDays: number): string {
  const [y, m, d] = todayIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return dt.toISOString().slice(0, 10);
}

describe("FacultyAttendanceView", () => {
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

  it("automatically settles Term I and Term II from dates behind the scenes", () => {
    expect(resolveTermFromDate("2026-04-01")).toBe("Term I");
    expect(resolveTermFromDate("2026-07-15")).toBe("Term I");
    expect(resolveTermFromDate("2026-09-30")).toBe("Term I");
    expect(resolveTermFromDate("2026-10-01")).toBe("Term II");
    expect(resolveTermFromDate("2026-12-02")).toBe("Term II");
    expect(resolveTermFromDate("2027-02-14")).toBe("Term II");
  });

  it("uses Select Date for previous history, enforces 3-day window, and supports bulk edit + bulk Admin requests", () => {
    const todayIso = getLocalTodayIso();
    const yesterdayIso = shiftDaysIso(todayIso, -1);
    const futureIso = shiftDaysIso(todayIso, 2);
    const fiveDaysAgoIso = shiftDaysIso(todayIso, -5);
    const sixDaysAgoIso = shiftDaysIso(todayIso, -6);

    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyAttendanceView />
          <AdminApproverHarness />
        </ErpProvider>,
      );
    });

    const findButton = (text: string) =>
      Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes(text));

    // No Previous Dates card, no Term filter tabs, no per-student Request Edit buttons, no Admin request UI shown initially
    expect(container.textContent).not.toContain("Previous Dates");
    expect(container.textContent).not.toContain("All Terms");
    expect(findButton("Request Edit")).toBeUndefined();
    expect(container.querySelector("#edit-req-reason")).toBeNull();
    expect(container.querySelector('[data-testid="admin-requests"]')).toBeNull();

    // Future dates are blocked via max attribute and change handler
    const dateInput = container.querySelector("#att-date") as HTMLInputElement;
    expect(dateInput.max).toBe(todayIso);

    const setInputValue = (el: HTMLInputElement, val: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(el, val);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    };

    act(() => {
      setInputValue(dateInput, futureIso);
    });
    expect(dateInput.value).toBe(todayIso);

    // Older than 3 days before today is viewable via Select Date (not editable)
    act(() => {
      setInputValue(dateInput, fiveDaysAgoIso);
    });
    expect(container.textContent).toContain("View Only (editable up to 3 days before)");
    expect(findButton("Upload AM Attendance")).toBeUndefined();
    expect(findButton("Edit Attendance")).toBeUndefined();

    // Un-uploaded date older than 3 days cannot be uploaded
    act(() => {
      setInputValue(dateInput, sixDaysAgoIso);
    });
    expect(container.textContent).toContain("past 3-day window");
    expect(findButton("Upload AM Attendance")).toBeUndefined();

    // Yesterday (1 day ago, within 3-day window) can be uploaded and bulk-edited up to 3 times
    act(() => {
      setInputValue(dateInput, yesterdayIso);
    });
    act(() => {
      findButton("Upload AM Attendance")?.click();
    });
    expect(container.textContent).toContain("Monthly Edits: 0/3");

    for (let i = 1; i <= 3; i++) {
      act(() => {
        findButton("Edit Attendance")?.click();
      });
      // Bulk edit supports Mark All Present and changing any students together before Reupload
      expect(findButton("Mark All Present")).toBeDefined();
      act(() => {
        findButton("Reupload AM Attendance")?.click();
      });
      expect(container.textContent).toContain(`Monthly Edits: ${i}/3`);
    }

    // Request form still does NOT appear until faculty clicks Request Admin Edit Access
    expect(container.querySelector("#edit-req-reason")).toBeNull();
    expect(container.querySelector('[data-testid="admin-requests"]')).toBeNull();

    act(() => {
      findButton("Request Admin Edit Access")?.click();
    });

    const reasonInput = container.querySelector("#edit-req-reason") as HTMLInputElement;
    expect(reasonInput).not.toBeNull();

    act(() => {
      setInputValue(reasonInput, "Assembly schedule delayed morning roll call");
    });

    act(() => {
      findButton("Send Request to Admin")?.click();
    });

    // Now bulk request appears in Admin
    const adminRequests = container.querySelector('[data-testid="admin-requests"]');
    expect(adminRequests).not.toBeNull();
    expect(adminRequests?.textContent).toContain("Class X - A");

    const approveBtn = container.querySelector('[data-testid="approve-req"]') as HTMLButtonElement;
    act(() => {
      approveBtn.click();
    });

    expect(container.textContent).toContain("Edit Attendance (Admin Approved)");

    act(() => {
      findButton("Edit Attendance (Admin Approved)")?.click();
    });
    expect(findButton("Mark All Present")).toBeDefined();
    act(() => {
      findButton("Reupload AM Attendance")?.click();
    });

    expect(container.textContent).toContain("Edited 4×");
  });
});
