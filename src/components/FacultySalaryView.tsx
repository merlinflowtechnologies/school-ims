import { useEffect, useMemo, useState } from "react";
import { Download, Eye, FileText, Wallet, X } from "lucide-react";
import { formatINR } from "@/lib/erp-seed";
import type { SalaryRecord } from "@/lib/erp-services-data";
import { useErp } from "@/lib/erp-store";
import { createSalarySlipPdfUrl } from "@/lib/pdf-preview";

export function FacultySalaryView() {
  const { salaryRecords: rawSalaryRecords, facultyProfile } = useErp();
  const salaryRecords = useMemo(
    () => (Array.isArray(rawSalaryRecords) ? rawSalaryRecords : []),
    [rawSalaryRecords],
  );

  const academicYears = useMemo(
    () => Array.from(new Set(salaryRecords.map((s) => s.academicYear))),
    [salaryRecords],
  );

  const [filterAy, setFilterAy] = useState<string>("ALL");
  const [filterMonth, setFilterMonth] = useState<string>("ALL");

  const [previewSlip, setPreviewSlip] = useState<SalaryRecord | null>(null);
  const [previewPdf, setPreviewPdf] = useState<{
    url: string;
    isRevocable: boolean;
  } | null>(null);

  useEffect(() => {
    if (!previewSlip) {
      setPreviewPdf(null);
      return;
    }
    const created = createSalarySlipPdfUrl(previewSlip);
    setPreviewPdf(created);
    return () => {
      if (created.isRevocable) URL.revokeObjectURL(created.url);
    };
  }, [previewSlip]);

  const monthOptions = useMemo(() => {
    const items = salaryRecords.filter((s) => filterAy === "ALL" || s.academicYear === filterAy);
    return Array.from(new Set(items.map((s) => s.monthKey))).sort((a, b) => b.localeCompare(a));
  }, [filterAy, salaryRecords]);

  const filteredSlips = useMemo(
    () =>
      salaryRecords
        .filter((s) => {
          if (filterAy !== "ALL" && s.academicYear !== filterAy) return false;
          if (filterMonth !== "ALL" && s.monthKey !== filterMonth) return false;
          return true;
        })
        .sort((a, b) => b.monthKey.localeCompare(a.monthKey)),
    [filterAy, filterMonth, salaryRecords],
  );

  const summary = useMemo(
    () =>
      filteredSlips.reduce(
        (acc, s) => ({
          gross: acc.gross + s.grossSalary,
          deductions: acc.deductions + s.totalDeductions,
          net: acc.net + s.netSalary,
        }),
        { gross: 0, deductions: 0, net: 0 },
      ),
    [filteredSlips],
  );

  return (
    <div className="space-y-4 min-w-0">
      {/* Inline Salary Slip Modal & PDF Download */}
      {previewSlip && previewPdf && (
        <div
          role="dialog"
          aria-label={`Salary Slip ${previewSlip.monthLabel}`}
          className="rounded-2xl border-2 border-primary/40 bg-surface p-4 sm:p-5 space-y-3 shadow-md"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
            <div className="min-w-0">
              <p className="font-display text-base font-bold">
                Salary Slip — {previewSlip.monthLabel} ({previewSlip.academicYear})
              </p>
              <p className="text-xs text-muted-foreground">
                {previewSlip.facultyName} • Emp ID: {previewSlip.empId} • {previewSlip.designation}{" "}
                ({previewSlip.department})
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <a
                href={previewPdf.url}
                download={`payslip_${previewSlip.empId}_${previewSlip.monthKey}.pdf`}
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </a>
              <button
                type="button"
                aria-label="Close salary slip preview"
                onClick={() => setPreviewSlip(null)}
                className="grid h-8 w-8 place-items-center rounded-lg border border-border text-muted-foreground hover:bg-accent"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Structured Itemized Slip Summary */}
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl bg-kpi-mint/45 p-3 space-y-1.5">
              <p className="font-bold text-status-present uppercase tracking-wider text-[11px]">
                Earnings
              </p>
              <div className="flex justify-between">
                <span>Basic Salary</span>
                <span className="font-semibold">{formatINR(previewSlip.basicSalary)}</span>
              </div>
              <div className="flex justify-between">
                <span>Allowances & Extra Pay</span>
                <span className="font-semibold">{formatINR(previewSlip.allowances)}</span>
              </div>
              <p className="text-[10px] text-muted-foreground">{previewSlip.allowanceBreakdown}</p>
              <div className="flex justify-between border-t border-border pt-1 font-bold">
                <span>Gross Salary</span>
                <span>{formatINR(previewSlip.grossSalary)}</span>
              </div>
            </div>

            <div className="rounded-xl bg-kpi-peach/45 p-3 space-y-1.5">
              <p className="font-bold text-destructive uppercase tracking-wider text-[11px]">
                Deductions
              </p>
              <div className="flex justify-between">
                <span>Provident Fund (PF)</span>
                <span className="font-semibold">{formatINR(previewSlip.pfDeduction)}</span>
              </div>
              <div className="flex justify-between">
                <span>Leave Deductions</span>
                <span className="font-semibold">{formatINR(previewSlip.leaveDeduction)}</span>
              </div>
              <div className="flex justify-between">
                <span>Other Deductions</span>
                <span className="font-semibold">{formatINR(previewSlip.otherDeductions)}</span>
              </div>
              {previewSlip.deductionNotes && (
                <p className="text-[10px] text-muted-foreground">{previewSlip.deductionNotes}</p>
              )}
              <div className="flex justify-between border-t border-border pt-1 font-bold text-destructive">
                <span>Total Deductions</span>
                <span>{formatINR(previewSlip.totalDeductions)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary px-4 py-2.5 text-primary-foreground">
            <span className="text-xs font-semibold">
              Final Net Salary Payable (Paid on {previewSlip.paidOn})
            </span>
            <span className="font-display text-lg font-extrabold">
              {formatINR(previewSlip.netSalary)}
            </span>
          </div>

          <iframe
            src={previewPdf.url}
            title={`Salary Slip ${previewSlip.monthLabel}`}
            className="h-64 w-full rounded-xl border border-border bg-white"
          />
        </div>
      )}

      {/* Header & Filters */}
      <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 shrink-0 text-primary" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold">
                Salary Management & Payslips
              </h2>
              <p className="text-xs text-muted-foreground">
                {facultyProfile.name} ({facultyProfile.empId}) • Current & previous academic years
              </p>
            </div>
          </div>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">
            {filteredSlips.length} Slips
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="sal-filter-ay"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Academic Year
            </label>
            <select
              id="sal-filter-ay"
              value={filterAy}
              onChange={(e) => {
                setFilterAy(e.target.value);
                setFilterMonth("ALL");
              }}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
            >
              <option value="ALL">All Academic Years</option>
              {academicYears.map((ay) => (
                <option key={ay} value={ay}>
                  {ay}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="sal-filter-month"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Month
            </label>
            <select
              id="sal-filter-month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="h-9 w-full min-w-0 max-w-full rounded-xl border border-border bg-background px-2 text-xs font-semibold"
            >
              <option value="ALL">All Months</option>
              {monthOptions.map((mk) => (
                <option key={mk} value={mk}>
                  {mk}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-kpi-sky p-2.5">
            <p className="text-[11px] text-muted-foreground">Gross Total</p>
            <p className="font-display text-sm sm:text-base font-extrabold text-primary">
              {formatINR(summary.gross)}
            </p>
          </div>
          <div className="rounded-xl bg-kpi-peach p-2.5">
            <p className="text-[11px] text-muted-foreground">Deductions</p>
            <p className="font-display text-sm sm:text-base font-extrabold text-destructive">
              {formatINR(summary.deductions)}
            </p>
          </div>
          <div className="rounded-xl bg-kpi-mint p-2.5">
            <p className="text-[11px] text-muted-foreground">Net Paid</p>
            <p className="font-display text-sm sm:text-base font-extrabold text-status-present">
              {formatINR(summary.net)}
            </p>
          </div>
        </div>
      </div>

      {/* Salary Slips List */}
      <div className="space-y-2.5">
        {filteredSlips.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface p-5 text-center text-xs text-muted-foreground">
            No salary records match the selected academic year / month.
          </div>
        ) : (
          filteredSlips.map((slip) => (
            <div
              key={slip.id}
              className="min-w-0 rounded-2xl border border-border bg-surface p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-display text-sm sm:text-base font-bold">{slip.monthLabel}</p>
                    <span className="rounded-md bg-kpi-sky px-2 py-0.5 text-[10px] font-bold text-primary">
                      AY {slip.academicYear}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Paid {slip.paidOn} • Basic {formatINR(slip.basicSalary)} + Allowances{" "}
                    {formatINR(slip.allowances)}
                  </p>
                </div>
                <span className="font-display text-base sm:text-lg font-extrabold text-status-present">
                  {formatINR(slip.netSalary)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/45 px-3 py-2 text-[11px]">
                <span>
                  PF: {formatINR(slip.pfDeduction)} • Leave Cuts: {formatINR(slip.leaveDeduction)} •
                  Other: {formatINR(slip.otherDeductions)}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewSlip(slip)}
                  className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground hover:bg-primary/90"
                >
                  <Eye className="h-3 w-3" />
                  <FileText className="h-3 w-3" />
                  View & PDF Slip
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
