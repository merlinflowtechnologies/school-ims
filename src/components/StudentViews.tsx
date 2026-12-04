import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Minus,
  Pencil,
  Plus,
  Receipt,
  Target,
} from "lucide-react";
import { toast } from "sonner";
import {
  calculateThresholdPlan,
  simulateProjectedAttendance,
  summarizeAttendance,
} from "@/lib/attendance-utils";
import {
  calculateTermFeeBreakdown,
  getFeeInstallmentPresets,
  validateFeeAmount,
} from "@/lib/fee-utils";
import { FEE_STRUCTURE, formatINR, resolveTermFromDate } from "@/lib/erp-seed";
import { useErp } from "@/lib/erp-store";
import type { FeeReceipt, StudentProfile, StudentTerm } from "@/lib/erp-types";
import { AttendanceRing } from "./AttendanceRing";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { cn } from "@/lib/utils";

type TermFilter = StudentTerm | "Overall";

export function StudentAttendanceView({ student }: { student: StudentProfile }) {
  const { attendance, studentSettings } = useErp();
  const [selectedTerm, setSelectedTerm] = useState<TermFilter>("Term 2");
  const [targetPct, setTargetPct] = useState<number>(
    studentSettings?.attendanceTarget ?? 75,
  );
  const [attendDays, setAttendDays] = useState(0);
  const [missDays, setMissDays] = useState(0);

  useEffect(() => {
    if (studentSettings?.attendanceTarget) {
      setTargetPct(studentSettings.attendanceTarget);
    }
  }, [studentSettings?.attendanceTarget]);

  const studentRecords = attendance
    .filter((a) => a.studentId === student.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const term1Records = studentRecords.filter((a) => {
    const t = a.term ?? resolveTermFromDate(a.date);
    return t === "Term 1" || t === "Term I";
  });
  const term2Records = studentRecords.filter((a) => {
    const t = a.term ?? resolveTermFromDate(a.date);
    return t === "Term 2" || t === "Term II";
  });

  const term1Summary = summarizeAttendance(term1Records);
  const term2Summary = summarizeAttendance(term2Records);
  const overallSummary = summarizeAttendance(studentRecords);

  const activeRecords =
    selectedTerm === "Term 1"
      ? term1Records
      : selectedTerm === "Term 2"
        ? term2Records
        : studentRecords;

  const activeSummary =
    selectedTerm === "Term 1"
      ? term1Summary
      : selectedTerm === "Term 2"
        ? term2Summary
        : overallSummary;

  const plan = calculateThresholdPlan(activeSummary.present, activeSummary.totalSessions, targetPct);
  const projection = simulateProjectedAttendance(
    activeSummary.present,
    activeSummary.totalSessions,
    attendDays,
    missDays,
    targetPct,
  );

  const badgeClass = (s: string) =>
    s === "present"
      ? "bg-kpi-mint text-status-present"
      : s === "absent"
        ? "bg-destructive/10 text-status-absent"
        : "bg-kpi-peach text-status-leave";

  const ringTone = plan.isOnTrack
    ? "present"
    : activeSummary.exactPct >= targetPct - 10
      ? "warning"
      : "absent";

  const termOptions: { id: TermFilter; label: string; period: string; pct: number }[] = [
    { id: "Term 1", label: "Term 1", period: "Jun – Oct", pct: term1Summary.percentage },
    { id: "Term 2", label: "Term 2", period: "Nov – Mar", pct: term2Summary.percentage },
    { id: "Overall", label: "Overall", period: "All Terms", pct: overallSummary.percentage },
  ];

  return (
    <div className="space-y-4">
      {/* Term Switcher + Live Comparison */}
      <div className="grid grid-cols-3 gap-2">
        {termOptions.map((opt) => {
          const active = selectedTerm === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setSelectedTerm(opt.id);
                setAttendDays(0);
                setMissDays(0);
              }}
              className={cn(
                "rounded-2xl border p-3 text-left transition-all",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-surface text-foreground hover:border-primary/40",
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold">{opt.label}</span>
                <span
                  className={cn(
                    "font-display text-sm font-extrabold",
                    active
                      ? "text-brand-gold"
                      : opt.pct >= targetPct
                        ? "text-status-present"
                        : "text-status-absent",
                  )}
                >
                  {opt.pct}%
                </span>
              </div>
              <p className={cn("mt-0.5 text-[11px]", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                {opt.period}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Left Column: Ring + Threshold Planner */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
            <AttendanceRing
              percentage={activeSummary.percentage}
              present={activeSummary.present}
              absent={activeSummary.absent}
              leave={activeSummary.leave}
              subtitle={`${selectedTerm} (${activeSummary.daysCount} days)`}
              tone={ringTone}
            />
            <p className="text-center text-xs text-muted-foreground">
              {activeSummary.present} of {activeSummary.totalSessions} AM/PM sessions attended
            </p>
          </div>

          {/* Threshold Planner */}
          <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-kpi-lavender text-primary">
                  <Target className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="font-display text-sm font-bold">Threshold Planner</h3>
                  <p className="text-[11px] text-muted-foreground">{selectedTerm} Eligibility Target</p>
                </div>
              </div>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-primary">
                Target {targetPct}%
              </span>
            </div>

            {/* Target Presets & Fine Stepper */}
            <div className="space-y-2">
              <div className="grid grid-cols-4 gap-1.5">
                {[75, 80, 85, 90].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTargetPct(preset)}
                    className={cn(
                      "min-h-9 rounded-xl border text-xs font-bold transition-colors",
                      targetPct === preset
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:bg-accent",
                    )}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-3 py-1.5">
                <span className="text-xs font-medium text-muted-foreground">Custom threshold</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease threshold"
                    onClick={() => setTargetPct((v) => Math.max(50, v - 1))}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-surface text-foreground"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-10 text-center font-display text-sm font-bold">{targetPct}%</span>
                  <button
                    type="button"
                    aria-label="Increase threshold"
                    onClick={() => setTargetPct((v) => Math.min(95, v + 1))}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-surface text-foreground"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Progress Bar with Target Marker */}
            <div className="space-y-1.5">
              <div className="relative h-3 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-300",
                    plan.isOnTrack ? "bg-status-present" : "bg-status-absent",
                  )}
                  style={{ width: `${Math.min(100, activeSummary.exactPct)}%` }}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-y-0 w-0.5 bg-foreground"
                  style={{ left: `${targetPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-medium text-muted-foreground">
                <span>Current: {activeSummary.exactPct}%</span>
                <span>Target: {targetPct}%</span>
              </div>
            </div>

            {/* Recommendation Callout */}
            {plan.isOnTrack ? (
              <div className="rounded-xl border border-status-present/30 bg-kpi-mint/70 p-3 space-y-1">
                <p className="flex items-center gap-1.5 text-xs font-bold text-status-present">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  On Track ({activeSummary.exactPct}% ≥ {targetPct}%)
                </p>
                <p className="text-xs text-foreground">
                  Safe buffer:{" "}
                  <span className="font-bold">
                    {plan.safeMissSessions} session{plan.safeMissSessions === 1 ? "" : "s"}
                  </span>{" "}
                  ({plan.safeMissDays} full day{plan.safeMissDays === 1 ? "" : "s"}) can be missed while staying at or above{" "}
                  {targetPct}%.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-status-absent/30 bg-destructive/10 p-3 space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-bold text-status-absent">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Below Threshold ({activeSummary.exactPct}% &lt; {targetPct}%)
                </p>
                {plan.sessionsNeeded !== null && plan.daysNeeded !== null ? (
                  <>
                    <p className="text-xs text-foreground">
                      Attend{" "}
                      <span className="font-bold">
                        {plan.sessionsNeeded} consecutive AM/PM session{plan.sessionsNeeded === 1 ? "" : "s"}
                      </span>{" "}
                      ({plan.daysNeeded} school day{plan.daysNeeded === 1 ? "" : "s"}) without missing to attain{" "}
                      <span className="font-bold">{targetPct}%</span>.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setAttendDays(plan.daysNeeded ?? 0);
                        setMissDays(0);
                      }}
                      className="h-8 w-full rounded-lg bg-surface text-xs font-semibold"
                    >
                      Simulate +{plan.daysNeeded} School Day{plan.daysNeeded === 1 ? "" : "s"}
                    </Button>
                  </>
                ) : (
                  <p className="text-xs text-foreground">
                    100% cannot be reached once sessions are missed. Lower target below 100%.
                  </p>
                )}
              </div>
            )}

            {/* Interactive What-If Upcoming Days Simulator */}
            <div className="space-y-2.5 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-foreground">What-If Day Simulator</p>
                {(attendDays > 0 || missDays > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAttendDays(0);
                      setMissDays(0);
                    }}
                    className="text-[11px] font-semibold text-primary hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-border bg-background p-2.5">
                  <p className="text-[11px] font-medium text-muted-foreground">Attend (days)</p>
                  <div className="mt-1.5 flex items-center justify-between">
                    <button
                      type="button"
                      aria-label="Decrease planned attend days"
                      onClick={() => setAttendDays((d) => Math.max(0, d - 1))}
                      className="grid h-8 w-8 place-items-center rounded-lg bg-secondary text-foreground"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-display text-sm font-bold">{attendDays}</span>
                    <button
                      type="button"
                      aria-label="Increase planned attend days"
                      onClick={() => setAttendDays((d) => d + 1)}
                      className="grid h-8 w-8 place-items-center rounded-lg bg-secondary text-foreground"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-background p-2.5">
                  <p className="text-[11px] font-medium text-muted-foreground">Leave / Miss</p>
                  <div className="mt-1.5 flex items-center justify-between">
                    <button
                      type="button"
                      aria-label="Decrease planned leave days"
                      onClick={() => setMissDays((d) => Math.max(0, d - 1))}
                      className="grid h-8 w-8 place-items-center rounded-lg bg-secondary text-foreground"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-display text-sm font-bold">{missDays}</span>
                    <button
                      type="button"
                      aria-label="Increase planned leave days"
                      onClick={() => setMissDays((d) => d + 1)}
                      className="grid h-8 w-8 place-items-center rounded-lg bg-secondary text-foreground"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div
                className={cn(
                  "flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold",
                  projection.meetsTarget
                    ? "bg-kpi-mint text-status-present"
                    : "bg-kpi-peach text-status-leave",
                )}
              >
                <span>
                  Projected ({projection.nextPresent}/{projection.nextTotal})
                </span>
                <span className="font-display text-sm font-extrabold">
                  {projection.projectedPct}% • {projection.meetsTarget ? "Eligible" : `Short of ${targetPct}%`}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Term Attendance Log */}
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold">{selectedTerm} Attendance Log</h3>
              <p className="text-xs text-muted-foreground">Twice-daily Morning (AM) &amp; Afternoon (PM)</p>
            </div>
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-primary">
              {activeRecords.length} Days
            </span>
          </div>
          <div className="divide-y divide-border">
            {activeRecords.map((rec) => (
              <div key={rec.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground">{rec.date}</span>
                  {selectedTerm === "Overall" && (
                    <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-primary">
                      {rec.term === "Term 1" ? "T1" : "T2"}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize", badgeClass(rec.am))}>
                    AM: {rec.am}
                  </span>
                  <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize", badgeClass(rec.pm))}>
                    PM: {rec.pm}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function StudentFeesView({ student }: { student: StudentProfile }) {
  const { receipts, payFee, resetStudentFeeDue } = useErp();
  const [mode, setMode] = useState<FeeReceipt["mode"]>("UPI");
  const [activeReceipt, setActiveReceipt] = useState<FeeReceipt | null>(null);

  const termBreakdown = calculateTermFeeBreakdown(student.feePaid, student.feePending);
  const hasPending = student.feePending > 0;
  const presets = getFeeInstallmentPresets(student.feePaid, student.feePending);
  const defaultPreset = presets[0];

  const [selectedPlan, setSelectedPlan] = useState<string>(
    defaultPreset?.id ?? (hasPending ? "full" : "advance"),
  );
  const [amountInput, setAmountInput] = useState<string>(
    String(defaultPreset?.amount ?? (hasPending ? student.feePending : 5000)),
  );
  const [amountError, setAmountError] = useState("");

  useEffect(() => {
    const nextPresets = getFeeInstallmentPresets(student.feePaid, student.feePending);
    const first = nextPresets[0];
    setSelectedPlan(first?.id ?? (student.feePending > 0 ? "full" : "advance"));
    setAmountInput(
      String(first?.amount ?? (student.feePending > 0 ? student.feePending : 5000)),
    );
    setAmountError("");
  }, [student.id, student.feePaid, student.feePending]);

  const studentReceipts = receipts.filter((r) => r.studentId === student.id);
  const maxAllowed = hasPending ? student.feePending : 50000;
  const validation = validateFeeAmount(amountInput, maxAllowed);
  const payNowAmount = validation.valid ? validation.amount : 0;
  const remainingLater = hasPending ? Math.max(0, student.feePending - payNowAmount) : 0;

  const handleSelectPreset = (presetId: string, presetAmount: number) => {
    setSelectedPlan(presetId);
    setAmountInput(String(presetAmount));
    setAmountError("");
  };

  const handlePay = () => {
    if (!validation.valid) {
      setAmountError(validation.error);
      return;
    }
    const matchedPreset = presets.find(
      (p) => p.id === selectedPlan && p.amount === validation.amount,
    );
    const receiptTitle = !hasPending
      ? "Next Term / Advance Fee Deposit"
      : matchedPreset?.receiptTitle ??
        (validation.amount < student.feePending
          ? "Part Fee Installment"
          : "Full Pending Fee Clearance");

    const created = payFee(student.id, validation.amount, mode, receiptTitle);
    setActiveReceipt(created);
    toast.success(
      `Payment of ${formatINR(created.amount)} successful! Receipt ${created.receiptNo} generated.`,
    );
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-border bg-surface p-5 space-y-4">
        <div className="rounded-xl bg-primary p-4 text-primary-foreground">
          <p className="text-xs text-primary-foreground/75">Annual Total Fee (AY 2026–27)</p>
          <p className="mt-1 font-display text-2xl font-bold">{formatINR(termBreakdown.totalAnnual)}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-primary-foreground/12 px-3 py-2">
              <span className="text-primary-foreground/75">Paid</span>
              <p className="font-bold">{formatINR(student.feePaid)}</p>
            </div>
            <div className="rounded-lg bg-brand-gold/20 px-3 py-2">
              <span className="text-primary-foreground/90">Pending</span>
              <p className="font-bold text-brand-gold">{formatINR(student.feePending)}</p>
            </div>
          </div>
        </div>

        {/* First Term Half vs Second Term Half Split */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] font-bold text-muted-foreground">1st Term Half</p>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                  termBreakdown.firstTermPending === 0
                    ? "bg-kpi-mint text-status-present"
                    : "bg-amber-100 text-amber-800",
                )}
              >
                {termBreakdown.firstTermPending === 0 ? "Paid" : "Due"}
              </span>
            </div>
            <p className="mt-1 font-display text-sm font-bold">
              {formatINR(termBreakdown.firstTermTotal)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {termBreakdown.firstTermPending === 0
                ? "50% cleared"
                : `${formatINR(termBreakdown.firstTermPending)} left`}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background p-3">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] font-bold text-muted-foreground">2nd Term Half</p>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                  termBreakdown.secondTermPending === 0
                    ? "bg-kpi-mint text-status-present"
                    : "bg-kpi-sky text-primary",
                )}
              >
                {termBreakdown.secondTermPending === 0 ? "Paid" : "Later / Due"}
              </span>
            </div>
            <p className="mt-1 font-display text-sm font-bold">
              {formatINR(termBreakdown.secondTermTotal)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {termBreakdown.secondTermPending === 0
                ? "50% cleared"
                : `${formatINR(termBreakdown.secondTermPending)} left`}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="font-display text-sm font-bold">Fee Breakdown</h4>
          {FEE_STRUCTURE.map((f) => (
            <div key={f.label} className="flex justify-between text-sm">
              <span className="text-muted-foreground">{f.label}</span>
              <span className="font-semibold">{formatINR(f.amount)}</span>
            </div>
          ))}
        </div>

        <div className="space-y-3 border-t border-border pt-3">
          {!hasPending && (
            <div className="space-y-2 rounded-xl bg-kpi-mint p-3 text-xs text-status-present">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>All fees cleared for this academic year!</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-foreground">
                  Want to pay by term split?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    resetStudentFeeDue(student.id, 25000);
                    toast.info("Restored ₹25,000 2nd Term balance for installment demo");
                  }}
                  className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-primary shadow-2xs hover:bg-slate-50"
                >
                  Open ₹25,000 Term Due
                </button>
              </div>
            </div>
          )}

          {hasPending ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-foreground">Select Installment Plan</p>
                <span className="text-[11px] font-medium text-muted-foreground">
                  Max {formatINR(student.feePending)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {presets.map((preset) => {
                  const active = selectedPlan === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectPreset(preset.id, preset.amount)}
                      className={cn(
                        "flex min-h-14 flex-col justify-between rounded-xl border p-2.5 text-left transition",
                        active
                          ? "border-primary bg-primary/5 ring-2 ring-primary/25"
                          : "border-border bg-background hover:bg-muted/60",
                      )}
                    >
                      <span className="text-xs font-bold text-foreground">{preset.label}</span>
                      <span className="font-display text-sm font-extrabold text-primary">
                        {formatINR(preset.amount)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">{preset.sublabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-bold text-foreground">
                Next Term / Advance Installment
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "adv-half", label: "Next Term Half", sublabel: "Advance 50%", amount: 12500 },
                  { id: "adv-part", label: "Advance Deposit", sublabel: "Flexible credit", amount: 5000 },
                ].map((opt) => {
                  const active = selectedPlan === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectPreset(opt.id, opt.amount)}
                      className={cn(
                        "flex min-h-14 flex-col justify-between rounded-xl border p-2.5 text-left transition",
                        active
                          ? "border-primary bg-primary/5 ring-2 ring-primary/25"
                          : "border-border bg-background hover:bg-muted/60",
                      )}
                    >
                      <span className="text-xs font-bold text-foreground">{opt.label}</span>
                      <span className="font-display text-sm font-extrabold text-primary">
                        {formatINR(opt.amount)}
                      </span>
                      <span className="text-[10px] text-muted-foreground">{opt.sublabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="student-fee-amount" className="text-xs font-bold text-foreground">
                Editable Amount to Pay (₹)
              </Label>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                <Pencil className="h-3 w-3" /> Tap to edit
              </span>
            </div>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-display text-sm font-bold text-muted-foreground">
                ₹
              </span>
              <Input
                id="student-fee-amount"
                type="text"
                inputMode="numeric"
                value={amountInput}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/[^0-9]/g, "");
                  setSelectedPlan("custom");
                  setAmountInput(digitsOnly);
                  if (amountError) setAmountError("");
                }}
                placeholder="Enter amount"
                className="h-11 pl-7 font-display text-base font-bold"
              />
            </div>
            {amountError ? (
              <p className="text-xs font-semibold text-destructive">{amountError}</p>
            ) : hasPending ? (
              <p className="rounded-lg bg-secondary/70 px-3 py-1.5 text-[11px] font-medium text-foreground">
                Paying now: <span className="font-bold text-primary">{formatINR(payNowAmount)}</span>{" "}
                &bull; Remaining balance later:{" "}
                <span className="font-bold">{formatINR(remainingLater)}</span>
              </p>
            ) : (
              <p className="rounded-lg bg-secondary/70 px-3 py-1.5 text-[11px] font-medium text-foreground">
                Advance fee amount:{" "}
                <span className="font-bold text-primary">{formatINR(payNowAmount)}</span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(["UPI", "Card", "Net Banking"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  "min-h-10 rounded-lg border py-2 text-xs font-semibold",
                  mode === m ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background",
                )}
              >
                {m}
              </button>
            ))}
          </div>
          <Button
            type="button"
            disabled={!validation.valid}
            onClick={handlePay}
            className="h-11 w-full rounded-xl bg-brand-gold text-brand-gold-foreground hover:bg-brand-gold/90 font-bold"
          >
            <CreditCard className="mr-2 h-4 w-4" />{" "}
            {hasPending ? `Pay ${formatINR(payNowAmount)} Now` : `Pay Advance ${formatINR(payNowAmount)}`}
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
        <h3 className="font-display text-base font-bold">Payment History & Online Receipts</h3>
        {activeReceipt && (
          <div className="rounded-xl border-2 border-status-present/40 bg-kpi-mint/60 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-status-present">
                <Receipt className="h-4 w-4" /> Receipt #{activeReceipt.receiptNo}
              </span>
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Download className="mr-1.5 h-3.5 w-3.5" /> Print
              </Button>
            </div>
            <p className="text-sm font-semibold">{activeReceipt.title} — {formatINR(activeReceipt.amount)}</p>
            <p className="text-xs text-muted-foreground">Paid via {activeReceipt.mode} on {activeReceipt.date}</p>
          </div>
        )}
        <div className="space-y-2">
          {studentReceipts.map((r) => (
            <div key={r.id} className="flex items-center justify-between rounded-xl border border-border p-3">
              <div>
                <p className="text-sm font-semibold">{r.title}</p>
                <p className="text-xs text-muted-foreground">{r.receiptNo} • {r.date} • {r.mode}</p>
              </div>
              <div className="text-right">
                <p className="font-display text-sm font-bold text-status-present">{formatINR(r.amount)}</p>
                <button
                  type="button"
                  onClick={() => setActiveReceipt(r)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <FileText className="h-3 w-3" /> Receipt
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}