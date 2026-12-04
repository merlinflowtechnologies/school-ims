import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Bell,
  BookMarked,
  BookOpenCheck,
  CalendarCheck,
  CalendarRange,
  Clock,
  FileCheck2,
  FileUp,
  LifeBuoy,
  MessageCircleQuestion,
  Settings,
  Sparkles,
  TrendingUp,
  UserCheck,
  Video,
  Wallet,
} from "lucide-react";
import { useErp } from "@/lib/erp-store";
import { cn } from "@/lib/utils";
import { FacultyAcademicCalendarView } from "./FacultyAcademicCalendarView";
import { FacultyAnalyticsView } from "./FacultyAnalyticsView";
import { FacultyBiometricView } from "./FacultyBiometricView";
import { FacultyDoubtsView } from "./FacultyDoubtsView";
import { FacultyHallTicketView } from "./FacultyHallTicketView";
import { FacultyHelpSupportView } from "./FacultyHelpSupportView";
import { FacultyLeaveView } from "./FacultyLeaveView";
import { FacultyLessonPlannerView } from "./FacultyLessonPlannerView";
import { FacultyLibraryView } from "./FacultyLibraryView";
import { FacultyNoticeBoardView } from "./FacultyNoticeBoardView";
import { FacultyOnlineClassesView } from "./FacultyOnlineClassesView";
import { FacultyProfileView } from "./FacultyProfileView";
import { FacultyQuizView } from "./FacultyQuizView";
import { FacultySalaryView } from "./FacultySalaryView";
import { FacultySettingsView } from "./FacultySettingsView";
import { FacultyStudyMaterialsView } from "./FacultyStudyMaterialsView";
import { FacultySubstitutionView } from "./FacultySubstitutionView";

export type FacultyServiceId =
  | "syllabus"
  | "materials"
  | "doubts"
  | "online"
  | "profile"
  | "quiz"
  | "insights"
  | "biometric"
  | "salary"
  | "leaves"
  | "notices"
  | "calendar"
  | "substitutions"
  | "halltickets"
  | "library"
  | "help"
  | "settings";

export function FacultyMoreServices({
  activeService = "syllabus",
  onServiceChange,
  hideNav = false,
}: {
  activeService?: FacultyServiceId;
  onServiceChange?: (id: FacultyServiceId) => void;
  hideNav?: boolean;
}) {
  const { facultyAccess } = useErp();
  const isClassTeacher = Boolean(facultyAccess.isClassTeacher && facultyAccess.classTeacherOf);
  const [localActive, setLocalActive] = useState<FacultyServiceId>(activeService);
  useEffect(() => {
    setLocalActive(activeService);
  }, [activeService]);
  const active = hideNav || onServiceChange ? activeService : localActive;
  const setActive = (id: FacultyServiceId) => {
    setLocalActive(id);
    onServiceChange?.(id);
  };

  const services: { id: FacultyServiceId; label: string; icon: typeof BookOpenCheck }[] = [
    { id: "syllabus", label: "Lesson Planner", icon: BookOpenCheck },
    { id: "materials", label: "Study Materials", icon: FileUp },
    { id: "doubts", label: "Doubt Desk", icon: MessageCircleQuestion },
    { id: "online", label: "Online Class", icon: Video },
    { id: "profile", label: "My Profile", icon: UserCheck },
    { id: "quiz", label: "Quiz Creator", icon: Sparkles },
    { id: "insights", label: "Class Insights", icon: TrendingUp },
    { id: "biometric", label: "Biometric Attendance", icon: Clock },
    { id: "salary", label: "Salary & Payslips", icon: Wallet },
    { id: "leaves", label: "Leave Management", icon: CalendarCheck },
    { id: "notices", label: "Notice Board", icon: Bell },
    { id: "calendar", label: "Academic Calendar", icon: CalendarRange },
    { id: "substitutions", label: "Substitutions", icon: ArrowLeftRight },
    ...(isClassTeacher
      ? [
          { id: "halltickets" as const, label: "Hall Tickets", icon: FileCheck2 },
          { id: "library" as const, label: "Library Management", icon: BookMarked },
        ]
      : []),
    { id: "help", label: "Help & Support", icon: LifeBuoy },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="space-y-4">
      {!hideNav && (
        <div className="flex flex-wrap gap-2">
          {services.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActive(s.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors",
                  active === s.id
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-surface text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" /> {s.label}
              </button>
            );
          })}
        </div>
      )}

      {active === "syllabus" && <FacultyLessonPlannerView />}

      {active === "materials" && <FacultyStudyMaterialsView />}

      {active === "doubts" && <FacultyDoubtsView />}

      {active === "online" && <FacultyOnlineClassesView />}

      {active === "profile" && <FacultyProfileView />}

      {active === "quiz" && <FacultyQuizView />}

      {active === "insights" && <FacultyAnalyticsView />}

      {active === "biometric" && <FacultyBiometricView />}

      {active === "salary" && <FacultySalaryView />}

      {active === "leaves" && <FacultyLeaveView />}

      {active === "notices" && <FacultyNoticeBoardView />}

      {active === "calendar" && <FacultyAcademicCalendarView />}

      {active === "substitutions" && <FacultySubstitutionView />}

      {active === "halltickets" && <FacultyHallTicketView />}

      {active === "library" && <FacultyLibraryView />}

      {active === "help" && <FacultyHelpSupportView />}

      {active === "settings" && <FacultySettingsView />}
    </div>
  );
}
