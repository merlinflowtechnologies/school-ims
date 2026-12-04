import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Eye, EyeOff, GraduationCap, Lock, Plus, RotateCcw, Users } from "lucide-react";
import { toast } from "sonner";
import { SCHOOL_TENANTS } from "@/lib/erp-seed";
import { findSchoolByCode, useErp } from "@/lib/erp-store";
import { ALL_ACADEMIC_SUBJECTS } from "@/lib/faculty-access";
import {
  getPortalRouteForRole,
  isPortalRoleEnabled,
  normalizeActivePortalRole,
  type ActivePortalRole,
} from "@/lib/portal-routing";
import { SchoolCrest } from "@/components/SchoolCrest";
import { SplashScreen } from "@/components/SplashScreen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MERLINFLOW – White-Label School ERP Login" },
      { name: "description", content: "Sign in with your School Code to access Student or Teacher portals." },
      { property: "og:title", content: "MERLINFLOW – White-Label School ERP Login" },
      { property: "og:description", content: "One multi-tenant School ERP for K-10 schools with dynamic school branding." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginPage,
});

const ROLES: { id: ActivePortalRole; label: string; desc: string; icon: typeof GraduationCap }[] = [
  { id: "student", label: "Student", desc: "Attendance, Results & Diary", icon: GraduationCap },
  { id: "faculty", label: "Teacher", desc: "AM/PM Attendance & Marks", icon: Users },
];

const CLASS_OPTIONS = [
  "Class VI - B",
  "Class VII - A",
  "Class VIII - A",
  "Class IX - B",
  "Class X - A",
  "Class X - B",
] as const;

