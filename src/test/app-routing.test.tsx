import { act, StrictMode, useState, type ComponentType } from "react";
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

import fs from "node:fs";
import { EventEmitter } from "node:events";
import type { IncomingMessage, ServerResponse } from "node:http";
import os from "node:os";
import path from "node:path";
import { createErpSyncMiddleware } from "../../vite-erp-sync-plugin";
import { FacultyLeaveView } from "@/components/FacultyLeaveView";
import { StudentAssignmentsView } from "@/components/StudentAssignmentsView";
import { StudentFeedbackView } from "@/components/StudentFeedbackView";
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

    for (const path of ["/", "/student", "/faculty", "/admin"]) {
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

  it("enforces active portal routing helpers across Student, Teacher (Faculty), and Admin", () => {
    expect(ENABLED_PORTAL_ROLES).toEqual(["student", "faculty", "admin"]);
    expect(isPortalRoleEnabled("student")).toBe(true);
    expect(isPortalRoleEnabled("faculty")).toBe(true);
    expect(isPortalRoleEnabled("admin")).toBe(true);
    expect(normalizeActivePortalRole("admin")).toBe("admin");
    expect(getPortalRouteForRole("student")).toBe("/student");
    expect(getPortalRouteForRole("faculty")).toBe("/faculty");
    expect(getPortalRouteForRole("admin")).toBe("/admin");
  });

  it("removes self profile creation from Login and enforces Admin-only Student/Faculty creation", () => {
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
    expect(container.textContent).toContain("Admin");
    expect(container.textContent).not.toContain("New Profile");
    expect(container.textContent).not.toContain("Create Fresh Student Profile");
    expect(container.textContent).toContain("only School Admin can add or create Student accounts");
    expect(container.querySelector("#new-student-name")).toBeNull();

    // Attempting Student login before Admin adds profiles fails with strict policy message
    const signInBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Sign In"),
    ) as HTMLButtonElement;
    act(() => {
      signInBtn.click();
    });
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Strict policy: ask School Admin");

    // Switching to Admin signs into /admin cleanly
    const adminBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Admin",
    ) as HTMLButtonElement;
    act(() => {
      adminBtn.click();
    });
    act(() => {
      signInBtn.click();
    });
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/admin" });
  });

  it("blocks Student/Teacher/unauthenticated profile creation and permits Admin portal provisioning", () => {
    function PolicyGuardHarness() {
      const [policyErr, setPolicyErr] = useState("");
      const {
        students,
        staff,
        login,
        loginWithProfile,
        logout,
        createStudentProfile,
        createTeacherProfile,
      } = useErp();

      return (
        <div>
          <span data-testid="counts">
            {students.length}|{staff.length}
          </span>
          <span data-testid="policy-err">{policyErr}</span>
          <button
            type="button"
            data-testid="unauth-stu"
            onClick={() => {
              try {
                createStudentProfile({ name: "Unauthorized", className: "Class X - A" });
              } catch (err) {
                setPolicyErr(err instanceof Error ? err.message : String(err));
              }
            }}
          >
            Unauth Stu
          </button>
          <button
            type="button"
            data-testid="admin-provision"
            onClick={() => {
              setPolicyErr("");
              login("MERLIN01", "admin");
              const stu = createStudentProfile({ name: "Rahul Kumar", className: "Class X - A", rollNo: 1 });
              createTeacherProfile({
                name: "Priya Sharma",
                teachingSubjects: ["Mathematics"],
                isClassTeacher: true,
                classTeacherOf: "Class X - A",
              });
              loginWithProfile({ schoolCode: "MERLIN01", role: "student", profileId: stu.id });
            }}
          >
            Provision
          </button>
          <button
            type="button"
            data-testid="student-create-fac"
            onClick={() => {
              try {
                createTeacherProfile({
                  name: "Bad Teacher",
                  teachingSubjects: ["Mathematics"],
                  isClassTeacher: false,
                });
              } catch (err) {
                setPolicyErr(err instanceof Error ? err.message : String(err));
              }
            }}
          >
            Stu Fac
          </button>
          <button type="button" data-testid="do-logout" onClick={logout}>
            Logout
          </button>
        </div>
      );
    }

    act(() => {
      root.render(
        <ErpProvider>
          <PolicyGuardHarness />
        </ErpProvider>,
      );
    });

    act(() => {
      (container.querySelector('[data-testid="unauth-stu"]') as HTMLButtonElement).click();
    });
    expect(container.querySelector('[data-testid="policy-err"]')?.textContent).toContain(
      "Strict policy: only School Admin",
    );
    expect(container.querySelector('[data-testid="counts"]')?.textContent).toBe("0|0");

    act(() => {
      (container.querySelector('[data-testid="admin-provision"]') as HTMLButtonElement).click();
    });
    expect(container.querySelector('[data-testid="counts"]')?.textContent).toBe("1|1");

    // Logged in as Student -> creating Faculty throws strict policy error
    act(() => {
      (container.querySelector('[data-testid="student-create-fac"]') as HTMLButtonElement).click();
    });
    expect(container.querySelector('[data-testid="policy-err"]')?.textContent).toContain(
      "Strict policy: only School Admin",
    );
    expect(container.querySelector('[data-testid="counts"]')?.textContent).toBe("1|1");

    // AdminPortal UI creates Student & Faculty directly when signed in as Admin
    window.localStorage.clear();
    const adminInitial = {
      ...DEFAULT_STATE,
      session: {
        schoolCode: "MERLIN01",
        role: "admin" as const,
        userId: "ADM-1",
        userName: "School Admin",
        activeChildId: "",
      },
    };
    act(() => {
      root.render(
        <ErpProvider key="admin-guard" initialData={adminInitial}>
          <AdminPortalGuard />
        </ErpProvider>,
      );
    });

    const facTab = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Faculty & HR"),
    ) as HTMLButtonElement;
    act(() => {
      facTab.click();
    });
    const facInput = container.querySelector(
      'input[aria-label="New faculty full name"]',
    ) as HTMLInputElement;
    act(() => {
      setInputValue(facInput, "Aravind Rao");
    });
    const addFacBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Add Faculty"),
    ) as HTMLButtonElement;
    act(() => {
      addFacBtn.click();
    });
    expect(container.textContent).toContain("Aravind Rao");

    const stuTab = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Students"),
    ) as HTMLButtonElement;
    act(() => {
      stuTab.click();
    });
    const stuInput = container.querySelector(
      'input[aria-label="New student full name"]',
    ) as HTMLInputElement;
    act(() => {
      setInputValue(stuInput, "Sneha Nair");
    });
    const addStuBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Add Student"),
    ) as HTMLButtonElement;
    act(() => {
      addStuBtn.click();
    });
    expect(container.textContent).toContain("Sneha Nair");
  });

  it("routes live Leave Request from Admin-created Student to Admin-created Teacher for Approval", () => {
    function FreshWorkflowHarness() {
      const {
        students,
        leaves,
        notifications,
        session,
        login,
        createStudentProfile,
        createTeacherProfile,
        loginWithProfile,
      } = useErp();

      const setupProfiles = () => {
        login("MERLIN01", "admin");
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

    // Laptop B wrote Student while Laptop A still had base = null and created Teacher concurrently
    const merged = resolveConcurrentSnapshotMerge(
      null,
      { students: [], staff: [{ id: "stf-1", name: "Priya Sharma" }], leaves: [] },
      { students: [{ id: "stu-1", name: "Rahul Kumar" }], staff: [], leaves: [] },
    );
    expect(merged.students).toHaveLength(1);
    expect(merged.staff).toHaveLength(1);

    // Sequential approval against matching base preserves authoritative update
    const approved = resolveConcurrentSnapshotMerge(
      { leaves: [{ id: "lv-1", status: "Pending" }] },
      { leaves: [{ id: "lv-1", status: "Approved" }] },
      { leaves: [{ id: "lv-1", status: "Pending" }] },
    );
    expect(approved.leaves).toEqual([{ id: "lv-1", status: "Approved" }]);

    // Concurrent 2-way messaging + attendance + attendanceBatches merge cleanly across devices
    const multiMerged = resolveConcurrentSnapshotMerge(
      {
        attendance: [{ id: "att-1-2026-12-04", studentId: "stu-1", date: "2026-12-04", am: "present", pm: "present" }],
        attendanceBatches: [{ key: "Class X - A__2026-12-04__AM", className: "Class X - A", date: "2026-12-04", session: "AM", term: "Term II", uploadedAt: "10:00", editCount: 0 }],
        messages: [{ id: "msg-stu-1", studentId: "stu-1", parentName: "Parent", studentName: "Rahul Kumar", className: "Class X - A", lastMessage: "Hi", time: "Now", unread: 0, messages: [{ id: "c1", sender: "faculty", text: "Hi", time: "10:00" }] }],
      },
      {
        attendance: [
          { id: "att-1-2026-12-04", studentId: "stu-1", date: "2026-12-04", am: "present", pm: "present" },
          { id: "att-2-2026-12-04", studentId: "stu-2", date: "2026-12-04", am: "absent", pm: "present" },
        ],
        attendanceBatches: [{ key: "Class X - A__2026-12-04__AM", className: "Class X - A", date: "2026-12-04", session: "AM", term: "Term II", uploadedAt: "10:00", editCount: 0 }],
        messages: [{ id: "msg-stu-1", studentId: "stu-1", parentName: "Parent", studentName: "Rahul Kumar", className: "Class X - A", lastMessage: "Note", time: "Now", unread: 0, messages: [{ id: "c1", sender: "faculty", text: "Hi", time: "10:00" }, { id: "c2", sender: "faculty", text: "Please bring lab book", time: "10:02" }] }],
      },
      {
        attendance: [{ id: "att-1-2026-12-04", studentId: "stu-1", date: "2026-12-04", am: "present", pm: "present" }],
        attendanceBatches: [
          { key: "Class X - A__2026-12-04__AM", className: "Class X - A", date: "2026-12-04", session: "AM", term: "Term II", uploadedAt: "10:00", editCount: 0 },
          { key: "Class X - A__2026-12-04__PM", className: "Class X - A", date: "2026-12-04", session: "PM", term: "Term II", uploadedAt: "14:00", editCount: 0 },
        ],
        messages: [{ id: "msg-stu-1", studentId: "stu-1", parentName: "Parent", studentName: "Rahul Kumar", className: "Class X - A", lastMessage: "Okay ma'am", time: "Now", unread: 1, messages: [{ id: "c1", sender: "faculty", text: "Hi", time: "10:00" }, { id: "c3", sender: "parent", text: "Sure, will send tomorrow", time: "10:03" }] }],
      },
    );
    expect(multiMerged.attendance).toHaveLength(2);
    expect(multiMerged.attendanceBatches).toHaveLength(2);
    const mergedThread = (multiMerged.messages as { messages: { id: string }[] }[])[0]!;
    expect(mergedThread.messages.map((m) => m.id)).toEqual(["c1", "c2", "c3"]);
  });

  it("syncs assignments, reviews, notices, marks, behavior remarks, and 2-way messages end-to-end", () => {
    function CrossPortalHarness() {
      const {
        students,
        homework,
        assignments,
        assignmentSubmissions,
        notifications,
        login,
        createStudentProfile,
        createTeacherProfile,
        loginWithProfile,
        addHomework,
        reviewAssignmentSubmission,
        saveFaMarksBatch,
        addBehavior,
        sendStudentParentMessage,
        addNotice,
      } = useErp();

      return (
        <div>
          <button
            type="button"
            data-testid="init-flow"
            onClick={() => {
              login("MERLIN01", "admin");
              const stu = createStudentProfile({ name: "Rithish", className: "Class X - A", rollNo: 7 });
              createTeacherProfile({
                name: "Priya",
                teachingSubjects: ["Mathematics"],
                isClassTeacher: true,
                classTeacherOf: "Class X - A",
              });
              loginWithProfile({ schoolCode: "MERLIN01", role: "faculty", profileId: "T101" });
              addHomework({
                className: "Class X - A",
                subject: "Mathematics",
                unit: "Unit 5",
                topic: "Quadratics",
                title: "Quadratics Sheet",
                description: "Solve Q1-Q5",
                dueDate: "06 Dec 2026",
                assignedBy: "Priya",
              });
              saveFaMarksBatch({
                className: "Class X - A",
                subject: "Mathematics",
                term: "Term II",
                fa: "FA 3",
                maxMarks: 25,
                scores: { [stu.id]: 23 },
              });
              addBehavior({
                studentId: stu.id,
                studentName: stu.name,
                className: stu.className,
                type: "Positive",
                performanceCategory: "Classwork",
                rating: 5,
                description: "Excellent board presentation",
                loggedBy: "Priya",
              });
              sendStudentParentMessage(stu.id, "Please revise Quadratics for tomorrow.");
              addNotice({
                title: "PTM Schedule",
                body: "Parents meet on Saturday 10 AM.",
                audience: "All",
                category: "Event",
              });
              loginWithProfile({ schoolCode: "MERLIN01", role: "student", profileId: stu.id });
            }}
          >
            Init
          </button>
          <button
            type="button"
            data-testid="approve-sub"
            onClick={() => {
              const subId = assignmentSubmissions[0]?.id;
              if (subId) reviewAssignmentSubmission(subId, "approved", "Neat steps");
            }}
          >
            Approve Sub
          </button>
          <div data-testid="cross-summary">
            {homework[0]?.reviewStatus ?? "none"}|{assignments[0]?.status ?? "none"}|
            {notifications.length}
          </div>
          {students[0] && (
            <>
              <div data-testid="stu-assignments">
                <StudentAssignmentsView student={students[0]} />
              </div>
              <div data-testid="stu-feedback">
                <StudentFeedbackView student={students[0]} />
              </div>
            </>
          )}
        </div>
      );
    }

    act(() => {
      root.render(
        <ErpProvider>
          <CrossPortalHarness />
        </ErpProvider>,
      );
    });

    act(() => {
      (container.querySelector('[data-testid="init-flow"]') as HTMLButtonElement).click();
    });

    const asgBox = container.querySelector('[data-testid="stu-assignments"]') as HTMLElement;
    expect(asgBox.textContent).toContain("Quadratics Sheet");

    // Student submits assignment -> populates assignmentSubmissions & sets homework in_review
    const submitBtn = Array.from(asgBox.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Upload & Submit Assignment"),
    ) as HTMLButtonElement;
    act(() => {
      submitBtn.click();
    });
    const noteBox = asgBox.querySelector('input[placeholder*="Completed"]') as HTMLInputElement;
    act(() => {
      setInputValue(noteBox, "Completed all 5 problems");
    });
    const formSubmit = asgBox.querySelector('form button[type="submit"]') as HTMLButtonElement;
    act(() => {
      formSubmit.click();
    });

    expect(container.querySelector('[data-testid="cross-summary"]')?.textContent).toContain(
      "in_review|Submitted",
    );

    // Teacher approves submission -> marks both homework & assignment Graded/Done
    act(() => {
      (container.querySelector('[data-testid="approve-sub"]') as HTMLButtonElement).click();
    });
    expect(container.querySelector('[data-testid="cross-summary"]')?.textContent).toContain(
      "done|Graded",
    );

    // Student reads Teacher Messages & Behavior Remarks and sends 2-way reply
    const fbBox = container.querySelector('[data-testid="stu-feedback"]') as HTMLElement;
    const msgTab = Array.from(fbBox.querySelectorAll('[role="tab"]')).find((b) =>
      b.textContent?.includes("Messages"),
    ) as HTMLButtonElement;
    act(() => {
      msgTab.click();
    });
    expect(fbBox.textContent).toContain("Please revise Quadratics for tomorrow.");

    const msgInput = fbBox.querySelector(
      'input[aria-label="Message your teacher"]',
    ) as HTMLInputElement;
    act(() => {
      setInputValue(msgInput, "Sure ma'am, revising tonight!");
    });
    const sendBtn = Array.from(fbBox.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Send"),
    ) as HTMLButtonElement;
    act(() => {
      sendBtn.click();
    });
    expect(fbBox.textContent).toContain("Sure ma'am, revising tonight!");

    const remarksTab = Array.from(fbBox.querySelectorAll('[role="tab"]')).find((b) =>
      b.textContent?.includes("Remarks"),
    ) as HTMLButtonElement;
    act(() => {
      remarksTab.click();
    });
    expect(fbBox.textContent).toContain("Excellent board presentation");
  });

  it("shares state across server instances via disk cache and broadcasts SSE updates", async () => {
    const tmpFile = path.join(os.tmpdir(), `erp-sync-test-${Date.now()}.json`);
    const callMiddleware = async (
      handler: ReturnType<typeof createErpSyncMiddleware>,
      method: string,
      url: string,
      body?: unknown,
    ) => {
      const req = new EventEmitter() as IncomingMessage;
      req.method = method;
      req.url = url;
      let statusCode = 200;
      let payload = "";
      const headers: Record<string, string> = {};
      const res = {
        setHeader(k: string, v: string) {
          headers[k] = v;
        },
        get statusCode() {
          return statusCode;
        },
        set statusCode(v: number) {
          statusCode = v;
        },
        end(chunk?: string) {
          if (chunk) payload += chunk;
        },
        write(chunk: string) {
          payload += chunk;
          return true;
        },
      } as unknown as ServerResponse;

      const promise = handler(req, res);
      if (body !== undefined) {
        req.emit("data", Buffer.from(JSON.stringify(body)));
      }
      req.emit("end");
      await promise;
      return { statusCode, headers, json: payload ? JSON.parse(payload) : null };
    };

    try {
      const serverPort8080 = createErpSyncMiddleware(tmpFile);
      const serverPort8081 = createErpSyncMiddleware(tmpFile);

      // Simulate DELETE reset on port 8080 (bumps resetEpoch > 0)
      const resetRes = await callMiddleware(serverPort8080, "DELETE", "/");
      expect(resetRes.json.resetEpoch).toBeGreaterThan(0);

      // Fresh client on port 8081 posting Teacher with resetEpoch=0 must still merge, not be stale-rejected
      const postTeacher = await callMiddleware(serverPort8081, "POST", "/", {
        baseVersion: 0,
        resetEpoch: 0,
        data: { staff: [{ id: "stf-1", name: "Priya" }], students: [], leaves: [] },
      });
      expect(postTeacher.json.staleReset).toBeUndefined();
      expect(postTeacher.json.data.staff).toHaveLength(1);

      // Friend on port 8080 posting Student + Leave must preserve Priya from disk & return both!
      const postStudentLeave = await callMiddleware(serverPort8080, "POST", "/", {
        baseVersion: 0,
        resetEpoch: resetRes.json.resetEpoch,
        data: {
          staff: [],
          students: [{ id: "stu-1", name: "Rithish" }],
          leaves: [{ id: "lv-1", applicant: "Rithish", status: "Pending" }],
        },
      });
      expect(postStudentLeave.json.data.staff).toHaveLength(1);
      expect(postStudentLeave.json.data.students).toHaveLength(1);
      expect(postStudentLeave.json.data.leaves).toHaveLength(1);

      // Port 8081 GET automatically picks up disk updates written by port 8080
      const read8081 = await callMiddleware(serverPort8081, "GET", "/");
      expect(read8081.json.data.leaves).toHaveLength(1);
      expect(read8081.json.data.staff).toHaveLength(1);

      // Identical payload with reordered keys must NOT bump version (prevents ping-pong loops)
      const beforeVer = read8081.json.version as number;
      const noopRes = await callMiddleware(serverPort8080, "POST", "/", {
        baseVersion: beforeVer,
        resetEpoch: resetRes.json.resetEpoch,
        data: {
          leaves: [{ status: "Pending", applicant: "Rithish", id: "lv-1" }],
          students: [{ name: "Rithish", id: "stu-1" }],
          staff: [{ name: "Priya", id: "stf-1" }],
        },
      });
      expect(noopRes.json.version).toBe(beforeVer);
    } finally {
      try {
        fs.unlinkSync(tmpFile);
      } catch {
        // ignore cleanup error
      }
    }
  });

  it("retains Lesson Planner entries across StrictMode renders and SSE updates without ping-pong", async () => {
    const tmpFile = path.join(os.tmpdir(), `erp-strictmode-${Date.now()}.json`);
    const middleware = createErpSyncMiddleware(tmpFile);

    const runHttp = async (method: string, url: string, body?: unknown) => {
      const req = new EventEmitter() as IncomingMessage;
      req.method = method;
      req.url = url;
      let statusCode = 200;
      let rawOut = "";
      const res = {
        setHeader: () => undefined,
        get statusCode() {
          return statusCode;
        },
        set statusCode(v: number) {
          statusCode = v;
        },
        end: (chunk?: string) => {
          if (chunk) rawOut += chunk;
        },
        write: (chunk: string) => {
          rawOut += chunk;
          return true;
        },
      } as unknown as ServerResponse;
      const p = middleware(req, res);
      if (body !== undefined) req.emit("data", Buffer.from(JSON.stringify(body)));
      req.emit("end");
      await p;
      return new Response(rawOut || "{}", {
        status: statusCode,
        headers: { "Content-Type": "application/json" },
      });
    };

    const origFetch = globalThis.fetch;
    (globalThis as { __MERLIN_FORCE_LIVE_SYNC__?: boolean }).__MERLIN_FORCE_LIVE_SYNC__ = true;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = typeof input === "string" ? input : input.toString();
      if (urlStr.startsWith("/api/erp-sync")) {
        return runHttp(
          init?.method ?? "GET",
          urlStr,
          init?.body ? JSON.parse(String(init.body)) : undefined,
        );
      }
      return origFetch(input, init);
    }) as typeof fetch;

    try {
      function StrictLessonHarness() {
        const { lessonPlans, leaves, addLessonPlan, hydrated } = useErp();
        return (
          <div>
            <span data-testid="strict-meta">
              {hydrated ? "ready" : "loading"}|{lessonPlans.length}|{lessonPlans[0]?.unit ?? "empty"}|
              {leaves.length}
            </span>
            <button
              type="button"
              data-testid="strict-add-lp"
              onClick={() =>
                addLessonPlan({
                  className: "Class X - A",
                  subject: "Mathematics",
                  term: "Term I",
                  unit: "Unit 7: Coordinate Geometry",
                  targetDate: "2026-12-10",
                  dedicatedDays: 5,
                })
              }
            >
              Add LP
            </button>
          </div>
        );
      }

      await act(async () => {
        root.render(
          <StrictMode>
            <ErpProvider>
              <StrictLessonHarness />
            </ErpProvider>
          </StrictMode>,
        );
        await new Promise((r) => setTimeout(r, 40));
      });

      await act(async () => {
        (container.querySelector('[data-testid="strict-add-lp"]') as HTMLButtonElement).click();
        await new Promise((r) => setTimeout(r, 60));
      });

      expect(container.querySelector('[data-testid="strict-meta"]')?.textContent).toBe(
        "ready|1|Unit 7: Coordinate Geometry|0",
      );

      // Simulate another laptop posting a Student Leave while StrictMode polls & merges updates
      const beforeRes = await runHttp("GET", "/api/erp-sync");
      const beforeJson = (await beforeRes.json()) as {
        version: number;
        resetEpoch: number;
        data: Record<string, unknown>;
      };
      await runHttp("POST", "/api/erp-sync", {
        baseVersion: beforeJson.version,
        resetEpoch: beforeJson.resetEpoch,
        data: {
          ...beforeJson.data,
          leaves: [
            {
              id: "lv-remote",
              applicant: "Rithish",
              className: "Class X - A",
              role: "Student",
              type: "Medical Leave",
              fromDate: "2026-12-10",
              toDate: "2026-12-11",
              reason: "Fever",
              approvingAuthority: "Priya",
              status: "Pending",
              submittedAt: "Just now",
            },
          ],
        },
      });

      // Trigger poll interval wait -> StrictMode double-updater must preserve lessonPlans + leave cleanly
      await act(async () => {
        window.dispatchEvent(new Event("focus"));
        await new Promise((r) => setTimeout(r, 60));
      });

      expect(container.querySelector('[data-testid="strict-meta"]')?.textContent).toBe(
        "ready|1|Unit 7: Coordinate Geometry|1",
      );

      const srvResp = await runHttp("GET", "/api/erp-sync");
      const srvJson = (await srvResp.json()) as {
        version: number;
        data: { lessonPlans: Array<{ unit: string }>; leaves: Array<{ id: string }> };
      };
      expect(srvJson.version).toBeLessThanOrEqual(4);
      expect(srvJson.data.lessonPlans.map((l) => l.unit)).toEqual(["Unit 7: Coordinate Geometry"]);
      expect(srvJson.data.leaves.map((l) => l.id)).toEqual(["lv-remote"]);
    } finally {
      delete (globalThis as { __MERLIN_FORCE_LIVE_SYNC__?: boolean }).__MERLIN_FORCE_LIVE_SYNC__;
      globalThis.fetch = origFetch;
      try {
        fs.unlinkSync(tmpFile);
      } catch {
        // ignore cleanup error
      }
    }
  });

  it("shows Profile instead of Notices in Student Portal mobile bottom navigation", () => {
    const studentInitial = {
      ...DEFAULT_STATE,
      students: [
        {
          id: "stu-nav-1",
          admissionNo: "MF2026-101",
          name: "zcxn",
          className: "Class X - A",
          rollNo: 1,
          parentName: "Parent",
          parentPhone: "9999999999",
          bloodGroup: "O+",
          busRouteId: "",
          attendancePct: 0,
          feePaid: 0,
          feePending: 0,
          status: "active" as const,
        },
      ],
      session: {
        schoolCode: "MERLIN01",
        role: "student" as const,
        userId: "stu-nav-1",
        userName: "zcxn",
        activeChildId: "stu-nav-1",
      },
    };

    act(() => {
      root.render(
        <ErpProvider initialData={studentInitial}>
          <StudentPortal />
        </ErpProvider>,
      );
    });

    const mobileNav = container.querySelector('nav[aria-label="Mobile navigation"]') as HTMLElement;
    const labels = Array.from(mobileNav.querySelectorAll("button")).map((b) => b.textContent?.trim());
    expect(labels).toEqual(["Home", "Attendance", "Diary", "Results", "Profile"]);

    const profileBtn = Array.from(mobileNav.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Profile",
    ) as HTMLButtonElement;
    act(() => {
      profileBtn.click();
    });
    expect(container.textContent).toContain("Student Profile");
  });
});
