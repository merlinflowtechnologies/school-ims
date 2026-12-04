import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminMoreServices } from "@/components/AdminMoreServices";
import { FacultyBiometricView } from "@/components/FacultyBiometricView";
import { FacultyLeaveView } from "@/components/FacultyLeaveView";
import { FacultyMoreServices } from "@/components/FacultyMoreServices";
import { FacultySalaryView } from "@/components/FacultySalaryView";
import { StudentMoreServices } from "@/components/StudentMoreServices";
import { verifyCampusGeofence } from "@/lib/biometric-geo";
import { INITIAL_STUDENTS } from "@/lib/erp-seed";
import { INITIAL_SALARY_RECORDS } from "@/lib/erp-services-data";
import { DEMO_SEED_STATE, ErpProvider, useErp } from "@/lib/erp-store";
import { buildSalarySlipPdfBytes } from "@/lib/pdf-preview";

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
      {children}
    </div>
  );
}

describe("Faculty Self-Service Separated Modules (Biometric, Salary, Leaves)", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.localStorage.clear();
    if (typeof URL.createObjectURL !== "function") {
      Object.defineProperty(URL, "createObjectURL", {
        writable: true,
        configurable: true,
        value: vi.fn(() => "blob:http://localhost/mock-pdf"),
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

  it("renders Biometric Attendance, Salary & Payslips, and Leave Management as completely independent modules", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyMoreServices activeService="biometric" hideNav />
        </ErpProvider>,
      );
    });
    expect(container.textContent).toContain("Biometric Geo-Attendance");
    expect(container.textContent).not.toContain("Salary Management & Payslips");
    expect(container.textContent).not.toContain("Leave Management System");

    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyMoreServices activeService="salary" hideNav />
        </ErpProvider>,
      );
    });
    expect(container.textContent).toContain("Salary Management & Payslips");
    expect(container.textContent).not.toContain("Verify School Location");
    expect(container.textContent).not.toContain("Leave Management System");

    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyMoreServices activeService="leaves" hideNav />
        </ErpProvider>,
      );
    });
    expect(container.textContent).toContain("Leave Management System");
    expect(container.textContent).not.toContain("Verify School Location");
    expect(container.textContent).not.toContain("Salary Management & Payslips");
  });

  it("enforces 40m geofence and live photo verification for Check-In and Check-Out and supports AY filtering", async () => {
    const inside = verifyCampusGeofence(17.43266, 78.40715);
    expect(inside.withinFence).toBe(true);
    expect(inside.distanceMeters).toBeLessThanOrEqual(40);

    const outside = verifyCampusGeofence(17.4342, 78.4071);
    expect(outside.withinFence).toBe(false);
    expect(outside.distanceMeters).toBeGreaterThan(40);

    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultyBiometricView />
        </ErpProvider>,
      );
    });

    expect(container.textContent).toContain("09:30 AM");
    expect(container.textContent).toContain("04:30 PM");

    // Outside 40m blocks punch even when a photo is uploaded
    const outsideBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Test Outside 40m"),
    ) as HTMLButtonElement;
    act(() => {
      outsideBtn.click();
    });
    expect(container.textContent).toContain("Blocked:");

    const photoInput = container.querySelector(
      'input[aria-label="Capture biometric verification photo"]',
    ) as HTMLInputElement;
    const selfieFile = new File(["fake-image-bytes"], "checkin_selfie.png", {
      type: "image/png",
    });
    await act(async () => {
      Object.defineProperty(photoInput, "files", {
        value: [selfieFile],
        configurable: true,
      });
      photoInput.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 40));
    });

    const checkInBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Check-In Punch"),
    ) as HTMLButtonElement;
    expect(checkInBtn.disabled).toBe(true);

    // Move inside 40m campus boundary and punch Check-In
    const campusBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Campus Gate GPS"),
    ) as HTMLButtonElement;
    act(() => {
      campusBtn.click();
    });
    expect(container.textContent).toContain("Within 40m campus boundary");
    expect(checkInBtn.disabled).toBe(false);

    act(() => {
      checkInBtn.click();
    });
    expect(container.textContent).toContain("Checked In:");
    expect(container.querySelector('img[alt="Today check-in verification"]')).not.toBeNull();

    // Upload fresh photo and record separate Check-Out verification
    const checkoutFile = new File(["checkout-bytes"], "checkout_selfie.png", {
      type: "image/png",
    });
    await act(async () => {
      Object.defineProperty(photoInput, "files", {
        value: [checkoutFile],
        configurable: true,
      });
      photoInput.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 40));
    });

    const checkOutBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Check-Out Punch"),
    ) as HTMLButtonElement;
    expect(checkOutBtn.disabled).toBe(false);
    act(() => {
      checkOutBtn.click();
    });
    expect(container.textContent).toContain("Checked Out:");
    expect(container.querySelector('img[alt="Today check-out verification"]')).not.toBeNull();

    // Switch academic year to previous year history
    const aySelect = container.querySelector("#bio-filter-ay") as HTMLSelectElement;
    act(() => {
      setSelectValue(aySelect, "2025–2026");
    });
    expect(container.textContent).toContain("2025–2026");
    expect(container.textContent).toContain("Present");
  });

  it("builds valid PDF salary slips and supports AY/month filtering and itemized slip preview", () => {
    const sampleSlip = INITIAL_SALARY_RECORDS[0];
    if (!sampleSlip) throw new Error("Missing seeded salary slip");
    const pdfBytes = buildSalarySlipPdfBytes(sampleSlip);
    const pdfText = new TextDecoder().decode(pdfBytes);
    expect(pdfText.startsWith("%PDF-1.4")).toBe(true);
    expect(pdfText).toContain(sampleSlip.facultyName);
    expect(pdfText).toContain(sampleSlip.empId);
    expect(pdfText).toContain("Provident Fund \\(PF\\)");
    expect(pdfText).toContain("FINAL NET SALARY PAYABLE");

    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <FacultySalaryView />
        </ErpProvider>,
      );
    });

    const aySelect = container.querySelector("#sal-filter-ay") as HTMLSelectElement;
    act(() => {
      setSelectValue(aySelect, "2025–2026");
    });
    expect(container.textContent).toContain("AY 2025–2026");

    const openSlipBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("View & PDF Slip"),
    ) as HTMLButtonElement;
    act(() => {
      openSlipBtn.click();
    });

    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog?.textContent).toContain("Basic Salary");
    expect(dialog?.textContent).toContain("Allowances & Extra Pay");
    expect(dialog?.textContent).toContain("Provident Fund (PF)");
    expect(dialog?.textContent).toContain("Leave Deductions");
    expect(dialog?.textContent).toContain("Gross Salary");
    expect(dialog?.textContent).toContain("Total Deductions");
    expect(dialog?.textContent).toContain("Final Net Salary Payable");
    expect(dialog?.querySelector('a[download^="payslip_"]')).not.toBeNull();
  });

  it("handles Faculty leave submission with proof and Admin Approving Authority approval with remark", async () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <div>
            <FacultyLeaveView />
            <AdminMoreServices activeService="payroll" hideNav />
          </div>
        </ErpProvider>,
      );
    });

    // Faculty details auto-filled
    expect(container.textContent).toContain("Dr. Priya Menon");
    expect(container.textContent).toContain("F1027");

    const reasonInput = container.querySelector(
      'input[aria-label="Reason for Leave"]',
    ) as HTMLInputElement;
    const detailsInput = container.querySelector(
      'textarea[aria-label="Additional Explanation"]',
    ) as HTMLTextAreaElement;
    const proofInput = container.querySelector("#faculty-leave-proof") as HTMLInputElement;
    const proofFile = new File(["proof-content"], "medical_note.png", {
      type: "image/png",
    });

    await act(async () => {
      setInputValue(reasonInput, "Medical checkup appointment");
      setInputValue(detailsInput, "Sharing notes with substitute teacher.");
      Object.defineProperty(proofInput, "files", {
        value: [proofFile],
        configurable: true,
      });
      proofInput.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 40));
    });

    const submitBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Submit Leave Application"),
    ) as HTMLButtonElement;
    act(() => {
      submitBtn.click();
    });

    expect(container.textContent).toContain("Medical checkup appointment");
    expect(container.textContent).toContain("medical_note.png");

    // Admin Approving Authority enters remark & clicks Approve
    const adminRemark = container.querySelector(
      'input[aria-label="Admin remark for Dr. Priya Menon"]',
    ) as HTMLInputElement;
    act(() => {
      setInputValue(adminRemark, "Approved by Principal with substitute coverage");
    });

    const approveBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Approve",
    ) as HTMLButtonElement;
    act(() => {
      approveBtn.click();
    });

    expect(container.textContent).toContain("Approved by Principal with substitute coverage");
  });

  it("allows Class Teacher to approve/reject student leaves for assigned class with class/student filters and enforces role check", async () => {
    const targetStudent = INITIAL_STUDENTS[0];
    if (!targetStudent) throw new Error("Missing seeded student");

    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <AdminRoleToggleHarness>
            <StudentMoreServices student={targetStudent} activeService="leave" hideNav />
            <FacultyLeaveView />
          </AdminRoleToggleHarness>
        </ErpProvider>,
      );
    });

    // Student submits leave request with proof
    const stuReason = container.querySelector(
      'input[aria-label="Reason for leave"]',
    ) as HTMLInputElement;
    const stuProof = container.querySelector("#stu-leave-proof") as HTMLInputElement;
    const docFile = new File(["rx"], "doctor_rx.png", { type: "image/png" });

    await act(async () => {
      setInputValue(stuReason, "High fever recovery");
      Object.defineProperty(stuProof, "files", {
        value: [docFile],
        configurable: true,
      });
      stuProof.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 40));
    });

    const stuSubmit = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Submit Leave Request"),
    ) as HTMLButtonElement;
    act(() => {
      stuSubmit.click();
    });

    // Open Student Leave Approvals tab in FacultyLeaveView
    const approvalsTabBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("Student Leave Approvals"),
    ) as HTMLButtonElement;
    act(() => {
      approvalsTabBtn.click();
    });

    expect(container.textContent).toContain(
      `Pending Student Leave Requests — ${targetStudent.className}`,
    );
    expect(container.textContent).toContain("High fever recovery");
    // Class VI - B pending requests should NOT leak into Class X - A queue
    expect(container.textContent).not.toContain("Diya Nair • Class VI - B");

    const ctRemark = container.querySelector(
      `input[aria-label="Class Teacher remark for ${targetStudent.name}"]`,
    ) as HTMLInputElement;
    act(() => {
      setInputValue(ctRemark, "Get well soon, notes shared.");
    });

    const approveStuBtn = Array.from(container.querySelectorAll("button")).find(
      (b) => b.textContent?.trim() === "Approve",
    ) as HTMLButtonElement;
    act(() => {
      approveStuBtn.click();
    });
    expect(container.textContent).toContain("Get well soon, notes shared.");

    // Student-wise history filter
    const studentSelect = container.querySelector(
      'select[aria-label="Filter history by student"]',
    ) as HTMLSelectElement;
    act(() => {
      setSelectValue(studentSelect, targetStudent.name);
    });
    expect(container.textContent).toContain("High fever recovery");

    // Admin revokes Class Teacher assignment -> faculty becomes Subject Only
    const revokeBtn = container.querySelector(
      '[data-testid="make-subject-only"]',
    ) as HTMLButtonElement;
    act(() => {
      revokeBtn.click();
    });

    expect(container.textContent).toContain("Class Teacher Assignment Required");
  });
});
