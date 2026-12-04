import type { FacultyProfile } from "./erp-services-data";
import type { StaffMember } from "./erp-types";

export const ALL_ACADEMIC_SUBJECTS = [
  "Mathematics",
  "Science",
  "English",
  "Social Studies",
  "Hindi",
];

export interface ResolvedFacultyAccess {
  empId: string;
  facultyName: string;
  isClassTeacher: boolean;
  classTeacherOf: string | null;
  teachingSubjects: string[];
}

export function resolveFacultyAccess(
  staff: StaffMember[],
  facultyProfile: FacultyProfile,
): ResolvedFacultyAccess {
  const matched =
    staff.find(
      (s) =>
        (Boolean(facultyProfile.empId) && s.empId === facultyProfile.empId) ||
        (Boolean(facultyProfile.name) &&
          s.name.toLowerCase() === facultyProfile.name.toLowerCase()),
    ) ?? null;

  if (matched) {
    const fallbackSubjects = matched.subject ? [matched.subject] : ["Mathematics"];
    const teachingSubjects =
      matched.teachingSubjects && matched.teachingSubjects.length > 0
        ? matched.teachingSubjects
        : fallbackSubjects;
    const isClassTeacher = Boolean(matched.isClassTeacher && matched.classTeacherOf);
    return {
      empId: matched.empId,
      facultyName: matched.name,
      isClassTeacher,
      classTeacherOf: isClassTeacher ? (matched.classTeacherOf ?? null) : null,
      teachingSubjects,
    };
  }

  const parsedSubjects = facultyProfile.subjectsTaught
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const hasClassTeacher = Boolean(
    facultyProfile.classTeacherOf && !facultyProfile.classTeacherOf.startsWith("None"),
  );
  return {
    empId: facultyProfile.empId,
    facultyName: facultyProfile.name,
    isClassTeacher: hasClassTeacher,
    classTeacherOf: hasClassTeacher ? facultyProfile.classTeacherOf : null,
    teachingSubjects: parsedSubjects.length > 0 ? parsedSubjects : ["Mathematics"],
  };
}

/**
 * Returns whether the faculty has full-subject visibility for a specific class.
 * Only true when Admin designates them as Class Teacher for that class.
 */
export function isFullClassAllowed(access: ResolvedFacultyAccess, className: string): boolean {
  return Boolean(
    access.isClassTeacher && access.classTeacherOf && access.classTeacherOf === className,
  );
}

/**
 * Checks if a specific (className, subject) record is visible to the faculty
 * under Admin-configured Class Teacher / Subject Faculty rules.
 */
export function canFacultyAccessRecord(
  access: ResolvedFacultyAccess,
  className: string,
  subject: string,
): boolean {
  if (isFullClassAllowed(access, className)) {
    return true;
  }
  return access.teachingSubjects.some((s) => s.toLowerCase() === subject.toLowerCase());
}

/**
 * Returns the list of allowed subject options for a selected class scope ("ALL" or class name).
 */
export function getAllowedSubjectsForScope(
  access: ResolvedFacultyAccess,
  classScope: string,
  availableSubjects: string[] = ALL_ACADEMIC_SUBJECTS,
): string[] {
  if (classScope === "ALL") {
    if (access.isClassTeacher && access.classTeacherOf) {
      return availableSubjects;
    }
    return availableSubjects.filter((sub) =>
      access.teachingSubjects.some((t) => t.toLowerCase() === sub.toLowerCase()),
    );
  }
  if (isFullClassAllowed(access, classScope)) {
    return availableSubjects;
  }
  return availableSubjects.filter((sub) =>
    access.teachingSubjects.some((t) => t.toLowerCase() === sub.toLowerCase()),
  );
}
