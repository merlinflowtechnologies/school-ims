import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  Bell,
  BookMarked,
  BookOpen,
  BookOpenCheck,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  ClipboardList,
  Clock,
  FileCheck2,
  FileUp,
  Home,
  LifeBuoy,
  MessageCircleQuestion,
  MessageSquare,
  Settings,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  UserCheck,
  Video,
  Wallet,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/AppShell";
import { FacultyAcademicCalendarView } from "@/components/FacultyAcademicCalendarView";
import { FacultyAnalyticsView } from "@/components/FacultyAnalyticsView";
import { FacultyAssignmentsView } from "@/components/FacultyAssignmentsView";
import { FacultyAttendanceView } from "@/components/FacultyAttendanceView";
import { FacultyBehaviorView } from "@/components/FacultyBehaviorView";
import { FacultyBiometricView } from "@/components/FacultyBiometricView";
import { FacultyDoubtsView } from "@/components/FacultyDoubtsView";
import { FacultyHallTicketView } from "@/components/FacultyHallTicketView";
import { FacultyHelpSupportView } from "@/components/FacultyHelpSupportView";
import { FacultyLeaveView } from "@/components/FacultyLeaveView";
import { FacultyLessonPlannerView } from "@/components/FacultyLessonPlannerView";
import { FacultyLibraryView } from "@/components/FacultyLibraryView";
import { FacultyMarksEntryView } from "@/components/FacultyMarksEntryView";
import { FacultyMessagesView } from "@/components/FacultyMessagesView";
import { FacultyNoticeBoardView } from "@/components/FacultyNoticeBoardView";
import { FacultyOnlineClassesView } from "@/components/FacultyOnlineClassesView";
import { FacultyProfileView } from "@/components/FacultyProfileView";
import { FacultyQuizView } from "@/components/FacultyQuizView";
import { FacultySalaryView } from "@/components/FacultySalaryView";
import { FacultySettingsView } from "@/components/FacultySettingsView";
import { FacultyStudyMaterialsView } from "@/components/FacultyStudyMaterialsView";
import { FacultySubstitutionView } from "@/components/FacultySubstitutionView";
import { ServiceIconGrid, type ServiceIconItem } from "@/components/ServiceIconGrid";
import { TimetableView } from "@/components/TimetableView";
import { getPortalRouteForRole, isPortalRoleEnabled } from "@/lib/portal-routing";
import { useErp } from "@/lib/erp-store";

