import { useMemo } from "react";
import type { QRCodeErrorCorrectionLevel } from "qrcode";
import { create as createQrMatrix } from "qrcode/lib/core/qrcode";
import type { SchoolTenant, StudentProfile } from "@/lib/erp-types";
import { cn } from "@/lib/utils";

export interface QrSvgMatrix {
  moduleCount: number;
  viewBoxSize: number;
  pathData: string;
}

/** Build a crisp single-path ISO/IEC 18004 QR SVG matrix with horizontal run merging. */
export function buildQrSvgMatrix(
  value: string,
  errorCorrectionLevel: QRCodeErrorCorrectionLevel = "M",
  quietZone = 4,
): QrSvgMatrix {
  const payload = value.trim().length > 0 ? value : "MERLINFLOW";
  const qr = createQrMatrix(payload, { errorCorrectionLevel });
  const moduleCount = qr.modules.size;
  const viewBoxSize = moduleCount + quietZone * 2;
  const commands: string[] = [];

  for (let row = 0; row < moduleCount; row += 1) {
    let runStart = -1;
    for (let col = 0; col <= moduleCount; col += 1) {
      const isDark = col < moduleCount ? Boolean(qr.modules.get(row, col)) : false;
      if (isDark && runStart === -1) {
        runStart = col;
      } else if (!isDark && runStart !== -1) {
        const runLength = col - runStart;
        commands.push(`M${runStart + quietZone},${row + quietZone}h${runLength}v1h-${runLength}z`);
        runStart = -1;
      }
    }
  }

  return {
    moduleCount,
    viewBoxSize,
    pathData: commands.join(""),
  };
}

/** Format a live, human-readable & scanner-friendly verification payload for a student ID card. */
export function buildStudentIdQrPayload(
  school: Pick<SchoolTenant, "code" | "name" | "academicYear">,
  student: StudentProfile,
): string {
  const parentDetails = student.parentPhone
    ? `${student.parentName} (${student.parentPhone})`
    : student.parentName;

  return [
    "MERLINFLOW STUDENT ID",
    `ID: ${school.code}-${student.admissionNo}`,
    `School: ${school.name}`,
    `Academic Year: ${school.academicYear}`,
    `Name: ${student.name}`,
    `Class: ${student.className} | Roll No: ${student.rollNo}`,
    `Adm No: ${student.admissionNo}`,
    `Blood Group: ${student.bloodGroup || "N/A"}`,
    `Parent: ${parentDetails}`,
  ].join("\n");
}

interface RealQrCodeProps {
  value: string;
  size?: number;
  quietZone?: number;
  errorCorrectionLevel?: QRCodeErrorCorrectionLevel;
  fgColor?: string;
  bgColor?: string;
  label?: string;
  className?: string;
}

/** Renders a real, camera-scannable vector QR code SVG from arbitrary payload text. */
export function RealQrCode({
  value,
  size = 156,
  quietZone = 4,
  errorCorrectionLevel = "M",
  fgColor = "#000000",
  bgColor = "#ffffff",
  label,
  className,
}: RealQrCodeProps) {
  const { moduleCount, viewBoxSize, pathData } = useMemo(
    () => buildQrSvgMatrix(value, errorCorrectionLevel, quietZone),
    [value, errorCorrectionLevel, quietZone],
  );

  return (
    <svg
      role="img"
      aria-label={label ?? "Scannable QR code"}
      width={size}
      height={size}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      shapeRendering="crispEdges"
      className={cn("block shrink-0 select-none", className)}
      data-qr-modules={moduleCount}
      data-qr-value={value}
    >
      <rect width={viewBoxSize} height={viewBoxSize} fill={bgColor} />
      <path d={pathData} fill={fgColor} />
    </svg>
  );
}
