import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminMoreServices } from "@/components/AdminMoreServices";
import { AdminCircularsPermissionsView } from "@/components/AdminViews";
import { FacultyAcademicCalendarView } from "@/components/FacultyAcademicCalendarView";
import { FacultyHallTicketView } from "@/components/FacultyHallTicketView";
import { FacultyHelpSupportView } from "@/components/FacultyHelpSupportView";
import { FacultyLibraryView } from "@/components/FacultyLibraryView";
import { FacultyMoreServices } from "@/components/FacultyMoreServices";
import { FacultyNoticeBoardView } from "@/components/FacultyNoticeBoardView";
import { FacultyProfileView } from "@/components/FacultyProfileView";
import { FacultySettingsView } from "@/components/FacultySettingsView";
import { FacultySubstitutionView } from "@/components/FacultySubstitutionView";
import { StudentMoreServices } from "@/components/StudentMoreServices";
import { INITIAL_STUDENTS } from "@/lib/erp-seed";
import { DEFAULT_STATE, DEMO_SEED_STATE, ErpProvider, useErp } from "@/lib/erp-store";
import { Route as FacultyRoute } from "@/routes/faculty";
import { Route as StudentRoute } from "@/routes/student";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: unknown) => ({ options: opts }),
  useNavigate: () => vi.fn(),
}));

const FacultyPortal = (FacultyRoute.options as { component: React.ComponentType }).component;
const StudentPortal = (StudentRoute.options as { component: React.ComponentType }).component;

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

function RoleHarness({ children }: { children: React.ReactNode }) {
  const { updateStaffRoleAccess } = useErp();
  return (
    <div>
      <button
        type="button"
        data-testid="toggle-subject-only"
        onClick={() =>
          updateStaffRoleAccess("stf-1", {
            isClassTeacher: false,
            teachingSubjects: ["Mathematics"],
          })
        }
      >
        Make Subject Only
      </button>
      {children}
    </div>
  );
}