export const Route = createFileRoute("/faculty")({
  head: () => ({
    meta: [
      { title: "Faculty Portal – MERLINFLOW ERP" },
      { name: "description", content: "Manage AM/PM attendance, marks entry, assignments, timetable, behavior records, and parent messages." },
      { property: "og:title", content: "Faculty Portal – MERLINFLOW ERP" },
      { property: "og:description", content: "Faculty mobile & web portal for K-10 teachers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FacultyPortal,
});

const BASE_NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "attendance", label: "AM/PM Att.", icon: CheckSquare },
  { id: "marks", label: "Marks", icon: ClipboardList },
  { id: "assignments", label: "Assign.", icon: BookOpen },
  { id: "alerts", label: "Services", icon: ShieldAlert },
  { id: "timetable", label: "Timetable", icon: CalendarDays },
  { id: "substitutions", label: "Substitutions", icon: ArrowLeftRight },
  { id: "notices", label: "Notice Board", icon: Bell },
  { id: "calendar", label: "Academic Calendar", icon: CalendarRange },
  { id: "messages", label: "Parents", icon: MessageSquare },
  { id: "behavior", label: "Behavior", icon: ShieldAlert },
  { id: "syllabus", label: "Lesson Planner", icon: BookOpenCheck },
  { id: "materials", label: "Study Materials", icon: FileUp },
  { id: "doubts", label: "Doubt Desk", icon: MessageCircleQuestion },
  { id: "online", label: "Online Class", icon: Video },
  { id: "quiz", label: "Quiz Creator", icon: Sparkles },
  { id: "insights", label: "Class Insights", icon: TrendingUp },
  { id: "biometric", label: "Biometric Attendance", icon: Clock },
  { id: "salary", label: "Salary & Payslips", icon: Wallet },
  { id: "leaves", label: "Leave Management", icon: CalendarCheck },
  { id: "help", label: "Help & Support", icon: LifeBuoy },
  { id: "profile", label: "My Profile", icon: UserCheck },
  { id: "settings", label: "Settings", icon: Settings },
];

function FacultyPortal() {
  const {
    school,
    session,
    hydrated,
    students,
    staff,
    assignmentSubmissions,
    timetable,
    messages,
    facultyProfile,
    facultyAccess,
    facultySettings,
    leaves,
  } = useErp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!hydrated) return;
    if (!session || !isPortalRoleEnabled(session.role) || staff.length === 0) {
      navigate({ to: "/", replace: true });
      return;
    }
    if (session.role !== "faculty") {
      navigate({ to: getPortalRouteForRole(session.role), replace: true });
    }
  }, [hydrated, session, staff.length, navigate]);

  const [tab, setTab] = useState<string>(() => facultySettings.defaultLandingTab || "home");
  const isClassTeacher = Boolean(facultyAccess.isClassTeacher && facultyAccess.classTeacherOf);
  const pendingSubmissions = assignmentSubmissions.filter((s) => s.status === "pending").length;
  const pendingStudentLeaves =
    isClassTeacher && facultyAccess.classTeacherOf
      ? (Array.isArray(leaves) ? leaves : []).filter(
          (l) =>
            l.role === "Student" &&
            l.className === facultyAccess.classTeacherOf &&
            l.status === "Pending",
        ).length
      : 0;

  const classTeacherNavItems: NavItem[] = isClassTeacher
    ? [
        { id: "halltickets", label: "Hall Tickets", icon: FileCheck2 },
        { id: "library", label: "Library Management", icon: BookMarked },
      ]
    : [];

  const navItems: NavItem[] = [
    ...BASE_NAV_ITEMS.slice(0, 20),
    ...classTeacherNavItems,
    ...BASE_NAV_ITEMS.slice(20),
  ].map((item) => {
    if (item.id === "assignments" && pendingSubmissions > 0) {
      return { ...item, badge: pendingSubmissions };
    }
    if (item.id === "leaves" && pendingStudentLeaves > 0) {
      return { ...item, badge: pendingStudentLeaves };
    }
    return item;
  });

  const facultyServices: ServiceIconItem[] = [
    { id: "att", label: "AM/PM Attendance", icon: CheckSquare, tone: "mint", onClick: () => setTab("attendance") },
    { id: "marks", label: "Marks Entry", icon: ClipboardList, tone: "lavender", onClick: () => setTab("marks") },
    { id: "hw", label: "Assignments", icon: BookOpen, tone: "peach", onClick: () => setTab("assignments") },
    { id: "tt", label: "Timetable", icon: CalendarDays, tone: "sky", onClick: () => setTab("timetable") },
    { id: "sub", label: "Substitutions", icon: ArrowLeftRight, tone: "mint", onClick: () => setTab("substitutions") },
    { id: "notice", label: "Notice Board", icon: Bell, tone: "lavender", onClick: () => setTab("notices") },
    { id: "cal", label: "Academic Calendar", icon: CalendarRange, tone: "peach", onClick: () => setTab("calendar") },
    { id: "parent", label: "Parent Chat", icon: MessageSquare, tone: "mint", onClick: () => setTab("messages") },
    { id: "beh", label: "Behavior Logs", icon: ShieldAlert, tone: "peach", onClick: () => setTab("behavior") },
    { id: "lp", label: "Lesson Planner", icon: BookOpenCheck, tone: "sky", onClick: () => setTab("syllabus") },
    { id: "mat", label: "Study Materials", icon: FileUp, tone: "lavender", onClick: () => setTab("materials") },
    { id: "dbt", label: "Doubt Desk", icon: MessageCircleQuestion, tone: "mint", onClick: () => setTab("doubts") },
    { id: "oc", label: "Online Class", icon: Video, tone: "sky", onClick: () => setTab("online") },
    { id: "quiz", label: "Quiz Creator", icon: Sparkles, tone: "lavender", onClick: () => setTab("quiz") },
    { id: "insights", label: "Class Insights", icon: TrendingUp, tone: "mint", onClick: () => setTab("insights") },
    { id: "punch", label: "Biometric Attendance", icon: Clock, tone: "sky", onClick: () => setTab("biometric") },
    { id: "pay", label: "Salary & Payslips", icon: Wallet, tone: "peach", onClick: () => setTab("salary") },
    { id: "leave", label: "Leave Management", icon: CalendarCheck, tone: "mint", onClick: () => setTab("leaves") },
    ...(isClassTeacher
      ? [
          { id: "ht", label: "Hall Ticket Management", icon: FileCheck2, tone: "sky" as const, onClick: () => setTab("halltickets") },
          { id: "lib", label: "Library Management", icon: BookMarked, tone: "mint" as const, onClick: () => setTab("library") },
        ]
      : []),
    { id: "help", label: "Help & Support", icon: LifeBuoy, tone: "peach", onClick: () => setTab("help") },
    { id: "prof", label: "My Profile", icon: UserCheck, tone: "mint", onClick: () => setTab("profile") },
    { id: "settings", label: "Settings", icon: Settings, tone: "lavender", onClick: () => setTab("settings") },
  ];

  return (
    <AppShell portalLabel="Faculty Portal" navItems={navItems} activeTab={tab} onTabChange={setTab}>
      {tab === "home" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-primary p-5 text-primary-foreground">
            <div className="min-w-0">
              <p className="text-xs font-medium text-brand-gold">Academic Year {school.academicYear}</p>
              <h2 className="mt-0.5 font-display text-2xl font-bold">
                Good Morning, {facultyProfile.name || "Teacher"}
              </h2>
              <p className="text-xs text-primary-foreground/80">
                {facultyProfile.designation} • Emp ID: {facultyAccess.empId || "—"} •{" "}
                {facultyAccess.isClassTeacher && facultyAccess.classTeacherOf
                  ? `Class Teacher: ${facultyAccess.classTeacherOf}`
                  : "Subject Faculty"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab("profile")}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary-foreground/15 px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-foreground/25"
            >
              <UserCheck className="h-3.5 w-3.5" />
              My Profile
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <button type="button" onClick={() => setTab("attendance")} className="rounded-2xl bg-kpi-mint p-4 text-left">
              <p className="text-xs font-semibold text-muted-foreground">Active Classes</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-foreground">
                {Array.from(new Set(students.map((s) => s.className))).length}
              </p>
              <p className="text-[11px] text-muted-foreground">Mark AM/PM →</p>
            </button>
            <button type="button" onClick={() => setTab("assignments")} className="rounded-2xl bg-kpi-peach p-4 text-left">
              <p className="text-xs font-semibold text-muted-foreground">Assignments</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-foreground">{pendingSubmissions} Pending</p>
              <p className="text-[11px] text-muted-foreground">Review uploads →</p>
            </button>
            <button type="button" onClick={() => setTab("marks")} className="rounded-2xl bg-kpi-lavender p-4 text-left">
              <p className="text-xs font-semibold text-muted-foreground">Marks Entry</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-primary">FA 1 – 4</p>
              <p className="text-[11px] text-muted-foreground">Enter marks →</p>
            </button>
            <button type="button" onClick={() => setTab("messages")} className="rounded-2xl bg-kpi-sky p-4 text-left">
              <p className="text-xs font-semibold text-muted-foreground">Parent Messages</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-foreground">{messages.length} Threads</p>
              <p className="text-[11px] text-muted-foreground">Open inbox →</p>
            </button>
          </div>

          <ServiceIconGrid title="All Faculty Services" subtitle="Classroom, LMS & self-service tools" items={facultyServices} />

          <div className="rounded-2xl border border-border bg-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-primary" /> Today's Teaching Schedule
              </h3>
              <button type="button" onClick={() => setTab("timetable")} className="text-xs font-semibold text-primary">
                Full Schedule
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {timetable.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground sm:col-span-2">
                  No teaching schedule slots created yet.
                </p>
              ) : (
                timetable.slice(0, 4).map((slot) => (
                  <div key={slot.id} className="flex items-center justify-between rounded-xl bg-secondary/60 px-3.5 py-2.5">
                    <div>
                      <p className="text-sm font-semibold">{slot.className} • {slot.subject}</p>
                      <p className="text-xs text-muted-foreground">{slot.time}</p>
                    </div>
                    <span className="rounded-md bg-surface px-2 py-0.5 text-xs font-semibold">{slot.room}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "attendance" && <FacultyAttendanceView />}

      {tab === "marks" && <FacultyMarksEntryView />}

      {tab === "assignments" && <FacultyAssignmentsView />}

      {tab === "timetable" && <TimetableView />}

      {tab === "messages" && <FacultyMessagesView />}

      {tab === "behavior" && <FacultyBehaviorView />}

      {tab === "syllabus" && <FacultyLessonPlannerView />}

      {tab === "materials" && <FacultyStudyMaterialsView />}

      {tab === "doubts" && <FacultyDoubtsView />}

      {tab === "online" && <FacultyOnlineClassesView />}

      {tab === "profile" && <FacultyProfileView />}

      {tab === "quiz" && <FacultyQuizView />}

      {tab === "insights" && <FacultyAnalyticsView />}

      {tab === "biometric" && <FacultyBiometricView />}

      {tab === "salary" && <FacultySalaryView />}

      {tab === "leaves" && <FacultyLeaveView />}

      {tab === "notices" && <FacultyNoticeBoardView />}

      {tab === "calendar" && <FacultyAcademicCalendarView />}

      {tab === "substitutions" && <FacultySubstitutionView />}

      {tab === "halltickets" && <FacultyHallTicketView />}

      {tab === "library" && <FacultyLibraryView />}

      {tab === "help" && <FacultyHelpSupportView />}

      {tab === "settings" && <FacultySettingsView />}

      {tab === "alerts" && (
        <ServiceIconGrid
          title="All Faculty Services"
          subtitle="Tap any module to open it separately"
          items={facultyServices}
        />
      )}
    </AppShell>
  );
}