function LoginPage() {
  const {
    students,
    staff,
    createStudentProfile,
    createTeacherProfile,
    loginWithProfile,
    clearAllData,
    session,
    hydrated,
  } = useErp();
  const navigate = useNavigate();
  const [showSplash, setShowSplash] = useState(true);
  const [schoolCode, setSchoolCode] = useState("MERLIN01");
  const [role, setRole] = useState<ActivePortalRole>("student");
  const [creatingNew, setCreatingNew] = useState(false);

  // Selected profile IDs when profiles already exist
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");

  // Fresh student creation form state
  const [studentName, setStudentName] = useState("");
  const [studentClass, setStudentClass] = useState<string>("Class X - A");
  const [studentRoll, setStudentRoll] = useState("");
  const [studentPhone, setStudentPhone] = useState("");

  // Fresh teacher creation form state
  const [teacherName, setTeacherName] = useState("");
  const [teacherSubject, setTeacherSubject] = useState<string>(ALL_ACADEMIC_SUBJECTS[0] ?? "Mathematics");
  const [isClassTeacher, setIsClassTeacher] = useState(true);
  const [teacherClass, setTeacherClass] = useState<string>("Class X - A");

  const [password, setPassword] = useState("merlin123");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const matchedSchool = findSchoolByCode(schoolCode);

  useEffect(() => {
    if (!showSplash) return;
    const timer = window.setTimeout(() => setShowSplash(false), 2200);
    return () => window.clearTimeout(timer);
  }, [showSplash]);

  useEffect(() => {
    if (matchedSchool) {
      document.documentElement.setAttribute("data-school-theme", matchedSchool.theme);
    }
  }, [matchedSchool]);

  useEffect(() => {
    if (!hydrated || !session || !isPortalRoleEnabled(session.role)) return;
    if (session.role === "student" && students.length === 0) return;
    if (session.role === "faculty" && staff.length === 0) return;
    navigate({ to: getPortalRouteForRole(session.role) });
  }, [hydrated, session, students.length, staff.length, navigate]);

  const activeProfiles = role === "student" ? students : staff;
  const effectiveStudentId =
    students.find((s) => s.id === selectedStudentId)?.id ?? students[0]?.id ?? "";
  const effectiveTeacherId =
    staff.find((s) => s.id === selectedTeacherId)?.id ?? staff[0]?.id ?? "";
  const showCreateForm = creatingNew || activeProfiles.length === 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const found = findSchoolByCode(schoolCode);
    if (!found) {
      setError("Invalid School Code. Try MERLIN01, OAK02, or SUN03.");
      return;
    }
    if (password.trim().length < 4) {
      setError("Please enter a valid password (at least 4 characters).");
      return;
    }

    const targetRole = normalizeActivePortalRole(role);

    if (showCreateForm) {
      if (targetRole === "student") {
        if (studentName.trim().length < 2) {
          setError("Please enter the Student's full name.");
          return;
        }
        const parsedRoll = Number(studentRoll);
        const created = createStudentProfile({
          name: studentName.trim(),
          className: studentClass,
          ...(Number.isFinite(parsedRoll) && parsedRoll > 0 ? { rollNo: parsedRoll } : {}),
          ...(studentPhone.trim() ? { parentPhone: studentPhone.trim() } : {}),
        });
        setSelectedStudentId(created.id);
        setCreatingNew(false);
        setStudentName("");
        setStudentRoll("");
        setStudentPhone("");
        loginWithProfile({ schoolCode: found.code, role: "student", profileId: created.id });
        toast.success(`Created student profile ${created.name} & signed in`);
        navigate({ to: "/student" });
        return;
      }

      if (teacherName.trim().length < 2) {
        setError("Please enter the Teacher's full name.");
        return;
      }
      const created = createTeacherProfile({
        name: teacherName.trim(),
        teachingSubjects: [teacherSubject],
        isClassTeacher,
        ...(isClassTeacher ? { classTeacherOf: teacherClass } : {}),
      });
      setSelectedTeacherId(created.id);
      setCreatingNew(false);
      setTeacherName("");
      loginWithProfile({ schoolCode: found.code, role: "faculty", profileId: created.id });
      toast.success(`Created teacher profile ${created.name} & signed in`);
      navigate({ to: "/faculty" });
      return;
    }

    const profileId = targetRole === "student" ? effectiveStudentId : effectiveTeacherId;
    if (!profileId) {
      setError(`Create a ${targetRole === "student" ? "Student" : "Teacher"} profile first.`);
      return;
    }
    loginWithProfile({ schoolCode: found.code, role: targetRole, profileId });
    toast.success(`Signed in to ${found.name}`);
    navigate({ to: getPortalRouteForRole(targetRole) });
  };

  if (showSplash && !session) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-between bg-background px-4 py-8">
      <div />
      <div className="animate-fade-up w-full max-w-md space-y-6 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <SchoolCrest initials={matchedSchool?.shortName ?? "MF"} size="lg" />
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              {matchedSchool ? matchedSchool.name : "MERLINFLOW School IMS"}
            </h1>
            <p className="text-xs text-muted-foreground">
              Create or select a fresh Student / Teacher profile to test live workflows
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="school-code">School Code</Label>
            <Input
              id="school-code"
              value={schoolCode}
              onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
              placeholder="e.g. MERLIN01"
              className="h-11 font-semibold uppercase tracking-wider"
              autoComplete="organization"
            />
            <p
              aria-live="polite"
              className={cn(
                "text-xs font-medium",
                matchedSchool ? "text-status-present" : "text-muted-foreground",
              )}
            >
              {matchedSchool
                ? `Loaded: ${matchedSchool.name} (${matchedSchool.accentLabel})`
                : "Try MERLIN01, OAK02, or SUN03"}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>Select Portal</Label>
            <div className="grid grid-cols-2 gap-2">
              {ROLES.map((r) => {
                const Icon = r.icon;
                const active = role === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setRole(r.id);
                      setCreatingNew(false);
                      setError("");
                    }}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-xl border p-2.5 text-center transition-all",
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-background text-foreground hover:bg-accent",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="text-xs font-semibold">{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Profile Selection or Fresh Creation */}
          <div className="space-y-2.5 rounded-2xl border border-border bg-background/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-foreground">
                {showCreateForm
                  ? role === "student"
                    ? "Create Fresh Student Profile"
                    : "Create Fresh Teacher Profile"
                  : role === "student"
                    ? `Student Profiles (${students.length})`
                    : `Teacher Profiles (${staff.length})`}
              </span>
              {activeProfiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCreatingNew((v) => !v);
                    setError("");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2 py-1 text-[11px] font-bold text-primary hover:bg-secondary/80"
                >
                  {creatingNew ? (
                    "Use Saved Profile"
                  ) : (
                    <>
                      <Plus className="h-3 w-3" /> New Profile
                    </>
                  )}
                </button>
              )}
            </div>

            {showCreateForm ? (
              role === "student" ? (
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <Label htmlFor="new-student-name" className="text-xs">
                      Student Full Name
                    </Label>
                    <Input
                      id="new-student-name"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="e.g. Rahul Kumar"
                      className="h-10 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label htmlFor="new-student-class" className="text-xs">
                        Class
                      </Label>
                      <select
                        id="new-student-class"
                        value={studentClass}
                        onChange={(e) => setStudentClass(e.target.value)}
                        className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-xs font-semibold"
                      >
                        {CLASS_OPTIONS.map((cls) => (
                          <option key={cls} value={cls}>
                            {cls}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="new-student-roll" className="text-xs">
                        Roll No (optional)
                      </Label>
                      <Input
                        id="new-student-roll"
                        type="number"
                        min={1}
                        value={studentRoll}
                        onChange={(e) => setStudentRoll(e.target.value)}
                        placeholder={`e.g. ${students.filter((s) => s.className === studentClass).length + 1}`}
                        className="h-10 text-sm"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="new-student-phone" className="text-xs">
                      Parent Phone (optional)
                    </Label>
                    <Input
                      id="new-student-phone"
                      value={studentPhone}
                      onChange={(e) => setStudentPhone(e.target.value)}
                      placeholder="e.g. +91 98765 43210"
                      className="h-10 text-sm"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <Label htmlFor="new-teacher-name" className="text-xs">
                      Teacher Full Name
                    </Label>
                    <Input
                      id="new-teacher-name"
                      value={teacherName}
                      onChange={(e) => setTeacherName(e.target.value)}
                      placeholder="e.g. Priya Sharma"
                      className="h-10 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="new-teacher-subject" className="text-xs">
                      Teaching Subject
                    </Label>
                    <select
                      id="new-teacher-subject"
                      value={teacherSubject}
                      onChange={(e) => setTeacherSubject(e.target.value)}
                      className="h-10 w-full rounded-lg border border-input bg-background px-2.5 text-xs font-semibold"
                    >
                      {ALL_ACADEMIC_SUBJECTS.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isClassTeacher}
                        onChange={(e) => setIsClassTeacher(e.target.checked)}
                        className="h-4 w-4 rounded border-border accent-primary"
                      />
                      Class Teacher
                    </label>
                    {isClassTeacher && (
                      <select
                        aria-label="Class Teacher Of"
                        value={teacherClass}
                        onChange={(e) => setTeacherClass(e.target.value)}
                        className="h-9 rounded-lg border border-input bg-background px-2 text-xs font-semibold"
                      >
                        {CLASS_OPTIONS.map((cls) => (
                          <option key={cls} value={cls}>
                            {cls}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              )
            ) : role === "student" ? (
              <div className="space-y-1.5">
                {students.map((stu) => {
                  const selected = effectiveStudentId === stu.id;
                  return (
                    <button
                      key={stu.id}
                      type="button"
                      onClick={() => setSelectedStudentId(stu.id)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors",
                        selected
                          ? "border-primary bg-primary/10 font-bold text-primary"
                          : "border-border bg-surface text-foreground hover:bg-accent",
                      )}
                    >
                      <span>{stu.name}</span>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {stu.className} • Roll {stu.rollNo}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-1.5">
                {staff.map((t) => {
                  const selected = effectiveTeacherId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTeacherId(t.id)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors",
                        selected
                          ? "border-primary bg-primary/10 font-bold text-primary"
                          : "border-border bg-surface text-foreground hover:bg-accent",
                      )}
                    >
                      <span>{t.name}</span>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {t.isClassTeacher && t.classTeacherOf
                          ? `CT: ${t.classTeacherOf}`
                          : t.subject}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 pl-9 pr-10"
                placeholder="Enter password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
            >
              {error}
            </p>
          )}

          <Button type="submit" className="h-11 w-full rounded-xl text-sm font-semibold">
            {showCreateForm
              ? role === "student"
                ? "Create Student & Sign In"
                : "Create Teacher & Sign In"
              : `Sign In to ${matchedSchool?.shortName ?? "Portal"}`}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </form>

        <div className="space-y-2 border-t border-border pt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">
              Demo White-Label Schools
            </p>
            {(students.length > 0 || staff.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  clearAllData();
                  setSelectedStudentId("");
                  setSelectedTeacherId("");
                  setCreatingNew(false);
                  toast.info("Cleared all profiles and activity data");
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-destructive hover:underline"
              >
                <RotateCcw className="h-3 w-3" /> Reset Data
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {SCHOOL_TENANTS.map((t) => (
              <button
                key={t.code}
                type="button"
                onClick={() => setSchoolCode(t.code)}
                className={cn(
                  "rounded-lg border px-2 py-1.5 text-center text-xs font-semibold transition-colors",
                  schoolCode === t.code
                    ? "border-primary bg-secondary text-primary"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {t.code}
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="pt-6 text-center text-xs font-medium text-muted-foreground">
        Powered by{" "}
        <span className="font-display font-bold text-primary">
          Merlinflow Technologies Pvt Ltd
        </span>
      </p>
    </main>
  );
}