describe("Faculty Dashboard – New Modules, Settings Replacement & Class Teacher Gating", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    if (typeof URL.createObjectURL !== "function") {
      Object.defineProperty(URL, "createObjectURL", {
        writable: true,
        configurable: true,
        value: vi.fn(() => "blob:http://localhost/mock-doc"),
      });
    }
    if (typeof URL.revokeObjectURL !== "function") {
      Object.defineProperty(URL, "revokeObjectURL", {
        writable: true,
        configurable: true,
        value: vi.fn(),
      });
    }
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

  it("removes Announcements, adds Settings & new modules, and displays Hall Tickets & Library ONLY for Class Teachers", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <RoleHarness>
            <FacultyPortal />
          </RoleHarness>
        </ErpProvider>,
      );
    });

    // Announcements must be completely replaced by Settings
    expect(container.textContent).not.toContain("Announcements");
    expect(container.textContent).toContain("Settings");
    expect(container.textContent).toContain("Notice Board");
    expect(container.textContent).toContain("Academic Calendar");
    expect(container.textContent).toContain("Substitutions");
    expect(container.textContent).toContain("Help & Support");

    // Assigned Class Teacher sees Hall Tickets & Library Management
    expect(container.textContent).toContain("Hall Tickets");
    expect(container.textContent).toContain("Library Management");

    // Switch faculty to Subject-Only via Admin role control -> Hall Tickets & Library disappear immediately
    const subjectBtn = container.querySelector(
      '[data-testid="toggle-subject-only"]',
    ) as HTMLButtonElement;
    act(() => {
      subjectBtn.click();
    });
    expect(container.textContent).not.toContain("Hall Tickets");
    expect(container.textContent).not.toContain("Hall Ticket Management");
    expect(container.textContent).not.toContain("Library Management");

    // Direct render guard also blocks non-class-teacher access
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <RoleHarness>
            <FacultyMoreServices activeService="halltickets" hideNav />
          </RoleHarness>
        </ErpProvider>,
      );
    });
    act(() => {
      (container.querySelector('[data-testid="toggle-subject-only"]') as HTMLButtonElement).click();
    });
    expect(container.textContent).toContain("Class Teacher Assignment Required");
  });

  it("publishes class-teacher notices visible only to relevant class students/parents and shows Admin notices to faculty", () => {
    function ChildSwitchControl() {
      const { setActiveChild } = useErp();
      return (
        <button
          type="button"
          data-testid="test-switch-ananya"
          onClick={() => setActiveChild("stu-2")}
        >
          Switch Ananya
        </button>
      );
    }

    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <div>
            <AdminCircularsPermissionsView />
            <div data-testid="faculty-notices-box">
              <FacultyNoticeBoardView />
            </div>
            <div data-testid="student-portal-box">
              <ChildSwitchControl />
              <StudentPortal />
            </div>
          </div>
        </ErpProvider>,
      );
    });

    const facultyBox = container.querySelector(
      '[data-testid="faculty-notices-box"]',
    ) as HTMLElement;
    const studentBox = container.querySelector('[data-testid="student-portal-box"]') as HTMLElement;

    // Open Notice Board tab in StudentPortal
    const studentNoticesNav = Array.from(studentBox.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Notice Board"),
    ) as HTMLButtonElement;
    act(() => {
      studentNoticesNav.click();
    });

    // Faculty receives official Admin faculty notice
    expect(facultyBox.textContent).toContain("Faculty Academic Review & CBSE Audit Briefing");

    // Class Teacher publishes a notice exclusively for Class X - A
    const noticeTitle = facultyBox.querySelector(
      'input[aria-label="Notice Title"]',
    ) as HTMLInputElement;
    const noticeMsg = facultyBox.querySelector(
      'textarea[aria-label="Notice Message"]',
    ) as HTMLTextAreaElement;
    act(() => {
      setInputValue(noticeTitle, "Class X - A Maths Olympiad Drill");
      setInputValue(noticeMsg, "Bring scientific calculators to Room 201.");
    });
    const pubBtn = Array.from(facultyBox.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Publish Notice to Class X - A"),
    ) as HTMLButtonElement;
    act(() => {
      pubBtn.click();
    });

    // Active child in StudentPortal is Aditya Rao (Class X - A): sees Class X - A notice, NOT Class VI - B or Faculty-only notices
    expect(studentBox.textContent).toContain("Class X - A Maths Olympiad Drill");
    expect(studentBox.textContent).not.toContain("Class VI - B Science Herbarium Kit Submission");
    expect(studentBox.textContent).not.toContain("Faculty Academic Review & CBSE Audit Briefing");

    // Switch active child from Aditya (Class X - A) to Ananya (Class VI - B) -> Class X - A notice hidden, Class VI - B notice shown
    const ananyaSwitch = studentBox.querySelector(
      '[data-testid="test-switch-ananya"]',
    ) as HTMLButtonElement;
    act(() => {
      ananyaSwitch.click();
    });

    expect(studentBox.textContent).toContain("Class VI - B Science Herbarium Kit Submission");
    expect(studentBox.textContent).not.toContain("Class X - A Maths Olympiad Drill");
    expect(studentBox.textContent).not.toContain("Faculty Academic Review & CBSE Audit Briefing");
  });

  it("lets Class Teacher generate & release hall tickets and manage class library records synced to students", () => {
    const bhavana = INITIAL_STUDENTS.find((s) => s.name === "Bhavana K");
    const charan = INITIAL_STUDENTS.find((s) => s.name === "Charan S");
    if (!bhavana || !charan) throw new Error("Missing Class X - A students");

    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <div>
            <FacultyHallTicketView />
            <StudentMoreServices student={bhavana} activeService="hallticket" hideNav />
            <FacultyLibraryView />
            <StudentMoreServices student={charan} activeService="library" hideNav />
          </div>
        </ErpProvider>,
      );
    });

    // Initially Bhavana's ticket is "Generated" (not yet Released)
    expect(container.textContent).toContain("Hall Ticket Not Released Yet");

    // Release ticket for Bhavana
    const releaseButtons = Array.from(container.querySelectorAll("button")).filter((b) =>
      b.textContent?.includes("Release Ticket"),
    ) as HTMLButtonElement[];
    act(() => {
      releaseButtons[0]?.click();
    });
    expect(container.textContent).toContain("HT-2026-XA-02");
    expect(container.textContent).toContain("Released on");

    // Class Library: return Wings of Fire and issue Concepts of Physics to Charan S
    const returnBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Mark Returned"),
    ) as HTMLButtonElement;
    act(() => {
      returnBtn.click();
    });

    const studentSelect = container.querySelector(
      'select[aria-label="Select class student"]',
    ) as HTMLSelectElement;
    const bookSelect = container.querySelector(
      'select[aria-label="Select available book"]',
    ) as HTMLSelectElement;
    act(() => {
      setSelectValue(studentSelect, charan.id);
      setSelectValue(bookSelect, "bk-2");
    });
    const issueBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Issue Library Book"),
    ) as HTMLButtonElement;
    act(() => {
      issueBtn.click();
    });

    expect(container.textContent).toContain("Concepts of Physics Vol. 1");
    expect(container.textContent).toContain("Issued to: Charan S");
  });

  it("renders Academic Calendar, manages Substitutions visible to concerned faculty, Help & Support, and Settings", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <div>
            <FacultyAcademicCalendarView />
            <FacultySubstitutionView />
            <FacultyHelpSupportView />
            <AdminMoreServices activeService="audit" hideNav />
            <FacultySettingsView />
            <FacultyProfileView />
          </div>
        </ErpProvider>,
      );
    });

    // 1. Academic Calendar filters
    expect(container.textContent).toContain("Annual Sports & Athletics Meet");
    const holBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Holiday",
    ) as HTMLButtonElement;
    act(() => {
      holBtn.click();
    });
    expect(container.textContent).toContain("Winter Vacation & Christmas Holiday");

    // 2. Substitution period exchange + concerned faculty filter
    const modeSelect = container.querySelector(
      'select[aria-label="Substitution Mode"]',
    ) as HTMLSelectElement;
    const teacherSelect = container.querySelector(
      'select[aria-label="Select covering faculty"]',
    ) as HTMLSelectElement;
    const reasonInput = container.querySelector(
      'input[aria-label="Substitution Reason"]',
    ) as HTMLInputElement;
    act(() => {
      setSelectValue(modeSelect, "Period Exchange");
      setSelectValue(teacherSelect, "Leela Nair");
      setInputValue(reasonInput, "Department grading board duty");
    });
    const subBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Update Substitution Schedule"),
    ) as HTMLButtonElement;
    act(() => {
      subBtn.click();
    });

    // Filter substitution view as concerned colleague (Leela Nair) -> sees the updated exchange schedule
    const viewAsSelect = container.querySelector(
      'select[aria-label="Filter schedule by concerned faculty"]',
    ) as HTMLSelectElement;
    act(() => {
      setSelectValue(viewAsSelect, "Leela Nair");
    });
    expect(container.textContent).toContain("Department grading board duty");
    expect(container.textContent).toContain("Covering: Leela Nair");

    // 3. Help & Support + Admin Resolution
    const supSubject = container.querySelector(
      'input[aria-label="Support Subject"]',
    ) as HTMLInputElement;
    const supDesc = container.querySelector(
      'textarea[aria-label="Support Description"]',
    ) as HTMLTextAreaElement;
    act(() => {
      setInputValue(supSubject, "Biometric scanner Wi-Fi drop");
      setInputValue(supDesc, "Campus East Gate unit disconnects at 9:30 AM.");
    });
    const supBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Submit to Administration"),
    ) as HTMLButtonElement;
    act(() => {
      supBtn.click();
    });
    expect(container.textContent).toContain("Biometric scanner Wi-Fi drop");

    // 4. Settings updates profile & preferences
    const hoursInput = container.querySelector(
      'input[aria-label="Consultation Hours"]',
    ) as HTMLInputElement;
    act(() => {
      setInputValue(hoursInput, "Mon - Fri, 04:00 PM - 05:00 PM");
    });
    const saveSettingsBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Save Account Profile"),
    ) as HTMLButtonElement;
    act(() => {
      saveSettingsBtn.click();
    });
    expect(container.textContent).toContain("Mon - Fri, 04:00 PM - 05:00 PM");
  });

  it("auto-populates scheduled periods for a fresh single-teacher setup in Substitution Management", () => {
    const freshSingleTeacherState = {
      ...DEFAULT_STATE,
      staff: [
        {
          id: "stf-1",
          empId: "T101",
          name: "Priya",
          subject: "Mathematics",
          category: "Teaching" as const,
          phone: "",
          email: "priya@merlinflow.edu.in",
          status: "Present" as const,
          isClassTeacher: true,
          classTeacherOf: "Class X - A",
          teachingSubjects: ["Mathematics"],
        },
      ],
      facultyProfile: {
        ...DEFAULT_STATE.facultyProfile,
        empId: "T101",
        name: "Priya",
        designation: "Class Teacher",
        department: "Teaching",
        classTeacherOf: "Class X - A",
        subjectsTaught: "Mathematics",
      },
      session: {
        schoolCode: "MERLIN01",
        role: "faculty" as const,
        userId: "T101",
        userName: "Priya",
        activeChildId: "",
      },
    };

    act(() => {
      root.render(
        <ErpProvider initialData={freshSingleTeacherState}>
          <FacultySubstitutionView />
        </ErpProvider>,
      );
    });

    const slotSelect = container.querySelector(
      'select[aria-label="Select my scheduled period"]',
    ) as HTMLSelectElement;
    expect(slotSelect.options.length).toBeGreaterThanOrEqual(6);
    expect(slotSelect.value).not.toBe("");
    expect(slotSelect.options[0]?.textContent).toContain("Class X - A (Mathematics)");

    // With only 1 teacher in staff, custom covering faculty input is available
    const coverInput = container.querySelector(
      'input[aria-label="Enter covering faculty name"]',
    ) as HTMLInputElement;
    const reasonInput = container.querySelector(
      'input[aria-label="Substitution Reason"]',
    ) as HTMLInputElement;
    act(() => {
      setInputValue(coverInput, "Ramesh Verma");
      setInputValue(reasonInput, "Attending parent orientation");
    });

    const submitBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Update Substitution Schedule"),
    ) as HTMLButtonElement;
    act(() => {
      submitBtn.click();
    });

    expect(container.textContent).toContain("Covering: Ramesh Verma");
    expect(container.textContent).toContain("Attending parent orientation");
  });

  it("populates full academic year months and allows adding events when calendar starts empty", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEFAULT_STATE}>
          <FacultyAcademicCalendarView />
        </ErpProvider>,
      );
    });

    const monthSelect = container.querySelector(
      'select[aria-label="Filter calendar by month"]',
    ) as HTMLSelectElement;
    // "All Months" + 12 Academic Year months (Apr 2026 .. Mar 2027)
    expect(monthSelect.options.length).toBe(13);
    expect(Array.from(monthSelect.options).map((o) => o.textContent)).toEqual(
      expect.arrayContaining(["All Months", "April 2026", "December 2026", "March 2027"]),
    );

    const addBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Add Event"),
    ) as HTMLButtonElement;
    act(() => {
      addBtn.click();
    });

    const titleInput = container.querySelector(
      'input[aria-label="Calendar event title"]',
    ) as HTMLInputElement;
    const catSelect = container.querySelector(
      'select[aria-label="Calendar event category"]',
    ) as HTMLSelectElement;
    const dateInput = container.querySelector(
      'input[aria-label="Calendar event start date"]',
    ) as HTMLInputElement;
    act(() => {
      setInputValue(titleInput, "Science Olympiad Screening");
      setSelectValue(catSelect, "Exam");
      setInputValue(dateInput, "2027-01-20");
    });

    const saveBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Save to Calendar"),
    ) as HTMLButtonElement;
    act(() => {
      saveBtn.click();
    });

    expect(container.textContent).toContain("Science Olympiad Screening");
    expect(container.textContent).toContain("1 Scheduled Items");

    act(() => {
      setSelectValue(monthSelect, "2027-01");
    });
    expect(container.textContent).toContain("Science Olympiad Screening");
  });
});
