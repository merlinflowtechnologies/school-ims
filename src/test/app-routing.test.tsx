import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockNavigate } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
}));

vi.mock("@tanstack/react-router", async () => {
  const actual = await vi.importActual<typeof import("@tanstack/react-router")>(
    "@tanstack/react-router",
  );
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

import { FacultyLeaveView } from "@/components/FacultyLeaveView";
import { StudentMoreServices } from "@/components/StudentMoreServices";
import { DEFAULT_STATE, ErpProvider, useErp } from "@/lib/erp-store";
import { extractSharedSnapshot, resolveConcurrentSnapshotMerge } from "@/lib/live-sync";
import {
  ENABLED_PORTAL_ROLES,
  getPortalRouteForRole,
  isPortalRoleEnabled,
  normalizeActivePortalRole,
} from "@/lib/portal-routing";
import { routeTree } from "@/routeTree.gen";
import { Route as AdminRoute } from "@/routes/admin";
import { Route as FacultyRoute } from "@/routes/faculty";
import { Route as IndexRoute } from "@/routes/index";
import { Route as StudentRoute } from "@/routes/student";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const LoginPage = (IndexRoute.options as { component: ComponentType }).component;
const AdminPortalGuard = (AdminRoute.options as { component: ComponentType }).component;
const StudentPortal = (StudentRoute.options as { component: ComponentType }).component;
const FacultyPortal = (FacultyRoute.options as { component: ComponentType }).component;

function setInputValue(el: HTMLInputElement | HTMLTextAreaElement, val: string) {
  const proto =
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter?.call(el, val);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

describe("App routing & fresh Student-Teacher workflow", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    mockNavigate.mockReset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  it("matches /, /student, and /faculty in routeTree without falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    for (const path of ["/", "/student", "/faculty"]) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    }
  });

  it("starts completely clean with zero mock students, teachers, leaves, notices, or marks", () => {
    expect(DEFAULT_STATE.students).toEqual([]);
    expect(DEFAULT_STATE.staff).toEqual([]);
    expect(DEFAULT_STATE.leaves).toEqual([]);
    expect(DEFAULT_STATE.notices).toEqual([]);
    expect(DEFAULT_STATE.attendance).toEqual([]);
    expect(DEFAULT_STATE.results).toEqual([]);
    expect(DEFAULT_STATE.homework).toEqual([]);
    expect(DEFAULT_STATE.assignments).toEqual([]);
    expect(DEFAULT_STATE.notifications).toEqual([]);
  });

  it("restricts active portal routing helpers strictly to Student and Teacher (Faculty)", () => {
    expect(ENABLED_PORTAL_ROLES).toEqual(["student", "faculty"]);
    expect(isPortalRoleEnabled("student")).toBe(true);
    expect(isPortalRoleEnabled("faculty")).toBe(true);
    expect(isPortalRoleEnabled("admin")).toBe(false);
    expect(normalizeActivePortalRole("admin")).toBe("student");
    expect(getPortalRouteForRole("student")).toBe("/student");
    expect(getPortalRouteForRole("faculty")).toBe("/faculty");
    expect(getPortalRouteForRole("admin")).toBe("/student");
  });

  it("lets users create fresh Student & Teacher profiles on Login and routes to /student and /faculty", () => {
    vi.useFakeTimers();

    act(() => {
      root.render(
        <ErpProvider>
          <LoginPage />
        </ErpProvider>,
      );
    });

    act(() => {
      vi.advanceTimersByTime(2300);
    });

    expect(container.textContent).toContain("Student");
    expect(container.textContent).toContain("Teacher");
    expect(container.textContent).not.toContain("School Admin");
    expect(container.textContent).toContain("Create Fresh Student Profile");

    // 1. Create fresh Student profile & sign in -> /student
    const studentNameInput = container.querySelector("#new-student-name") as HTMLInputElement;
    act(() => {
      setInputValue(studentNameInput, "Rahul Kumar");
    });
    const studentSubmit = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Create Student & Sign In"),
    ) as HTMLButtonElement;
    act(() => {
      studentSubmit.click();
    });
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/student" });

    // 2. Switch portal card to Teacher, create fresh Teacher profile & sign in -> /faculty
    mockNavigate.mockReset();
    const teacherBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Teacher",
    ) as HTMLButtonElement;
    act(() => {
      teacherBtn.click();
    });
    expect(container.textContent).toContain("Create Fresh Teacher Profile");

    const teacherNameInput = container.querySelector("#new-teacher-name") as HTMLInputElement;
    act(() => {
      setInputValue(teacherNameInput, "Priya Sharma");
    });
    const teacherSubmit = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Create Teacher & Sign In"),
    ) as HTMLButtonElement;
    act(() => {
      teacherSubmit.click();
    });
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/faculty" });
  });

  it("routes live Leave Request from fresh Student to fresh Teacher for Approval", () => {
    function FreshWorkflowHarness() {
      const {
        students,
        leaves,
        notifications,
        session,
        createStudentProfile,
        createTeacherProfile,
        loginWithProfile,
      } = useErp();

      const setupProfiles = () => {
        const stu = createStudentProfile({ name: "Rahul Kumar", className: "Class X - A", rollNo: 1 });
        createTeacherProfile({
          name: "Priya Sharma",
          teachingSubjects: ["Mathematics"],
          isClassTeacher: true,
          classTeacherOf: "Class X - A",
        });
        loginWithProfile({ schoolCode: "MERLIN01", role: "student", profileId: stu.id });
      };

      const switchToTeacher = () => {
        loginWithProfile({ schoolCode: "MERLIN01", role: "faculty", profileId: "T101" });
      };

      return (
        <div>
          <button type="button" data-testid="setup-fresh" onClick={setupProfiles}>
            Setup
          </button>
          <button type="button" data-testid="route-teacher" onClick={switchToTeacher}>
            To Teacher
          </button>
          <div data-testid="summary">
            {session?.role}|{leaves[0]?.status ?? "none"}|{notifications.length}
          </div>
          {students[0] && (
            <div data-testid="student-view">
              <StudentMoreServices student={students[0]} activeService="leave" hideNav />
            </div>
          )}
          <div data-testid="teacher-view">
            <FacultyLeaveView />
          </div>
        </div>
      );
    }

    act(() => {
      root.render(
        <ErpProvider>
          <FreshWorkflowHarness />
        </ErpProvider>,
      );
    });

    act(() => {
      (container.querySelector('[data-testid="setup-fresh"]') as HTMLButtonElement).click();
    });

    const studentBox = container.querySelector('[data-testid="student-view"]') as HTMLElement;
    const reasonInput = studentBox.querySelector(
      'input[aria-label="Reason for leave"]',
    ) as HTMLInputElement;
    act(() => {
      setInputValue(reasonInput, "High fever and doctor rest advised");
    });
    const submitLeaveBtn = Array.from(studentBox.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Submit Leave Request"),
    ) as HTMLButtonElement;
    act(() => {
      submitLeaveBtn.click();
    });

    expect(studentBox.textContent).toContain("Pending");
    expect(studentBox.textContent).toContain("Priya Sharma (Class Teacher)");

    // Switch session to fresh Teacher profile & approve the student's leave
    act(() => {
      (container.querySelector('[data-testid="route-teacher"]') as HTMLButtonElement).click();
    });

    const teacherBox = container.querySelector('[data-testid="teacher-view"]') as HTMLElement;
    const approvalsTab = Array.from(teacherBox.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Student Leave Approvals"),
    ) as HTMLButtonElement;
    act(() => {
      approvalsTab.click();
    });

    expect(teacherBox.textContent).toContain("Rahul Kumar");
    expect(teacherBox.textContent).toContain("High fever and doctor rest advised");

    const remarkInput = teacherBox.querySelector(
      'input[aria-label="Class Teacher remark for Rahul Kumar"]',
    ) as HTMLInputElement;
    act(() => {
      setInputValue(remarkInput, "Get well soon");
    });
    const approveBtn = Array.from(teacherBox.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Approve",
    ) as HTMLButtonElement;
    act(() => {
      approveBtn.click();
    });

    expect(studentBox.textContent).toContain("Approved");
    expect(studentBox.textContent).toContain("Get well soon");
    expect(container.querySelector('[data-testid="summary"]')?.textContent).toContain(
      "faculty|Approved|1",
    );
  });

  it("guards /admin and redirects mismatched roles only between /student and /faculty", () => {
    window.localStorage.setItem(
      "merlinflow_erp_fresh_v1",
      JSON.stringify({
        staff: [
          {
            id: "stf-1",
            empId: "T101",
            name: "Priya Sharma",
            subject: "Mathematics",
            category: "Teaching",
            phone: "",
            email: "priya@merlinflow.edu.in",
            status: "Present",
            isClassTeacher: true,
            classTeacherOf: "Class X - A",
            teachingSubjects: ["Mathematics"],
          },
        ],
        session: {
          schoolCode: "MERLIN01",
          role: "faculty",
          userId: "T101",
          userName: "Priya Sharma",
          activeChildId: "",
        },
      }),
    );

    act(() => {
      root.render(
        <ErpProvider>
          <AdminPortalGuard />
        </ErpProvider>,
      );
    });

    expect(container.textContent).toBe("");
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/faculty", replace: true });

    mockNavigate.mockReset();

    act(() => {
      root.render(
        <ErpProvider>
          <StudentPortal />
        </ErpProvider>,
      );
    });
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/", replace: true });

    mockNavigate.mockReset();

    act(() => {
      root.render(
        <ErpProvider>
          <FacultyPortal />
        </ErpProvider>,
      );
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("extracts shared sync fields without leaking device sessions and unions concurrent profile writes", () => {
    const snap = extractSharedSnapshot({
      ...DEFAULT_STATE,
      session: {
        schoolCode: "MERLIN01",
        role: "faculty",
        userId: "T101",
        userName: "Priya Sharma",
        activeChildId: "",
      },
      students: [{ id: "stu-1", name: "Rahul Kumar" }],
    });
    expect("session" in snap).toBe(false);
    expect("facultyProfile" in snap).toBe(false);
    expect(snap.students).toEqual([{ id: "stu-1", name: "Rahul Kumar" }]);

    // Laptop B wrote Student while Laptop A still had baseVersion 0 and created Teacher concurrently
    const merged = resolveConcurrentSnapshotMerge(
      { students: [{ id: "stu-1", name: "Rahul Kumar" }], staff: [], leaves: [] },
      { students: [], staff: [{ id: "stf-1", name: "Priya Sharma" }], leaves: [] },
      0,
      1,
    );
    expect(merged.students).toHaveLength(1);
    expect(merged.staff).toHaveLength(1);

    // Sequential approval (baseVersion === serverVersion) preserves authoritative update
    const approved = resolveConcurrentSnapshotMerge(
      { leaves: [{ id: "lv-1", status: "Pending" }] },
      { leaves: [{ id: "lv-1", status: "Approved" }] },
      1,
      1,
    );
    expect(approved.leaves).toEqual([{ id: "lv-1", status: "Approved" }]);
  });
});
