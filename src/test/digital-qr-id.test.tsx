import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildQrSvgMatrix, buildStudentIdQrPayload } from "@/components/RealQrCode";
import { StudentMoreServices } from "@/components/StudentMoreServices";
import { DEMO_SEED_STATE, ErpProvider } from "@/lib/erp-store";
import type { SchoolTenant, StudentProfile } from "@/lib/erp-types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SAMPLE_SCHOOL: Pick<SchoolTenant, "code" | "name" | "academicYear"> = {
  code: "MERLIN01",
  name: "Merlin International School",
  academicYear: "2026 - 2027",
};

const SAMPLE_STUDENT: StudentProfile = {
  id: "stu-aravind",
  admissionNo: "MF2026-101",
  name: "Aravind",
  className: "Class X - A",
  rollNo: 12,
  parentName: "Parent / Guardian",
  parentPhone: "8374373753",
  bloodGroup: "O+",
  busRouteId: "route-1",
  attendancePct: 96,
  feePaid: 25000,
  feePending: 0,
  status: "active",
};

describe("Digital QR ID Card real QR generation", () => {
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

  it("builds a real ISO/IEC 18004 QR matrix with finder patterns, quiet zone, and distinct payloads", () => {
    const payloadA = buildStudentIdQrPayload(SAMPLE_SCHOOL, SAMPLE_STUDENT);
    const payloadB = buildStudentIdQrPayload(SAMPLE_SCHOOL, {
      ...SAMPLE_STUDENT,
      id: "stu-other",
      admissionNo: "MF2026-102",
      name: "Ananya",
      rollNo: 15,
    });

    expect(payloadA).toContain("MERLINFLOW STUDENT ID");
    expect(payloadA).toContain("ID: MERLIN01-MF2026-101");
    expect(payloadA).toContain("Name: Aravind");
    expect(payloadA).toContain("Parent: Parent / Guardian (8374373753)");

    const matrixA = buildQrSvgMatrix(payloadA);
    const matrixB = buildQrSvgMatrix(payloadB);

    expect(matrixA.moduleCount).toBeGreaterThanOrEqual(21);
    expect(matrixA.viewBoxSize).toBe(matrixA.moduleCount + 8);
    // Top-left 7-module solid bar of finder pattern starts cleanly after the 4-module quiet zone
    expect(matrixA.pathData).toContain("M4,4h7v1h-7z");
    expect(matrixA.pathData).not.toBe(matrixB.pathData);
  });

  it("renders a scannable vector QR SVG on the student Digital QR ID Card instead of a placeholder icon", () => {
    act(() => {
      root.render(
        <ErpProvider initialData={DEMO_SEED_STATE}>
          <StudentMoreServices student={SAMPLE_STUDENT} activeService="idcard" hideTabs hideNav />
        </ErpProvider>,
      );
    });

    const qrSvg = container.querySelector('svg[role="img"]');
    expect(qrSvg).not.toBeNull();
    expect(qrSvg?.getAttribute("aria-label")).toContain("Aravind");
    expect(qrSvg?.getAttribute("aria-label")).toContain("MERLIN01-MF2026-101");

    const moduleCount = Number(qrSvg?.getAttribute("data-qr-modules"));
    expect(moduleCount).toBeGreaterThanOrEqual(21);

    const path = qrSvg?.querySelector("path");
    const pathD = path?.getAttribute("d") ?? "";
    expect(pathD.length).toBeGreaterThan(200);
    expect(pathD).toContain("M4,4h7v1h-7z");

    const encodedPayload = qrSvg?.getAttribute("data-qr-value") ?? "";
    expect(encodedPayload).toContain("Name: Aravind");
    expect(encodedPayload).toContain("Adm No: MF2026-101");
    expect(encodedPayload).toContain("Blood Group: O+");
    expect(container.textContent).toContain("Verified QR • MERLIN01-MF2026-101");
  });
});
