import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Award,
  Bell,
  BookMarked,
  BookOpen,
  Bus,
  CreditCard,
  FileCheck2,
  Globe,
  Home,
  Megaphone,
  Package,
  Palette,
  Plus,
  ReceiptText,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  AdminCircularsPermissionsView,
  AdminFeesView,
  AdminTransportView,
} from "@/components/AdminViews";
import { AdminMoreServices } from "@/components/AdminMoreServices";
import { AppShell, type NavItem } from "@/components/AppShell";
import { AttendanceRing } from "@/components/AttendanceRing";
import { ServiceIconGrid, type ServiceIconItem } from "@/components/ServiceIconGrid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatAttendanceDateLabel, formatINR } from "@/lib/erp-seed";
import { ALL_ACADEMIC_SUBJECTS } from "@/lib/faculty-access";
import { getPortalRouteForRole, isPortalRoleEnabled } from "@/lib/portal-routing";
import { useErp } from "@/lib/erp-store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "School Admin Portal – MERLINFLOW ERP" },
      { name: "description", content: "Manage students, faculty, admissions, fees, attendance, exams, circulars, and role permissions." },
      { property: "og:title", content: "School Admin Portal – MERLINFLOW ERP" },
      { property: "og:description", content: "Responsive Web & Mobile School Admin ERP." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPortalGuard,
});

function AdminPortalGuard() {
  const { session, hydrated } = useErp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!hydrated) return;
    if (!session || session.role !== "admin" || !isPortalRoleEnabled("admin")) {
      navigate({
        to: session && isPortalRoleEnabled(session.role) ? getPortalRouteForRole(session.role) : "/",
        replace: true,
      });
    }
  }, [hydrated, session, navigate]);

  if (!session || session.role !== "admin" || !isPortalRoleEnabled("admin")) {
    return null;
  }

  return <AdminPortal />;
}

const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Dashboard", icon: Home },
  { id: "students", label: "Students", icon: Users },
  { id: "attendance", label: "Attendance", icon: BookOpen },
  { id: "fees", label: "Fees", icon: CreditCard },
  { id: "alerts", label: "Services", icon: Bell },
  { id: "staff", label: "Faculty & HR", icon: Wallet },
  { id: "admissions", label: "Admissions", icon: UserPlus },
  { id: "exams", label: "Exams", icon: Award },
  { id: "bus", label: "Bus Fleet", icon: Bus },
  { id: "circulars", label: "Circulars", icon: Megaphone },
  { id: "branding", label: "White-Label", icon: Palette },
  { id: "academic", label: "Academic Setup", icon: BookOpen },
  { id: "payroll", label: "Payroll & Leaves", icon: Wallet },
  { id: "expenses", label: "Accounts", icon: ReceiptText },
  { id: "library", label: "Library", icon: BookMarked },
  { id: "inventory", label: "Inventory", icon: Package },
  { id: "tc", label: "TC & Hall Tickets", icon: FileCheck2 },
  { id: "cms", label: "Website CMS", icon: Globe },
  { id: "audit", label: "Audit & Backup", icon: ShieldCheck },
];

