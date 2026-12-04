import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeftRight,
  CalendarClock,
  CheckCircle2,
  Plus,
  RefreshCw,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { getLocalTodayIso } from "@/lib/erp-seed";
import type { SubstitutionRecord } from "@/lib/erp-services-data";
import { useErp } from "@/lib/erp-store";
import type { TimetableSlot } from "@/lib/erp-types";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const CUSTOM_COVER_VALUE = "__custom__";
const PERIOD_DAYS: TimetableSlot["day"][] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function FacultySubstitutionView() {
  const {
    hydrated,
    facultyAccess,
    staff,
    students,
    timetable,
    substitutions: rawSubstitutions,
    addTimetableSlot,
    generateTeacherTimetable,
    createSubstitution,
    updateSubstitution,
  } = useErp();

  const substitutions = useMemo(
    () => (Array.isArray(rawSubstitutions) ? rawSubstitutions : []),
    [rawSubstitutions],
  );

  const teachingStaff = useMemo(() => staff.filter((s) => s.category === "Teaching"), [staff]);

  const colleagueTeachers = useMemo(
    () => teachingStaff.filter((s) => s.name !== facultyAccess.facultyName),
    [facultyAccess.facultyName, teachingStaff],
  );

  const mySlots = useMemo(() => {
    const mine = timetable.filter(
      (s) => s.teacher.toLowerCase() === facultyAccess.facultyName.toLowerCase(),
    );
    return mine.length > 0 ? mine : timetable;
  }, [facultyAccess.facultyName, timetable]);

  const autoSeededForRef = useRef<string>("");
  useEffect(() => {
    if (!hydrated) return;
    const name = facultyAccess.facultyName.trim();
    if (!name || mySlots.length > 0 || autoSeededForRef.current === name) return;
    const hasTeacher = staff.some((s) => s.name.toLowerCase() === name.toLowerCase());
    if (!hasTeacher) return;
    const created = generateTeacherTimetable(name);
    if (created.length > 0) {
      autoSeededForRef.current = name;
    }
  }, [facultyAccess.facultyName, generateTeacherTimetable, hydrated, mySlots.length, staff]);

  const [subDate, setSubDate] = useState<string>(getLocalTodayIso());
  const [mode, setMode] = useState<SubstitutionRecord["mode"]>("Substitute");
  const [selectedSlotId, setSelectedSlotId] = useState<string>(mySlots[0]?.id ?? "");
  const [substituteTeacher, setSubstituteTeacher] = useState<string>(
    colleagueTeachers.find((s) => s.status === "Present")?.name ??
      colleagueTeachers[0]?.name ??
      CUSTOM_COVER_VALUE,
  );
  const [customCoverTeacher, setCustomCoverTeacher] = useState<string>("");
  const [exchangeSlotId, setExchangeSlotId] = useState<string>("");
  const [reason, setReason] = useState<string>("");

  const [showAddPeriod, setShowAddPeriod] = useState(false);
  const [newPeriodDay, setNewPeriodDay] = useState<TimetableSlot["day"]>("Mon");
  const [newPeriodTime, setNewPeriodTime] = useState("09:00 – 09:50 AM");
  const [newPeriodClass, setNewPeriodClass] = useState(
    facultyAccess.classTeacherOf ?? students[0]?.className ?? "Class X - A",
  );
  const [newPeriodSubject, setNewPeriodSubject] = useState(
    facultyAccess.teachingSubjects[0] ?? "Mathematics",
  );
  const [newPeriodRoom, setNewPeriodRoom] = useState("Room 201");

  // Concerned faculty visibility filter
  const [concernedViewTeacher, setConcernedViewTeacher] = useState<string>("ALL");

  const effectiveSlotId = mySlots.find((s) => s.id === selectedSlotId)?.id ?? mySlots[0]?.id ?? "";

  const isCustomCover =
    colleagueTeachers.length === 0 || substituteTeacher === CUSTOM_COVER_VALUE;
  const selectedColleague =
    colleagueTeachers.find((s) => s.name === substituteTeacher)?.name ??
    colleagueTeachers[0]?.name ??
    "";
  const resolvedCoverTeacher = isCustomCover ? customCoverTeacher.trim() : selectedColleague;

  const exchangeCandidates = useMemo(
    () => timetable.filter((s) => s.teacher === resolvedCoverTeacher),
    [resolvedCoverTeacher, timetable],
  );

  const effectiveExchangeSlotId =
    exchangeCandidates.find((s) => s.id === exchangeSlotId)?.id ?? exchangeCandidates[0]?.id ?? "";

  const visibleSubstitutions = useMemo(() => {
    if (concernedViewTeacher === "ALL") return substitutions;
    return substitutions.filter(
      (sub) =>
        sub.originalTeacher === concernedViewTeacher ||
        sub.substituteTeacher === concernedViewTeacher,
    );
  }, [concernedViewTeacher, substitutions]);

  const handleAddPeriod = () => {
    if (!newPeriodTime.trim() || !newPeriodClass.trim() || !newPeriodSubject.trim()) {
      toast.error("Please fill Day, Time, Class, and Subject for the period.");
      return;
    }
    const created = addTimetableSlot({
      day: newPeriodDay,
      time: newPeriodTime.trim(),
      className: newPeriodClass.trim(),
      subject: newPeriodSubject.trim(),
      room: newPeriodRoom.trim() || "Room 201",
      teacher: facultyAccess.facultyName || "Subject Teacher",
      tone: "sky",
    });
    setSelectedSlotId(created.id);
    setShowAddPeriod(false);
    toast.success(`Added period: ${created.day} ${created.time} • ${created.className}`);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveSlotId) {
      toast.error("Please add or select a scheduled period.");
      return;
    }
    if (!resolvedCoverTeacher) {
      toast.error("Please choose or enter a covering faculty name.");
      return;
    }
    if (!reason.trim()) {
      toast.error("Please enter a reason for substitution or exchange.");
      return;
    }

    createSubstitution({
      date: subDate,
      slotId: effectiveSlotId,
      substituteTeacher: resolvedCoverTeacher,
      mode,
      ...(mode === "Period Exchange" && effectiveExchangeSlotId
        ? { exchangeSlotId: effectiveExchangeSlotId }
        : {}),
      reason: reason.trim(),
    });
    setReason("");
    setCustomCoverTeacher("");
    toast.success(
      mode === "Period Exchange"
        ? `Period exchange updated and visible to ${resolvedCoverTeacher}`
        : `Substitution scheduled with ${resolvedCoverTeacher}`,
    );
  };

  return (
    <div className="space-y-4 min-w-0">
      {/* Header & Teacher Availability Strip */}
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <ArrowLeftRight className="h-5 w-5 text-primary" /> Substitution Management
            </h2>
            <p className="text-xs text-muted-foreground">
              Assign class coverage or exchange scheduled periods with available faculty members.
            </p>
          </div>
          <span className="rounded-full bg-kpi-sky px-3 py-1 text-[11px] font-bold text-primary">
            {substitutions.filter((s) => s.status !== "Cancelled").length} Active Updates
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {teachingStaff.map((t) => (
            <span
              key={t.id}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                t.status === "Present"
                  ? "bg-kpi-mint text-status-present"
                  : "bg-kpi-peach text-brand-gold",
              )}
            >
              <Users className="h-3 w-3" />
              {t.name} ({t.subject}) — {t.status === "Present" ? "Available" : "On Leave"}
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)]">
        {/* Left: Request / Exchange Period Form */}
        <form
          onSubmit={handleSubmit}
          className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3"
        >
          <h3 className="font-display text-base font-bold flex items-center gap-1.5">
            <CalendarClock className="h-4 w-4 text-primary" /> Assign Cover or Exchange Period
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="sub-date" className="mb-1 block text-xs font-semibold">
                Substitution Date
              </label>
              <Input
                id="sub-date"
                aria-label="Substitution Date"
                type="date"
                value={subDate}
                onChange={(e) => setSubDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="sub-mode" className="mb-1 block text-xs font-semibold">
                Action Type
              </label>
              <select
                id="sub-mode"
                aria-label="Substitution Mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as SubstitutionRecord["mode"])}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
              >
                <option value="Substitute">Assign Substitute</option>
                <option value="Period Exchange">Exchange Period</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="sub-slot" className="block text-xs font-semibold">
                My Scheduled Period
              </label>
              <div className="flex items-center gap-2.5">
                {mySlots.length === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const created = generateTeacherTimetable(facultyAccess.facultyName);
                      if (created[0]) {
                        setSelectedSlotId(created[0].id);
                        toast.success(`Generated ${created.length} weekly scheduled periods`);
                      } else {
                        setShowAddPeriod(true);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-kpi-sky px-2 py-0.5 text-[11px] font-bold text-primary hover:bg-kpi-sky/80"
                  >
                    Generate Weekly Periods
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowAddPeriod((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                >
                  <Plus className="h-3 w-3" />
                  {showAddPeriod ? "Close" : "Add Period"}
                </button>
              </div>
            </div>
            <select
              id="sub-slot"
              aria-label="Select my scheduled period"
              value={effectiveSlotId}
              onChange={(e) => setSelectedSlotId(e.target.value)}
              className="flex h-10 w-full rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
            >
              {mySlots.length === 0 ? (
                <option value="">No periods scheduled yet — click Add Period</option>
              ) : (
                mySlots.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {slot.day} {slot.time} • {slot.className} ({slot.subject})
                  </option>
                ))
              )}
            </select>

            {showAddPeriod && (
              <div className="rounded-xl border border-border bg-secondary/35 p-3 space-y-2">
                <p className="text-[11px] font-bold text-foreground">Quick-Add Scheduled Period</p>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="New period day"
                    value={newPeriodDay}
                    onChange={(e) => setNewPeriodDay(e.target.value as TimetableSlot["day"])}
                    className="h-9 rounded-lg border border-input bg-background px-2 text-xs font-semibold"
                  >
                    {PERIOD_DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <Input
                    aria-label="New period time"
                    value={newPeriodTime}
                    onChange={(e) => setNewPeriodTime(e.target.value)}
                    placeholder="09:00 – 09:50 AM"
                    className="h-9 text-xs"
                  />
                  <Input
                    aria-label="New period class"
                    value={newPeriodClass}
                    onChange={(e) => setNewPeriodClass(e.target.value)}
                    placeholder="Class X - A"
                    className="h-9 text-xs"
                  />
                  <Input
                    aria-label="New period subject"
                    value={newPeriodSubject}
                    onChange={(e) => setNewPeriodSubject(e.target.value)}
                    placeholder="Mathematics"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    aria-label="New period room"
                    value={newPeriodRoom}
                    onChange={(e) => setNewPeriodRoom(e.target.value)}
                    placeholder="Room 201"
                    className="h-9 flex-1 text-xs"
                  />
                  <Button type="button" size="sm" onClick={handleAddPeriod}>
                    Save Period
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="sub-teacher" className="block text-xs font-semibold">
              {mode === "Period Exchange" ? "Exchange With Faculty" : "Covering Faculty"}
            </label>
            {colleagueTeachers.length > 0 && (
              <select
                id="sub-teacher"
                aria-label="Select covering faculty"
                value={colleagueTeachers.some((t) => t.name === substituteTeacher) ? substituteTeacher : CUSTOM_COVER_VALUE}
                onChange={(e) => setSubstituteTeacher(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
              >
                {colleagueTeachers.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name} — {t.subject} ({t.status === "Present" ? "Available" : "On Leave"})
                  </option>
                ))}
                <option value={CUSTOM_COVER_VALUE}>Other / Custom Covering Teacher...</option>
              </select>
            )}
            {isCustomCover && (
              <Input
                id={colleagueTeachers.length === 0 ? "sub-teacher" : undefined}
                aria-label="Enter covering faculty name"
                value={customCoverTeacher}
                onChange={(e) => setCustomCoverTeacher(e.target.value)}
                placeholder="Enter colleague or substitute faculty name"
              />
            )}
          </div>

          {mode === "Period Exchange" && (
            <div>
              <label htmlFor="sub-exchange-slot" className="mb-1 block text-xs font-semibold">
                {resolvedCoverTeacher || "Colleague"}&apos;s Period to Swap
              </label>
              <select
                id="sub-exchange-slot"
                aria-label="Select exchange period"
                value={effectiveExchangeSlotId}
                onChange={(e) => setExchangeSlotId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
              >
                {exchangeCandidates.length === 0 ? (
                  <option value="">
                    Optional — no pre-listed periods for {resolvedCoverTeacher || "this faculty"}
                  </option>
                ) : (
                  exchangeCandidates.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.day} {slot.time} • {slot.className} ({slot.subject})
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="sub-reason" className="mb-1 block text-xs font-semibold">
              Reason / Handover Instructions
            </label>
            <Input
              id="sub-reason"
              aria-label="Substitution Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Unavailable for seminar; assign Worksheet 4"
              required
            />
          </div>

          <Button type="submit" className="w-full rounded-xl">
            <RefreshCw className="mr-1.5 h-4 w-4" /> Update Substitution Schedule
          </Button>
        </form>

        {/* Right: Updated Substitution Schedule Visible to Concerned Faculty */}
        <div className="min-w-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold">
                Updated Substitution Schedule ({visibleSubstitutions.length})
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Synced directly to both original &amp; covering/exchanging faculty members.
              </p>
            </div>
            <select
              aria-label="Filter schedule by concerned faculty"
              value={concernedViewTeacher}
              onChange={(e) => setConcernedViewTeacher(e.target.value)}
              className="h-9 rounded-xl border border-input bg-background px-2.5 text-xs font-semibold"
            >
              <option value="ALL">All Concerned Faculty</option>
              {teachingStaff.map((t) => (
                <option key={t.id} value={t.name}>
                  View as: {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            {visibleSubstitutions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-muted-foreground">
                No substitutions scheduled for the selected faculty filter.
              </div>
            ) : (
              visibleSubstitutions.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-xl border border-border bg-background/60 p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-kpi-sky px-2 py-0.5 text-[10px] font-bold text-primary">
                          {sub.mode}
                        </span>
                        <span className="text-xs font-bold">
                          {sub.date} ({sub.day}) • {sub.time}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold">
                        {sub.className} • {sub.subject} ({sub.room})
                      </p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                        sub.status === "Confirmed"
                          ? "bg-kpi-mint text-status-present"
                          : sub.status === "Cancelled"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-kpi-peach text-brand-gold",
                      )}
                    >
                      {sub.status}
                    </span>
                  </div>

                  <div className="rounded-lg bg-secondary/45 p-2 text-xs space-y-0.5">
                    <p>
                      <strong>Original:</strong> {sub.originalTeacher} → <strong>Covering:</strong>{" "}
                      {sub.substituteTeacher}
                    </p>
                    {sub.exchangeSummary && (
                      <p className="text-[11px] font-medium text-primary">{sub.exchangeSummary}</p>
                    )}
                    <p className="text-[11px] text-muted-foreground">Reason: {sub.reason}</p>
                  </div>

                  {sub.status !== "Cancelled" && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {sub.status === "Pending Ack" && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            updateSubstitution(sub.id, { status: "Confirmed" });
                            toast.success("Substitution acknowledged and confirmed");
                          }}
                        >
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Confirm Cover
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="text-destructive"
                        onClick={() => {
                          updateSubstitution(sub.id, { status: "Cancelled" });
                          toast.info("Cancelled substitution entry");
                        }}
                      >
                        <XCircle className="mr-1 h-3.5 w-3.5" /> Cancel
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