function AdminPortal() {
  const {
    school,
    students,
    staff,
    admissions,
    results,
    attendanceEditRequests,
    leaves,
    resolveAttendanceEditRequest,
    updateStaffRoleAccess,
    createStudentProfile,
    createTeacherProfile,
    addAdmission,
    advanceAdmissionStage,
  } = useErp();
  const [tab, setTab] = useState("home");
  const [query, setQuery] = useState("");
  const [newStuName, setNewStuName] = useState("");
  const [newStuClass, setNewStuClass] = useState("Class X - A");
  const [newStuRoll, setNewStuRoll] = useState("");
  const [newStuPhone, setNewStuPhone] = useState("");
  const [newTeacherName, setNewTeacherName] = useState("");
  const [newTeacherSubject, setNewTeacherSubject] = useState<string>(ALL_ACADEMIC_SUBJECTS[0] ?? "Mathematics");
  const [newTeacherIsCt, setNewTeacherIsCt] = useState(true);
  const [newTeacherClass, setNewTeacherClass] = useState("Class X - A");
  const [newTeacherPhone, setNewTeacherPhone] = useState("");
  const [newEnqName, setNewEnqName] = useState("");
  const [newEnqParent, setNewEnqParent] = useState("");

  const pendingRequests = attendanceEditRequests.filter((r) => r.status === "pending");
  const pendingLeaves = (Array.isArray(leaves) ? leaves : []).filter(
    (l) => l.status === "Pending",
  );
  const navItems: NavItem[] = NAV_ITEMS.map((item) => {
    if (item.id === "attendance" && pendingRequests.length > 0) {
      return { ...item, badge: pendingRequests.length };
    }
    if (item.id === "payroll" && pendingLeaves.length > 0) {
      return { ...item, badge: pendingLeaves.length };
    }
    return item;
  });
  const totalCollected = students.reduce((s, x) => s + x.feePaid, 0);
  const totalPending = students.reduce((s, x) => s + x.feePending, 0);
  const filteredStudents = students.filter(
    (s) => s.name.toLowerCase().includes(query.toLowerCase()) || s.admissionNo.toLowerCase().includes(query.toLowerCase()),
  );
  const filteredStaff = staff.filter(
    (s) => s.name.toLowerCase().includes(query.toLowerCase()) || s.subject.toLowerCase().includes(query.toLowerCase()),
  );

  const adminServices: ServiceIconItem[] = [
    { id: "stu", label: "Students", icon: Users, tone: "mint", onClick: () => setTab("students") },
    { id: "stf", label: "Faculty & HR", icon: Wallet, tone: "peach", onClick: () => setTab("staff") },
    { id: "adm", label: "Admissions", icon: UserPlus, tone: "sky", onClick: () => setTab("admissions") },
    { id: "fee", label: "Fees & Dues", icon: CreditCard, tone: "lavender", onClick: () => setTab("fees") },
    { id: "bus", label: "Bus & Fleet", icon: Bus, tone: "mint", onClick: () => setTab("bus") },
    { id: "att", label: "Attendance", icon: BookOpen, tone: "sky", onClick: () => setTab("attendance") },
    { id: "exams", label: "Exams & Results", icon: Award, tone: "lavender", onClick: () => setTab("exams") },
    { id: "circ", label: "Circulars", icon: Megaphone, tone: "sky", onClick: () => setTab("circulars") },
    { id: "brand", label: "White-Label", icon: Palette, tone: "lavender", onClick: () => setTab("branding") },
    { id: "exp", label: "Accounts", icon: ReceiptText, tone: "peach", onClick: () => setTab("expenses") },
    { id: "lib", label: "Library", icon: BookMarked, tone: "mint", onClick: () => setTab("library") },
    { id: "inv", label: "Inventory", icon: Package, tone: "sky", onClick: () => setTab("inventory") },
    { id: "tc", label: "TC & Hall Tickets", icon: FileCheck2, tone: "lavender", onClick: () => setTab("tc") },
    { id: "cms", label: "Website CMS", icon: Globe, tone: "peach", onClick: () => setTab("cms") },
    { id: "acad", label: "Academic Setup", icon: BookOpen, tone: "mint", onClick: () => setTab("academic") },
    { id: "payroll", label: "Payroll & Leaves", icon: Wallet, tone: "lavender", onClick: () => setTab("payroll") },
    { id: "audit", label: "Audit & Backup", icon: ShieldCheck, tone: "peach", onClick: () => setTab("audit") },
  ];

  const handleAddStudent = (e: FormEvent) => {
    e.preventDefault();
    if (newStuName.trim().length < 2) {
      toast.error("Please enter the Student's full name");
      return;
    }
    const parsedRoll = Number(newStuRoll);
    const created = createStudentProfile({
      name: newStuName.trim(),
      className: newStuClass.trim() || "Class X - A",
      ...(Number.isFinite(parsedRoll) && parsedRoll > 0 ? { rollNo: parsedRoll } : {}),
      ...(newStuPhone.trim() ? { parentPhone: newStuPhone.trim() } : {}),
    });
    setNewStuName("");
    setNewStuRoll("");
    setNewStuPhone("");
    toast.success(`Enrolled student ${created.name} (${created.className})`);
  };

  const handleAddFaculty = (e: FormEvent) => {
    e.preventDefault();
    if (newTeacherName.trim().length < 2) {
      toast.error("Please enter the Faculty member's full name");
      return;
    }
    const created = createTeacherProfile({
      name: newTeacherName.trim(),
      teachingSubjects: [newTeacherSubject],
      isClassTeacher: newTeacherIsCt,
      ...(newTeacherIsCt ? { classTeacherOf: newTeacherClass } : {}),
      ...(newTeacherPhone.trim() ? { phone: newTeacherPhone.trim() } : {}),
    });
    setNewTeacherName("");
    setNewTeacherPhone("");
    toast.success(`Added faculty ${created.name} (${created.subject})`);
  };

  const handleAddEnquiry = (e: FormEvent) => {
    e.preventDefault();
    if (!newEnqName.trim() || !newEnqParent.trim()) return;
    addAdmission({
      studentName: newEnqName.trim(),
      applyingClass: "Class IV",
      parentName: newEnqParent.trim(),
      phone: "+91 98765 00112",
    });
    setNewEnqName("");
    setNewEnqParent("");
    toast.success("Admission enquiry added!");
  };

  return (
    <AppShell portalLabel="Admin Portal" navItems={navItems} activeTab={tab} onTabChange={setTab}>
      {tab === "home" && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-primary p-5 text-primary-foreground">
            <p className="text-xs font-medium text-brand-gold">Academic Year {school.academicYear} • {school.code}</p>
            <h2 className="mt-0.5 font-display text-2xl font-bold">School Admin</h2>
            <p className="text-xs text-primary-foreground/80">Manage students, faculty, admissions, fees, and circulars in one place.</p>
          </div>

          {pendingRequests.length > 0 && (
            <button
              type="button"
              onClick={() => setTab("attendance")}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-left transition-colors hover:bg-destructive/10"
            >
              <div>
                <p className="text-sm font-bold text-destructive">
                  {pendingRequests.length} Faculty Attendance Edit {pendingRequests.length === 1 ? "Request" : "Requests"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Monthly edit limit exceeded — tap to review & approve
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-destructive px-2.5 py-1 text-xs font-bold text-destructive-foreground">
                Review
              </span>
            </button>
          )}

          {pendingLeaves.length > 0 && (
            <button
              type="button"
              onClick={() => setTab("payroll")}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-left transition-colors hover:bg-primary/10"
            >
              <div>
                <p className="text-sm font-bold text-primary">
                  {pendingLeaves.length} Pending Leave {pendingLeaves.length === 1 ? "Application" : "Applications"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Faculty &amp; student requests awaiting Approving Authority action
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground">
                Review Leaves
              </span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <button type="button" onClick={() => setTab("students")} className="rounded-2xl bg-kpi-mint p-4 text-left">
              <p className="text-xs font-semibold text-muted-foreground">Students</p>
              <p className="mt-1 font-display text-2xl font-extrabold">{students.length}</p>
              <p className="text-[11px] text-muted-foreground">Classes I – X</p>
            </button>
            <button type="button" onClick={() => setTab("staff")} className="rounded-2xl bg-kpi-peach p-4 text-left">
              <p className="text-xs font-semibold text-muted-foreground">Faculty & Staff</p>
              <p className="mt-1 font-display text-2xl font-extrabold">{staff.length}</p>
              <p className="text-[11px] text-muted-foreground">Active payroll</p>
            </button>
            <button type="button" onClick={() => setTab("fees")} className="rounded-2xl bg-kpi-lavender p-4 text-left">
              <p className="text-xs font-semibold text-muted-foreground">Fee Collected</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-status-present">{formatINR(totalCollected)}</p>
              <p className="text-[11px] text-muted-foreground">View receipts →</p>
            </button>
            <button type="button" onClick={() => setTab("fees")} className="rounded-2xl bg-kpi-sky p-4 text-left">
              <p className="text-xs font-semibold text-muted-foreground">Pending Fees</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-status-absent">{formatINR(totalPending)}</p>
              <p className="text-[11px] text-muted-foreground">Collect now →</p>
            </button>
          </div>

          <ServiceIconGrid title="All Admin Services" subtitle="Executive school operations at one tap" items={adminServices} />

          <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
            <div className="rounded-2xl border border-border bg-surface p-5">
              <AttendanceRing percentage={92} present={2226} absent={146} leave={48} subtitle="School-wide AM/PM" />
            </div>
            <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold">Admissions Pipeline (2026–27)</h3>
                <button type="button" onClick={() => setTab("admissions")} className="text-xs font-semibold text-primary">
                  Manage
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {(["Enquiry", "Application", "Shortlisted", "Admitted"] as const).map((stage) => (
                  <div key={stage} className="rounded-xl bg-secondary/70 p-3 text-center">
                    <p className="font-display text-xl font-bold text-primary">
                      {admissions.filter((a) => a.stage === stage).length}
                    </p>
                    <p className="text-xs font-medium text-muted-foreground">{stage}</p>
                  </div>
                ))}
              </div>
              <div className="divide-y divide-border pt-1">
                {admissions.slice(0, 3).map((a) => (
                  <div key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p className="font-semibold">{a.studentName} • {a.applyingClass}</p>
                      <p className="text-xs text-muted-foreground">{a.parentName} • {a.phone}</p>
                    </div>
                    <span className="rounded-full bg-kpi-sky px-2.5 py-0.5 text-xs font-semibold text-primary">{a.stage}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "students" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">Students Directory ({students.length})</h2>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Search students" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search student or ID..." className="pl-9" />
            </div>
          </div>
          <form onSubmit={handleAddStudent} className="rounded-2xl border border-border bg-surface p-4 space-y-2.5">
            <p className="text-xs font-bold text-foreground">Create &amp; Enroll New Student (Admin Only)</p>
            <div className="flex flex-wrap gap-2">
              <Input
                aria-label="New student full name"
                value={newStuName}
                onChange={(e) => setNewStuName(e.target.value)}
                placeholder="New student full name"
                className="flex-1 min-w-[180px]"
                required
              />
              <Input
                aria-label="New student class"
                value={newStuClass}
                onChange={(e) => setNewStuClass(e.target.value)}
                placeholder="Class X - A"
                className="w-36"
              />
              <Input
                aria-label="New student roll number"
                type="number"
                min={1}
                value={newStuRoll}
                onChange={(e) => setNewStuRoll(e.target.value)}
                placeholder="Roll No"
                className="w-24"
              />
              <Input
                aria-label="New student parent phone"
                value={newStuPhone}
                onChange={(e) => setNewStuPhone(e.target.value)}
                placeholder="Parent Phone"
                className="w-36"
              />
              <Button type="submit">
                <UserPlus className="mr-1.5 h-4 w-4" /> Add Student
              </Button>
            </div>
          </form>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredStudents.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-2xl border border-border bg-surface p-4">
                <div>
                  <p className="font-display text-sm font-bold">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{s.className} • Adm {s.admissionNo} • {s.parentName}</p>
                </div>
                <span className="rounded-full bg-kpi-mint px-2.5 py-0.5 text-xs font-bold text-status-present">
                  {s.attendancePct}% Att.
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "staff" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">Faculty & Staff ({staff.length})</h2>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Search staff" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search faculty or subject..." className="pl-9" />
            </div>
          </div>
          <form onSubmit={handleAddFaculty} className="rounded-2xl border border-border bg-surface p-4 space-y-2.5">
            <p className="text-xs font-bold text-foreground">Create &amp; Provision New Faculty (Admin Only)</p>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                aria-label="New faculty full name"
                value={newTeacherName}
                onChange={(e) => setNewTeacherName(e.target.value)}
                placeholder="Teacher full name (e.g. Priya Sharma)"
                className="flex-1 min-w-[180px]"
                required
              />
              <select
                aria-label="New faculty subject"
                value={newTeacherSubject}
                onChange={(e) => setNewTeacherSubject(e.target.value)}
                className="h-10 rounded-md border border-input bg-background px-2.5 text-xs font-semibold"
              >
                {ALL_ACADEMIC_SUBJECTS.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
              <Input
                aria-label="New faculty phone"
                value={newTeacherPhone}
                onChange={(e) => setNewTeacherPhone(e.target.value)}
                placeholder="Phone (optional)"
                className="w-36"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newTeacherIsCt}
                    onChange={(e) => setNewTeacherIsCt(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-primary"
                  />
                  Assign as Class Teacher
                </label>
                {newTeacherIsCt && (
                  <Input
                    aria-label="New faculty assigned class"
                    value={newTeacherClass}
                    onChange={(e) => setNewTeacherClass(e.target.value)}
                    placeholder="Class X - A"
                    className="h-9 w-36 text-xs"
                  />
                )}
              </div>
              <Button type="submit">
                <UserPlus className="mr-1.5 h-4 w-4" /> Add Faculty
              </Button>
            </div>
          </form>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredStaff.map((m) => {
              const isTeaching = m.category === "Teaching";
              const isCt = Boolean(m.isClassTeacher);
              const assignedClass = m.classTeacherOf ?? "Class X - A";
              const subjects = m.teachingSubjects ?? [m.subject];
              const classList = Array.from(new Set(students.map((s) => s.className)));

              const toggleSubject = (sub: string) => {
                const exists = subjects.includes(sub);
                const nextSubs = exists
                  ? subjects.filter((x) => x !== sub)
                  : [...subjects, sub];
                if (nextSubs.length === 0) {
                  toast.error("Faculty must have at least one teaching subject");
                  return;
                }
                updateStaffRoleAccess(m.id, {
                  isClassTeacher: isCt,
                  ...(isCt ? { classTeacherOf: assignedClass } : {}),
                  teachingSubjects: nextSubs,
                });
                toast.success(`Updated subjects for ${m.name}`);
              };

              return (
                <div key={m.id} className="rounded-2xl border border-border bg-surface p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-bold">{m.name}</p>
                      <p className="text-xs text-muted-foreground">{m.subject} • {m.category} • {m.empId}</p>
                    </div>
                    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", m.status === "Present" ? "bg-kpi-mint text-status-present" : "bg-kpi-peach text-status-leave")}>
                      {m.status}
                    </span>
                  </div>

                  {isTeaching && (
                    <div className="space-y-2 border-t border-border pt-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-muted-foreground">Insights & Quiz Scope:</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              updateStaffRoleAccess(m.id, {
                                isClassTeacher: true,
                                classTeacherOf: assignedClass,
                                teachingSubjects: subjects,
                              });
                              toast.success(`${m.name} set as Class Teacher (${assignedClass})`);
                            }}
                            className={cn(
                              "rounded-lg px-2.5 py-1 font-semibold",
                              isCt ? "bg-primary text-primary-foreground" : "border border-border bg-background",
                            )}
                          >
                            Class Teacher
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              updateStaffRoleAccess(m.id, {
                                isClassTeacher: false,
                                teachingSubjects: subjects,
                              });
                              toast.info(`${m.name} set as Subject Teacher only`);
                            }}
                            className={cn(
                              "rounded-lg px-2.5 py-1 font-semibold",
                              !isCt ? "bg-primary text-primary-foreground" : "border border-border bg-background",
                            )}
                          >
                            Subject Only
                          </button>
                        </div>
                      </div>

                      {isCt && (
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor={`staff-ct-${m.id}`} className="text-muted-foreground">
                            Class Teacher Of:
                          </label>
                          <select
                            id={`staff-ct-${m.id}`}
                            value={assignedClass}
                            onChange={(e) => {
                              updateStaffRoleAccess(m.id, {
                                isClassTeacher: true,
                                classTeacherOf: e.target.value,
                                teachingSubjects: subjects,
                              });
                              toast.success(`Assigned ${m.name} as Class Teacher of ${e.target.value}`);
                            }}
                            className="h-8 rounded-lg border border-border bg-background px-2 text-xs font-semibold"
                          >
                            {classList.map((cls) => (
                              <option key={cls} value={cls}>{cls}</option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="space-y-1">
                        <span className="block text-muted-foreground">Teaching Subjects:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {ALL_ACADEMIC_SUBJECTS.map((sub) => {
                            const active = subjects.includes(sub);
                            return (
                              <button
                                key={sub}
                                type="button"
                                aria-pressed={active}
                                onClick={() => toggleSubject(sub)}
                                className={cn(
                                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors",
                                  active
                                    ? "bg-kpi-sky text-primary ring-1 ring-primary/30"
                                    : "border border-border bg-background text-muted-foreground",
                                )}
                              >
                                {sub}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "admissions" && (
        <div className="space-y-4">
          <h2 className="font-display text-lg font-bold">Admissions Pipeline ({admissions.length})</h2>
          <form onSubmit={handleAddEnquiry} className="flex flex-wrap gap-2 rounded-2xl border border-border bg-surface p-4">
            <Input aria-label="Applicant student name" value={newEnqName} onChange={(e) => setNewEnqName(e.target.value)} placeholder="Applicant student name" className="flex-1 min-w-[160px]" required />
            <Input aria-label="Applicant parent name" value={newEnqParent} onChange={(e) => setNewEnqParent(e.target.value)} placeholder="Parent name" className="flex-1 min-w-[160px]" required />
            <Button type="submit"><Plus className="mr-1.5 h-4 w-4" /> New Enquiry</Button>
          </form>

          <div className="grid gap-3 md:grid-cols-2">
            {admissions.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-surface p-4">
                <div>
                  <p className="font-display text-sm font-bold">{a.studentName} ({a.applyingClass})</p>
                  <p className="text-xs text-muted-foreground">{a.parentName} • {a.phone}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-kpi-sky px-2.5 py-0.5 text-xs font-semibold text-primary">{a.stage}</span>
                  {a.stage !== "Admitted" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        advanceAdmissionStage(a.id);
                        toast.success(`Advanced ${a.studentName} to next admission stage`);
                      }}
                    >
                      Advance
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "attendance" && (
        <div className="space-y-4">
          {attendanceEditRequests.length > 0 && (
            <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold">
                    Faculty Attendance Edit Requests ({attendanceEditRequests.length})
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Bulk attendance edit requests submitted after monthly edit limit
                  </p>
                </div>
                {pendingRequests.length > 0 && (
                  <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-bold text-destructive">
                    {pendingRequests.length} Pending
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {attendanceEditRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-bold">
                          {req.studentName ? `${req.studentName} • ` : ""}
                          {req.className}
                        </p>
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold">
                          {req.session}
                        </span>
                        {req.requestedStatus && (
                          <span className="rounded-full bg-kpi-sky px-2 py-0.5 text-[11px] font-bold capitalize text-primary">
                            Mark: {req.requestedStatus}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-foreground">
                        {formatAttendanceDateLabel(req.date)} • Requested by {req.facultyName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Reason: {req.reason} • {req.requestedAt}
                      </p>
                    </div>

                    {req.status === "pending" ? (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            resolveAttendanceEditRequest(req.id, "rejected");
                            toast.info(
                              `Rejected edit request for ${req.studentName ?? req.className}`,
                            );
                          }}
                        >
                          Reject
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => {
                            resolveAttendanceEditRequest(req.id, "approved");
                            toast.success(
                              `Approved edit request for ${req.studentName ?? req.className} (${req.session})`,
                            );
                          }}
                        >
                          Approve
                        </Button>
                      </div>
                    ) : (
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 text-xs font-bold capitalize",
                          req.status === "approved"
                            ? "bg-kpi-mint text-status-present"
                            : req.status === "rejected"
                              ? "bg-destructive/10 text-destructive"
                              : "bg-secondary text-muted-foreground",
                        )}
                      >
                        {req.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-border bg-surface p-5">
            <h3 className="mb-3 font-display text-base font-bold">School-Wide Attendance Overview</h3>
            <AttendanceRing percentage={92} present={2226} absent={146} leave={48} subtitle="Today AM & PM" />
          </div>
        </div>
      )}

      {tab === "exams" && (
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
          <h2 className="font-display text-lg font-bold">Examinations & Published Results</h2>
          {results.map((r) => {
            const stu = students.find((s) => s.id === r.studentId);
            const total = r.subjects.reduce((acc, s) => acc + s.marks, 0);
            const max = r.subjects.reduce((acc, s) => acc + s.maxMarks, 0);
            return (
              <div key={r.id} className="flex items-center justify-between rounded-xl border border-border p-3.5">
                <div>
                  <p className="text-sm font-semibold">{stu?.name ?? r.studentId} • {r.term}</p>
                  <p className="text-xs text-muted-foreground">{stu?.className}</p>
                </div>
                <span className="rounded-full bg-kpi-mint px-3 py-1 text-xs font-bold text-status-present">
                  {total}/{max} (Published)
                </span>
              </div>
            );
          })}
        </div>
      )}

      {tab === "fees" && <AdminFeesView />}

      {tab === "bus" && <AdminTransportView />}

      {tab === "circulars" && <AdminCircularsPermissionsView />}

      {tab === "branding" && <AdminMoreServices activeService="branding" hideNav />}

      {tab === "academic" && <AdminMoreServices activeService="academic" hideNav />}

      {tab === "payroll" && <AdminMoreServices activeService="payroll" hideNav />}

      {tab === "expenses" && <AdminMoreServices activeService="expenses" hideNav />}

      {tab === "library" && <AdminMoreServices activeService="library" hideNav />}

      {tab === "inventory" && <AdminMoreServices activeService="inventory" hideNav />}

      {tab === "tc" && <AdminMoreServices activeService="tc" hideNav />}

      {tab === "cms" && <AdminMoreServices activeService="cms" hideNav />}

      {tab === "audit" && <AdminMoreServices activeService="audit" hideNav />}

      {tab === "alerts" && (
        <ServiceIconGrid
          title="All Admin Services"
          subtitle="Tap any module to open it separately"
          items={adminServices}
        />
      )}
    </AppShell>
  );
}
