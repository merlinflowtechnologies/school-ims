import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type Context,
  type ReactNode,
} from "react";
import { getAttendanceTermForDate } from "./attendance-utils";
import { verifyCampusGeofence } from "./biometric-geo";
import {
  extractSharedSnapshot,
  hasMeaningfulSharedData,
  resolveConcurrentSnapshotMerge,
  stableStringify,
  type LiveSyncServerEnvelope,
  type SharedErpSnapshot,
} from "./live-sync";
import {
  buildInitialAttendanceBatches,
  buildInitialFaMarks,
  calculateGrade,
  formatAttendanceDateLabel,
  getAttendanceBatchKey,
  getCurrentMonthKey,
  getDaysBeforeToday,
  getLocalTodayIso,
  INITIAL_ADMISSIONS,
  INITIAL_ATTENDANCE,
  INITIAL_BEHAVIOR,
  INITIAL_BUS_ROUTES,
  INITIAL_HOMEWORK,
  INITIAL_MESSAGES,
  INITIAL_NOTICES,
  INITIAL_PERMISSIONS,
  INITIAL_RECEIPTS,
  INITIAL_RESULTS,
  INITIAL_STAFF,
  INITIAL_STUDENTS,
  INITIAL_SUBMISSIONS,
  INITIAL_TIMETABLE,
  MAX_ATTENDANCE_EDIT_DAYS,
  resolveTermFromDate,
  SCHOOL_TENANTS,
} from "./erp-seed";
import {
  DEFAULT_HALL_TICKET_SCHEDULE,
  INITIAL_ACADEMIC_CALENDAR,
  INITIAL_ASSIGNMENTS,
  INITIAL_BIOMETRIC_RECORDS,
  INITIAL_DOUBTS,
  INITIAL_FACULTY_PROFILE,
  INITIAL_FACULTY_QUIZ_ATTEMPTS,
  INITIAL_FACULTY_SETTINGS,
  INITIAL_GRIEVANCES,
  INITIAL_HALL_TICKETS,
  INITIAL_LEAVES,
  INITIAL_LESSON_PLANS,
  INITIAL_LIBRARY_BOOKS,
  INITIAL_MATERIALS,
  INITIAL_NOTIFICATIONS,
  INITIAL_QUIZ_ATTEMPTS,
  INITIAL_QUIZZES,
  INITIAL_SALARY_RECORDS,
  INITIAL_SUBSTITUTIONS,
  INITIAL_SUPPORT_TICKETS,
  INITIAL_TEACHER_FEEDBACK,
  ONLINE_CLASSES,
  PRACTICE_QUIZ,
  type AcademicCalendarEvent,
  type AppNotification,
  type BiometricAttendanceRecord,
  type BiometricPunchDetail,
  type FacultyProfile,
  type FacultyQuiz,
  type FacultyQuizAttempt,
  type FacultySettings,
  type GrievanceItem,
  type HallTicketRecord,
  type LeaveRequestItem,
  type LessonPlan,
  type LibraryBook,
  type OnlineClassSession,
  type QuizAttempt,
  type QuizMcqQuestion,
  type QuizQuestion,
  type SalaryRecord,
  type StudentAssignment,
  type StudentDoubt,
  type StudyMaterial,
  type SubstitutionRecord,
  type SupportTicket,
  type TeacherFeedbackItem,
} from "./erp-services-data";
import { resolveFacultyAccess, type ResolvedFacultyAccess } from "./faculty-access";
import { isPortalRoleEnabled, normalizeActivePortalRole, type ActivePortalRole } from "./portal-routing";
import type {
  AdmissionEnquiry,
  AssignmentSubmission,
  AttendanceBatchMeta,
  AttendanceEditLog,
  AttendanceEditRequest,
  AttendanceSession,
  AttendanceStatus,
  AttendanceTerm,
  BehaviorRating,
  BehaviorRecord,
  BusRoute,
  DailyAttendanceEntry,
  ErpSession,
  ExamCode,
  ExamResult,
  FaAssessment,
  FaMarkEntry,
  FeeReceipt,
  HomeworkItem,
  HomeworkReviewStatus,
  NoticeItem,
  NoticePriority,
  ParentMessage,
  RolePermission,
  SchoolTenant,
  SchoolThemeId,
  StaffMember,
  StudentProfile,
  TimetableSlot,
  UserRole,
} from "./erp-types";

const STORAGE_KEY = "merlinflow_erp_fresh_v1";
const RESET_EPOCH_KEY = "merlinflow_erp_reset_epoch";
const VIEWPORT_KEY = "merlinflow_viewport_v1";

function getSyncUrl(path: string): string {
  const configuredBase = (import.meta.env as { VITE_SYNC_API_BASE?: string }).VITE_SYNC_API_BASE;
  if (typeof configuredBase === "string" && configuredBase.trim()) {
    return `${configuredBase.trim().replace(/\/$/, "")}${path}`;
  }
  return path;
}

export const MONTHLY_ATTENDANCE_EDIT_LIMIT = 3;

export type ViewportPreset = "android" | "phone" | "desktop";
export type ViewMode = "mobile" | "desktop";

export interface SaveAttendanceResult {
  ok: boolean;
  mode: "uploaded" | "reuploaded" | "blocked";
  term: AttendanceTerm;
  editsUsed: number;
  usedAdminApproval?: boolean;
  reason?: string;
}

export interface StudentSettings {
  preferredTheme: SchoolThemeId;
  examAlerts: boolean;
  busAlerts: boolean;
  homeworkReminders: boolean;
  attendanceWarnings: boolean;
  weeklyDigest: boolean;
  attendanceTarget: 75 | 80 | 85 | 90;
  preferredLanguage: "English" | "Telugu" | "Hindi";
}

export const DEFAULT_STUDENT_SETTINGS: StudentSettings = {
  preferredTheme: "merlin",
  examAlerts: true,
  busAlerts: true,
  homeworkReminders: true,
  attendanceWarnings: true,
  weeklyDigest: false,
  attendanceTarget: 75,
  preferredLanguage: "English",
};

function normalizeHomeworkList(homework?: HomeworkItem[]): HomeworkItem[] {
  if (!Array.isArray(homework)) return [];
  return homework.map((item) => {
    const reviewStatus: HomeworkReviewStatus =
      item.reviewStatus ?? (item.completed ? "done" : "pending");
    return {
      ...item,
      reviewStatus,
      completed: reviewStatus === "done",
    };
  });
}

function normalizeLeaves(leaves?: LeaveRequestItem[]): LeaveRequestItem[] {
  if (!Array.isArray(leaves)) return [];
  return leaves.map((l) => ({
    ...l,
    returnDate: l.returnDate ?? l.toDate,
  }));
}

function normalizeStudentProfiles(students?: StudentProfile[]): StudentProfile[] {
  if (!Array.isArray(students)) return [];
  return students.map((s) => ({
    ...s,
    email: s.email ?? `${s.name.toLowerCase().replace(/\s+/g, ".")}@merlinflow.edu.in`,
    dateOfBirth: s.dateOfBirth ?? "",
    gender: s.gender ?? "Not specified",
    house: s.house ?? "Sapphire Blue",
    address: s.address ?? "",
    guardianEmail: s.guardianEmail ?? "",
    busStop: s.busStop ?? "",
  }));
}

function normalizeNotices(notices?: NoticeItem[]): NoticeItem[] {
  if (!Array.isArray(notices)) return [];
  const seenIds = new Set<string>();
  const updated: NoticeItem[] = [];
  for (const n of notices) {
    if (seenIds.has(n.id)) continue;
    seenIds.add(n.id);
    updated.push({
      ...n,
      priority:
        n.priority ?? (n.category === "Exam" ? "High" : n.category === "Fee" ? "Medium" : "Low"),
    });
  }
  return updated;
}

export const EMPTY_FACULTY_PROFILE: FacultyProfile = {
  empId: "",
  name: "",
  designation: "Teacher",
  department: "Academics",
  classTeacherOf: "",
  subjectsTaught: "",
  assignedClasses: "",
  phone: "",
  email: "",
  officeHours: "",
  qualification: "",
  bio: "",
};

function buildFacultyProfileFromStaff(member: StaffMember): FacultyProfile {
  const subjects =
    member.teachingSubjects && member.teachingSubjects.length > 0
      ? member.teachingSubjects.join(", ")
      : member.subject;
  return {
    empId: member.empId,
    name: member.name,
    designation: member.isClassTeacher ? "Class Teacher" : "Subject Teacher",
    department: member.category || "Academics",
    classTeacherOf: member.isClassTeacher
      ? (member.classTeacherOf ?? "Class X - A")
      : "None (Subject Teacher)",
    subjectsTaught: subjects,
    assignedClasses: member.classTeacherOf ?? "",
    phone: member.phone,
    email: member.email,
    officeHours: "Mon - Sat, 04:00 PM - 05:00 PM",
    qualification: "",
    bio: "",
  };
}

const DEFAULT_PERIOD_TEMPLATES: Array<{
  day: TimetableSlot["day"];
  time: string;
  room: string;
  tone: TimetableSlot["tone"];
}> = [
  { day: "Mon", time: "09:00 – 09:50 AM", room: "Room 201", tone: "sky" },
  { day: "Tue", time: "10:00 – 10:50 AM", room: "Room 201", tone: "mint" },
  { day: "Wed", time: "09:00 – 09:50 AM", room: "Room 201", tone: "lavender" },
  { day: "Thu", time: "11:10 – 12:00 PM", room: "Room 201", tone: "peach" },
  { day: "Fri", time: "09:00 – 09:50 AM", room: "Room 201", tone: "sky" },
  { day: "Sat", time: "10:00 – 10:50 AM", room: "Room 201", tone: "mint" },
];

function buildDefaultScheduleForTeacher(
  member: StaffMember,
  knownClasses: string[],
): TimetableSlot[] {
  const subjects =
    member.teachingSubjects && member.teachingSubjects.length > 0
      ? member.teachingSubjects
      : [member.subject || "General"];
  const primaryClass = member.classTeacherOf || knownClasses[0] || "Class X - A";
  const targetClasses = Array.from(new Set([primaryClass, ...knownClasses])).filter(Boolean);
  const safeEmp = member.empId.replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase() || "fac";

  return DEFAULT_PERIOD_TEMPLATES.map((tpl, idx) => ({
    id: `tt-${safeEmp}-${idx + 1}-${Date.now()}`,
    day: tpl.day,
    time: tpl.time,
    subject: subjects[idx % subjects.length] ?? member.subject ?? "General",
    className: targetClasses[idx % targetClasses.length] ?? primaryClass,
    room: tpl.room,
    teacher: member.name,
    tone: tpl.tone,
  }));
}

interface ErpDataState {
  session: ErpSession | null;
  students: StudentProfile[];
  attendance: DailyAttendanceEntry[];
  attendanceBatches: AttendanceBatchMeta[];
  attendanceEditLogs: AttendanceEditLog[];
  attendanceEditRequests: AttendanceEditRequest[];
  busRoutes: BusRoute[];
  receipts: FeeReceipt[];
  homework: HomeworkItem[];
  assignmentSubmissions: AssignmentSubmission[];
  results: ExamResult[];
  faMarks: FaMarkEntry[];
  timetable: TimetableSlot[];
  notices: NoticeItem[];
  behavior: BehaviorRecord[];
  messages: ParentMessage[];
  staff: StaffMember[];
  admissions: AdmissionEnquiry[];
  permissions: RolePermission[];
  leaves: LeaveRequestItem[];
  materials: StudyMaterial[];
  studyMaterials: StudyMaterial[];
  libraryBooks: LibraryBook[];
  doubts: StudentDoubt[];
  quizQuestions: QuizQuestion[];
  quizAttempts: QuizAttempt[];
  quizzes: FacultyQuiz[];
  facultyQuizAttempts: FacultyQuizAttempt[];
  teacherFeedbacks: TeacherFeedbackItem[];
  grievances: GrievanceItem[];
  assignments: StudentAssignment[];
  notifications: AppNotification[];
  studentSettings: StudentSettings;
  lessonPlans: LessonPlan[];
  onlineClasses: OnlineClassSession[];
  facultyProfile: FacultyProfile;
  biometricRecords: BiometricAttendanceRecord[];
  salaryRecords: SalaryRecord[];
  hallTickets: HallTicketRecord[];
  academicCalendar: AcademicCalendarEvent[];
  substitutions: SubstitutionRecord[];
  supportTickets: SupportTicket[];
  facultySettings: FacultySettings;
}

export const DEFAULT_STATE: ErpDataState = {
  session: null,
  students: [],
  attendance: [],
  attendanceBatches: [],
  attendanceEditLogs: [],
  attendanceEditRequests: [],
  busRoutes: [],
  receipts: [],
  homework: [],
  assignmentSubmissions: [],
  results: [],
  faMarks: [],
  timetable: [],
  notices: [],
  behavior: [],
  messages: [],
  staff: [],
  admissions: [],
  permissions: INITIAL_PERMISSIONS,
  leaves: [],
  materials: [],
  studyMaterials: [],
  libraryBooks: [],
  doubts: [],
  quizQuestions: PRACTICE_QUIZ,
  quizAttempts: [],
  quizzes: [],
  facultyQuizAttempts: [],
  teacherFeedbacks: [],
  grievances: [],
  assignments: [],
  notifications: [],
  studentSettings: DEFAULT_STUDENT_SETTINGS,
  lessonPlans: [],
  onlineClasses: [],
  facultyProfile: EMPTY_FACULTY_PROFILE,
  biometricRecords: [],
  salaryRecords: [],
  hallTickets: [],
  academicCalendar: [],
  substitutions: [],
  supportTickets: [],
  facultySettings: INITIAL_FACULTY_SETTINGS,
};

export const DEMO_SEED_STATE: ErpDataState = {
  session: null,
  students: INITIAL_STUDENTS,
  attendance: INITIAL_ATTENDANCE,
  attendanceBatches: buildInitialAttendanceBatches(INITIAL_STUDENTS, INITIAL_ATTENDANCE),
  attendanceEditLogs: [],
  attendanceEditRequests: [],
  busRoutes: INITIAL_BUS_ROUTES,
  receipts: INITIAL_RECEIPTS,
  homework: INITIAL_HOMEWORK,
  assignmentSubmissions: INITIAL_SUBMISSIONS,
  results: INITIAL_RESULTS,
  faMarks: buildInitialFaMarks(INITIAL_STUDENTS, INITIAL_RESULTS),
  timetable: INITIAL_TIMETABLE,
  notices: INITIAL_NOTICES,
  behavior: INITIAL_BEHAVIOR,
  messages: INITIAL_MESSAGES,
  staff: INITIAL_STAFF,
  admissions: INITIAL_ADMISSIONS,
  permissions: INITIAL_PERMISSIONS,
  leaves: INITIAL_LEAVES,
  materials: INITIAL_MATERIALS,
  studyMaterials: INITIAL_MATERIALS,
  libraryBooks: INITIAL_LIBRARY_BOOKS,
  doubts: INITIAL_DOUBTS,
  quizQuestions: PRACTICE_QUIZ,
  quizAttempts: INITIAL_QUIZ_ATTEMPTS,
  quizzes: INITIAL_QUIZZES,
  facultyQuizAttempts: INITIAL_FACULTY_QUIZ_ATTEMPTS,
  teacherFeedbacks: INITIAL_TEACHER_FEEDBACK,
  grievances: INITIAL_GRIEVANCES,
  assignments: INITIAL_ASSIGNMENTS,
  notifications: INITIAL_NOTIFICATIONS,
  studentSettings: DEFAULT_STUDENT_SETTINGS,
  lessonPlans: INITIAL_LESSON_PLANS,
  onlineClasses: ONLINE_CLASSES,
  facultyProfile: INITIAL_FACULTY_PROFILE,
  biometricRecords: INITIAL_BIOMETRIC_RECORDS,
  salaryRecords: INITIAL_SALARY_RECORDS,
  hallTickets: INITIAL_HALL_TICKETS,
  academicCalendar: INITIAL_ACADEMIC_CALENDAR,
  substitutions: INITIAL_SUBSTITUTIONS,
  supportTickets: INITIAL_SUPPORT_TICKETS,
  facultySettings: INITIAL_FACULTY_SETTINGS,
};

interface ErpContextValue extends ErpDataState {
  hydrated: boolean;
  viewport: ViewportPreset;
  setViewport: (preset: ViewportPreset) => void;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  school: SchoolTenant;
  login: (schoolCode: string, role: UserRole) => void;
  loginWithProfile: (input: {
    schoolCode: string;
    role: ActivePortalRole;
    profileId: string;
  }) => void;
  createStudentProfile: (input: {
    name: string;
    className: string;
    rollNo?: number;
    admissionNo?: string;
    parentPhone?: string;
    email?: string;
    feePending?: number;
  }) => StudentProfile;
  createTeacherProfile: (input: {
    name: string;
    empId?: string;
    teachingSubjects: string[];
    isClassTeacher: boolean;
    classTeacherOf?: string;
    phone?: string;
    email?: string;
  }) => StaffMember;
  clearAllData: () => void;
  logout: () => void;
  setActiveChild: (childId: string) => void;
  payFee: (
    studentId: string,
    amount: number,
    mode: FeeReceipt["mode"],
    title?: string,
  ) => FeeReceipt;
  toggleHomework: (id: string) => void;
  toggleStudentHomeworkReview: (id: string) => void;
  reviewHomework: (id: string, nextStatus: HomeworkReviewStatus) => void;
  addHomework: (
    item: Omit<HomeworkItem, "id" | "completed" | "reviewStatus"> & {
      reviewStatus?: HomeworkReviewStatus;
    },
  ) => void;
  submitAssignmentWork: (input: {
    assignmentId: string;
    studentId: string;
    workNote: string;
    attachmentName: string;
    attachmentUrl?: string;
    attachmentType?: string;
  }) => void;
  reviewAssignmentSubmission: (
    submissionId: string,
    decision: "approved" | "rejected",
    remark?: string,
  ) => void;
  saveAttendanceBatch: (
    date: string,
    session: AttendanceSession,
    updates: Record<string, AttendanceStatus>,
    className?: string,
  ) => SaveAttendanceResult;
  requestAttendanceEdit: (input: {
    className: string;
    date: string;
    session: AttendanceSession;
    reason: string;
    studentId?: string;
    studentName?: string;
    requestedStatus?: AttendanceStatus;
  }) => AttendanceEditRequest | null;
  resolveAttendanceEditRequest: (requestId: string, decision: "approved" | "rejected") => void;
  saveMarks: (studentId: string, subject: string, marks: number, examCode?: ExamCode) => void;
  saveFaMarksBatch: (input: {
    className: string;
    subject: string;
    term: AttendanceTerm;
    fa: FaAssessment;
    maxMarks: number;
    scores: Record<string, number>;
  }) => void;
  addBehavior: (item: Omit<BehaviorRecord, "id" | "date" | "updatedAt">) => void;
  updateBehavior: (
    id: string,
    updates: {
      type: BehaviorRecord["type"];
      performanceCategory: string;
      rating: BehaviorRating;
      description: string;
    },
  ) => void;
  replyParentMessage: (threadId: string, text: string) => void;
  sendStudentParentMessage: (studentId: string, text: string) => string;
  replyAsStudentMessage: (studentId: string, text: string) => string;
  editFacultyMessage: (threadId: string, messageId: string, text: string) => void;
  deleteFacultyMessage: (threadId: string, messageId: string) => void;
  addStudent: (student: Omit<StudentProfile, "id" | "attendancePct" | "feePaid" | "status">) => void;
  addStaff: (member: Omit<StaffMember, "id" | "status">) => void;
  addAdmission: (enquiry: Omit<AdmissionEnquiry, "id" | "date" | "stage">) => void;
  advanceAdmissionStage: (id: string) => void;
  addNotice: (notice: Omit<NoticeItem, "id" | "date" | "priority"> & { priority?: NoticePriority }) => void;
  togglePermission: (role: RolePermission["role"], key: keyof Omit<RolePermission, "role">) => void;
  addLeaveRequest: (item: Omit<LeaveRequestItem, "id" | "status">) => void;
  updateLeaveStatus: (id: string, status: LeaveRequestItem["status"]) => void;
  addStudyMaterial: (
    item: Omit<StudyMaterial, "id" | "date" | "uploadedBy"> & { uploadedBy?: string },
  ) => void;
  updateStudyMaterial: (
    id: string,
    updates: {
      className: string;
      subject: string;
      title: string;
      type: StudyMaterial["type"];
      youtubeUrl?: string;
      pdfName?: string;
      pdfUrl?: string;
      description?: string;
    },
  ) => void;
  requestLibraryBookAction: (
    id: string,
    action: "take" | "return",
    studentName: string,
    dueDate?: string,
  ) => void;
  cancelLibraryBookRequest: (id: string) => void;
  reviewLibraryBookRequest: (id: string, decision: "accept" | "reject") => void;
  librarianUpdateBook: (
    id: string,
    updates: {
      status: LibraryBook["status"];
      issuedTo?: string;
      dueDate?: string;
      fine?: number;
    },
  ) => void;
  addStudentDoubt: (item: Omit<StudentDoubt, "id" | "status" | "time">) => void;
  replyStudentDoubt: (
    id: string,
    reply: string | { text?: string; photoName?: string; photoUrl?: string },
  ) => void;
  addQuizAttempt: (attempt: Omit<QuizAttempt, "id" | "date"> & { date?: string }) => QuizAttempt;
  addQuizQuestion: (question: Omit<QuizQuestion, "id">) => void;
  addTeacherFeedback: (item: Omit<TeacherFeedbackItem, "id" | "date" | "status">) => void;
  acknowledgeTeacherFeedback: (id: string) => void;
  addGrievance: (item: Omit<GrievanceItem, "id" | "status" | "date">) => void;
  resetStudentFeeDue: (studentId: string, pendingAmount?: number) => void;
  submitAssignment: (
    id: string,
    payload: { submissionNote?: string; fileName?: string; fileUrl?: string },
  ) => void;
  gradeAssignment: (id: string, obtainedMarks: number, teacherRemark?: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateStudentProfile: (
    studentId: string,
    updates: Partial<
      Pick<
        StudentProfile,
        "parentPhone" | "email" | "guardianEmail" | "address" | "bloodGroup" | "busStop"
      >
    >,
  ) => void;
  updateStudentSettings: (updates: Partial<StudentSettings>) => void;
  resetDemoData: () => void;
  addLessonPlan: (input: Omit<LessonPlan, "id" | "progress" | "status">) => void;
  updateLessonPlanProgress: (id: string, progress: number) => void;
  addOnlineClass: (
    input: Omit<OnlineClassSession, "id" | "status" | "createdBy">,
  ) => void;
  updateOnlineClassLink: (
    id: string,
    updates: {
      platform: OnlineClassSession["platform"];
      link: string;
      date?: string;
      time?: string;
    },
  ) => void;
  startOnlineClass: (id: string) => void;
  updateFacultyProfile: (updates: Partial<FacultyProfile>) => void;
  facultyAccess: ResolvedFacultyAccess;
  updateStaffRoleAccess: (
    staffId: string,
    updates: {
      isClassTeacher: boolean;
      classTeacherOf?: string;
      teachingSubjects: string[];
    },
  ) => void;
  createQuiz: (input: {
    className: string;
    subject: string;
    unit: string;
    topic: string;
    title: string;
    questions: Omit<QuizMcqQuestion, "id">[];
  }) => string;
  submitQuizAttempt: (input: {
    quizId: string;
    studentId: string;
    answers: number[];
  }) => FacultyQuizAttempt | null;
  punchBiometric: (input: {
    punchType: "checkIn" | "checkOut";
    latitude: number;
    longitude: number;
    photoUrl: string;
    timeLabel?: string;
    dateIso?: string;
  }) => { ok: boolean; distanceMeters: number; reason?: string };
  submitFacultyLeave: (input: {
    type: string;
    fromDate: string;
    toDate: string;
    reason: string;
    details?: string;
    proofName?: string;
    proofUrl?: string;
    substitute?: string;
  }) => void;
  submitStudentLeave: (input: {
    studentId: string;
    type: string;
    fromDate: string;
    toDate: string;
    reason: string;
    details?: string;
    proofName?: string;
    proofUrl?: string;
  }) => void;
  resolveLeaveRequest: (
    leaveId: string,
    decision: "Approved" | "Rejected",
    remark?: string,
    reviewerName?: string,
  ) => void;
  deleteNotice: (noticeId: string) => void;
  generateHallTicket: (input: {
    studentId: string;
    examTitle?: string;
    examCenter?: string;
    remarks?: string;
  }) => void;
  releaseHallTickets: (studentIds: string[]) => void;
  revokeHallTicket: (ticketId: string) => void;
  issueLibraryBook: (bookId: string, studentId: string, dueDate: string) => void;
  returnLibraryBook: (bookId: string) => void;
  updateBookFine: (bookId: string, fine: number) => void;
  addLibraryBook: (input: {
    title: string;
    author: string;
    isbn: string;
    category?: string;
  }) => void;
  addTimetableSlot: (input: Omit<TimetableSlot, "id">) => TimetableSlot;
  generateTeacherTimetable: (teacherName?: string) => TimetableSlot[];
  addAcademicCalendarEvent: (input: Omit<AcademicCalendarEvent, "id">) => AcademicCalendarEvent;
  createSubstitution: (input: {
    date: string;
    slotId: string;
    substituteTeacher: string;
    mode: SubstitutionRecord["mode"];
    exchangeSlotId?: string;
    reason: string;
  }) => void;
  updateSubstitution: (
    id: string,
    updates: {
      substituteTeacher?: string;
      status?: SubstitutionRecord["status"];
      reason?: string;
    },
  ) => void;
  submitSupportTicket: (input: {
    category: SupportTicket["category"];
    priority: SupportTicket["priority"];
    subject: string;
    description: string;
    attachmentName?: string;
    attachmentUrl?: string;
  }) => void;
  updateSupportTicketStatus: (
    ticketId: string,
    status: SupportTicket["status"],
    adminResponse?: string,
  ) => void;
  updateFacultySettings: (updates: Partial<FacultySettings>) => void;
}

const globalForErp = globalThis as { __MERLIN_ERP_CONTEXT__?: Context<ErpContextValue | null> };
const ErpContext = (globalForErp.__MERLIN_ERP_CONTEXT__ ??= createContext<ErpContextValue | null>(
  null,
));

export function findSchoolByCode(code: string): SchoolTenant | undefined {
  const normalized = code.trim().toUpperCase();
  return SCHOOL_TENANTS.find((s) => s.code === normalized);
}

function isLiveSyncEnabled(hasInitialData: boolean): boolean {
  if (hasInitialData || typeof window === "undefined") return false;
  const forceTestSync = (globalThis as { __MERLIN_FORCE_LIVE_SYNC__?: boolean })
    .__MERLIN_FORCE_LIVE_SYNC__;
  if (!forceTestSync && (import.meta.env as { VITEST?: unknown }).VITEST) return false;
  const hasExplicitSyncBase = Boolean(
    (import.meta.env as { VITE_SYNC_API_BASE?: string }).VITE_SYNC_API_BASE?.trim(),
  );
  if (!hasExplicitSyncBase && !window.location.protocol.startsWith("http")) return false;
  const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !cap?.isNativePlatform?.() || hasExplicitSyncBase;
}

function buildNormalizedFromSnapshot(
  prev: ErpDataState,
  incoming: SharedErpSnapshot,
): ErpDataState {
  const nextStudents = Array.isArray(incoming.students)
    ? normalizeStudentProfiles(incoming.students as StudentProfile[])
    : prev.students;
  const normalizedAttendance = Array.isArray(incoming.attendance)
    ? (incoming.attendance as DailyAttendanceEntry[]).map((entry) => ({
        ...entry,
        term: entry.term ?? getAttendanceTermForDate(entry.date),
      }))
    : prev.attendance;
  const nextResults = Array.isArray(incoming.results)
    ? (incoming.results as ExamResult[])
    : prev.results;
  const nextHomework = Array.isArray(incoming.homework)
    ? normalizeHomeworkList(incoming.homework as HomeworkItem[])
    : prev.homework;
  const nextLeaves = Array.isArray(incoming.leaves)
    ? normalizeLeaves(incoming.leaves as LeaveRequestItem[])
    : prev.leaves;
  const mergedMaterials = (incoming.studyMaterials ?? incoming.materials) as
    | StudyMaterial[]
    | undefined;
  const nextMaterials = Array.isArray(mergedMaterials) ? mergedMaterials : prev.materials;
  const nextNotices = Array.isArray(incoming.notices)
    ? normalizeNotices(incoming.notices as NoticeItem[])
    : prev.notices;
  const nextStaff = Array.isArray(incoming.staff)
    ? (incoming.staff as StaffMember[]).map((s) => ({
        ...s,
        isClassTeacher: s.isClassTeacher ?? false,
        teachingSubjects: s.teachingSubjects ?? (s.subject ? [s.subject] : []),
      }))
    : prev.staff;

  const matchedTeacher =
    prev.session?.role === "faculty"
      ? nextStaff.find(
          (s) => s.empId === prev.session?.userId || s.name === prev.facultyProfile.name,
        )
      : null;

  return {
    ...prev,
    ...(incoming as Partial<ErpDataState>),
    students: nextStudents,
    attendance: normalizedAttendance,
    results: nextResults,
    homework: nextHomework,
    leaves: nextLeaves,
    materials: nextMaterials,
    studyMaterials: nextMaterials,
    notices: nextNotices,
    staff: nextStaff,
    studentSettings: {
      ...DEFAULT_STUDENT_SETTINGS,
      ...((incoming.studentSettings as Partial<StudentSettings> | undefined) ?? {}),
    },
    facultySettings: {
      ...prev.facultySettings,
      ...((incoming.facultySettings as Partial<FacultySettings> | undefined) ?? {}),
    },
    facultyProfile: matchedTeacher ? buildFacultyProfileFromStaff(matchedTeacher) : prev.facultyProfile,
  };
}

export function ErpProvider({
  children,
  initialData,
}: {
  children: ReactNode;
  initialData?: ErpDataState;
}) {
  const baseState = initialData ?? DEFAULT_STATE;
  const syncEnabled = isLiveSyncEnabled(Boolean(initialData));
  const [state, setState] = useState<ErpDataState>(baseState);
  const [viewport, setViewportState] = useState<ViewportPreset>("phone");
  const [hydrated, setHydrated] = useState(false);

  const serverVersionRef = useRef<number>(0);
  const resetEpochRef = useRef<number>(0);
  const activeRoleRef = useRef<UserRole | null>(baseState.session?.role ?? null);
  const lastSyncedSnapshotRef = useRef<SharedErpSnapshot>(extractSharedSnapshot(baseState));
  const lastSyncedSharedJsonRef = useRef<string>(
    stableStringify(extractSharedSnapshot(baseState)),
  );
  const pushInFlightRef = useRef<boolean>(false);
  const queuedPushRef = useRef<{ json: string; data: SharedErpSnapshot } | null>(null);

  useEffect(() => {
    activeRoleRef.current = state.session?.role ?? null;
  }, [state.session]);

  const assertAdminProvisioning = useCallback(() => {
    const activeRole = activeRoleRef.current ?? state.session?.role ?? null;
    if (activeRole !== "admin") {
      throw new Error(
        "Strict policy: only School Admin can create or add Student and Faculty profiles.",
      );
    }
  }, [state.session?.role]);

  const viewMode: ViewMode = viewport === "desktop" ? "desktop" : "mobile";

  const persistResetEpoch = useCallback((epoch: number) => {
    if (epoch <= 0) return;
    try {
      window.localStorage.setItem(RESET_EPOCH_KEY, String(epoch));
    } catch {
      // ignore storage errors
    }
  }, []);

  const applyServerEnvelope = useCallback(
    (
      envelope: LiveSyncServerEnvelope,
      options?: { isInitial?: boolean; storedResetEpoch?: number },
    ) => {
      serverVersionRef.current = envelope.version;
      const prevEpoch = options?.isInitial
        ? (options.storedResetEpoch ?? 0)
        : resetEpochRef.current;
      const isNewReset =
        envelope.resetEpoch > 0 &&
        (prevEpoch > 0 ? envelope.resetEpoch > prevEpoch : !options?.isInitial);

      if (envelope.resetEpoch > 0) {
        resetEpochRef.current = envelope.resetEpoch;
        persistResetEpoch(envelope.resetEpoch);
      }

      const syncBase = lastSyncedSnapshotRef.current;

      if (!envelope.data) {
        if (isNewReset) {
          const resetSnapshot = extractSharedSnapshot(DEFAULT_STATE);
          lastSyncedSnapshotRef.current = resetSnapshot;
          lastSyncedSharedJsonRef.current = stableStringify(resetSnapshot);
          setState(DEFAULT_STATE);
          try {
            window.localStorage.removeItem(STORAGE_KEY);
          } catch {
            // ignore storage errors
          }
        }
        return;
      }

      const normalizedServer = buildNormalizedFromSnapshot(DEFAULT_STATE, envelope.data);
      const nextBaseSnapshot = extractSharedSnapshot(normalizedServer);
      lastSyncedSnapshotRef.current = nextBaseSnapshot;
      lastSyncedSharedJsonRef.current = stableStringify(nextBaseSnapshot);

      setState((prev) => {
        const fromServer = buildNormalizedFromSnapshot(prev, envelope.data!);
        const serverSnapshot = extractSharedSnapshot(fromServer);
        const prevSnapshot = extractSharedSnapshot(prev);

        const nextShared = isNewReset
          ? serverSnapshot
          : options?.isInitial
            ? resolveConcurrentSnapshotMerge(null, serverSnapshot, prevSnapshot)
            : resolveConcurrentSnapshotMerge(
                syncBase,
                serverSnapshot,
                prevSnapshot,
              );

        const next = buildNormalizedFromSnapshot(prev, nextShared);

        let nextSession = next.session;
        if (isNewReset && nextSession) {
          const stillExists =
            nextSession.role === "student"
              ? next.students.some((s) => s.id === nextSession?.userId)
              : next.staff.some((s) => s.empId === nextSession?.userId);
          if (!stillExists) {
            nextSession = null;
          }
        }

        return {
          ...next,
          session: nextSession,
        };
      });
    },
    [persistResetEpoch],
  );

  useEffect(() => {
    let localLoaded: ErpDataState = baseState;
    let storedResetEpoch = 0;
    try {
      const savedEpochRaw = window.localStorage.getItem(RESET_EPOCH_KEY);
      if (savedEpochRaw) {
        const parsedEpoch = Number(savedEpochRaw);
        if (Number.isFinite(parsedEpoch) && parsedEpoch > 0) {
          storedResetEpoch = parsedEpoch;
          resetEpochRef.current = parsedEpoch;
        }
      }
      const currentRaw = window.localStorage.getItem(STORAGE_KEY);
      if (currentRaw) {
        const parsed = JSON.parse(currentRaw) as Partial<ErpDataState>;
        const nextState = buildNormalizedFromSnapshot(baseState, parsed as SharedErpSnapshot);
        localLoaded = {
          ...nextState,
          session:
            parsed.session && isPortalRoleEnabled(parsed.session.role) ? parsed.session : null,
          facultyProfile: parsed.facultyProfile ?? nextState.facultyProfile,
          assignmentSubmissions: (
            parsed.assignmentSubmissions ?? nextState.assignmentSubmissions
          ).map((sub) => ({
            ...sub,
            submittedDate: sub.submittedDate ?? getLocalTodayIso(),
          })),
          messages: (parsed.messages ?? nextState.messages).map((thread) => ({
            ...thread,
            messages: thread.messages.map((msg, idx) => ({
              ...msg,
              id: msg.id ?? `${thread.id}-msg-${idx}`,
            })),
          })),
        };
        activeRoleRef.current = localLoaded.session?.role ?? null;
        setState(localLoaded);
      }
      const savedViewport = window.localStorage.getItem(VIEWPORT_KEY);
      if (savedViewport === "android" || savedViewport === "phone" || savedViewport === "desktop") {
        setViewportState(savedViewport);
      }
    } catch {
      // ignore corrupted storage
    }

    if (!syncEnabled) {
      setHydrated(true);
      return;
    }

    let cancelled = false;
    const syncInitial = async () => {
      try {
        const resp = await fetch(getSyncUrl("/api/erp-sync"), { cache: "no-store" });
        if (!resp.ok || cancelled) return;
        const envelope = (await resp.json()) as LiveSyncServerEnvelope;
        if (cancelled) return;
        serverVersionRef.current = envelope.version;
        if (envelope.resetEpoch > 0) {
          persistResetEpoch(envelope.resetEpoch);
        }

        if (envelope.data) {
          applyServerEnvelope(envelope, { isInitial: true, storedResetEpoch });
        } else {
          const isExplicitRemoteReset =
            storedResetEpoch > 0 && envelope.resetEpoch > storedResetEpoch;
          if (isExplicitRemoteReset) {
            applyServerEnvelope(envelope, { isInitial: true, storedResetEpoch });
          } else {
            resetEpochRef.current = envelope.resetEpoch;
            const localSnapshot = extractSharedSnapshot(localLoaded);
            if (hasMeaningfulSharedData(localSnapshot)) {
              lastSyncedSnapshotRef.current = localSnapshot;
              lastSyncedSharedJsonRef.current = stableStringify(localSnapshot);
              const pushResp = await fetch(getSyncUrl("/api/erp-sync"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  baseVersion: envelope.version,
                  resetEpoch: envelope.resetEpoch,
                  data: localSnapshot,
                }),
              });
              if (pushResp.ok && !cancelled) {
                const saved = (await pushResp.json()) as LiveSyncServerEnvelope;
                serverVersionRef.current = saved.version;
                resetEpochRef.current = saved.resetEpoch;
                persistResetEpoch(saved.resetEpoch);
              }
            } else {
              lastSyncedSnapshotRef.current = localSnapshot;
              lastSyncedSharedJsonRef.current = stableStringify(localSnapshot);
            }
          }
        }
      } catch {
        // Offline / standalone fallback works seamlessly via localStorage
      } finally {
        if (!cancelled) setHydrated(true);
      }
    };
    void syncInitial();

    return () => {
      cancelled = true;
    };
  }, [applyServerEnvelope, baseState, persistResetEpoch, syncEnabled]);

  useEffect(() => {
    document.documentElement.setAttribute("data-view-mode", viewMode);
  }, [viewMode]);

  const setViewport = (preset: ViewportPreset) => {
    setViewportState(preset);
    try {
      window.localStorage.setItem(VIEWPORT_KEY, preset);
    } catch {
      // ignore storage errors
    }
  };

  const setViewMode = (mode: ViewMode) => {
    setViewport(mode === "desktop" ? "desktop" : "phone");
  };

  const flushSyncQueue = useCallback(() => {
    if (pushInFlightRef.current || !queuedPushRef.current) return;
    const job = queuedPushRef.current;
    queuedPushRef.current = null;
    pushInFlightRef.current = true;
    lastSyncedSharedJsonRef.current = job.json;

    void fetch(getSyncUrl("/api/erp-sync"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseVersion: serverVersionRef.current,
        resetEpoch: resetEpochRef.current,
        data: job.data,
      }),
    })
      .then(async (resp) => {
        if (!resp.ok) return;
        const payload = (await resp.json()) as LiveSyncServerEnvelope & { staleReset?: boolean };
        if (payload.staleReset) {
          queuedPushRef.current = null;
          applyServerEnvelope(payload);
          return;
        }
        serverVersionRef.current = payload.version;
        if (payload.resetEpoch > 0) {
          resetEpochRef.current = payload.resetEpoch;
          persistResetEpoch(payload.resetEpoch);
        }
        if (payload.data) {
          const normalizedServer = buildNormalizedFromSnapshot(DEFAULT_STATE, payload.data);
          const nextBaseSnapshot = extractSharedSnapshot(normalizedServer);
          const mergedCanonical = stableStringify(nextBaseSnapshot);
          lastSyncedSnapshotRef.current = nextBaseSnapshot;
          lastSyncedSharedJsonRef.current = mergedCanonical;
          if (!queuedPushRef.current && mergedCanonical !== job.json) {
            applyServerEnvelope(payload);
          }
        }
      })
      .catch(() => {
        // Offline fallback retains localStorage state
      })
      .finally(() => {
        pushInFlightRef.current = false;
        if (queuedPushRef.current) {
          flushSyncQueue();
        }
      });
  }, [applyServerEnvelope, persistResetEpoch]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }

    if (!syncEnabled) return;
    const shared = extractSharedSnapshot(state);
    const sharedJson = stableStringify(shared);
    if (sharedJson === lastSyncedSharedJsonRef.current) return;

    queuedPushRef.current = { json: sharedJson, data: shared };
    flushSyncQueue();
  }, [state, hydrated, syncEnabled, flushSyncQueue]);

  useEffect(() => {
    if (!hydrated || !syncEnabled) return;
    let active = true;

    const pollNow = async () => {
      if (!active || pushInFlightRef.current) return;
      try {
        const resp = await fetch(getSyncUrl(`/api/erp-sync?since=${serverVersionRef.current}`), {
          cache: "no-store",
        });
        if (!resp.ok || !active) return;
        const payload = (await resp.json()) as LiveSyncServerEnvelope & { unchanged?: boolean };
        if (!active || payload.unchanged) return;
        if (
          payload.version > serverVersionRef.current ||
          payload.resetEpoch > resetEpochRef.current
        ) {
          applyServerEnvelope(payload);
        }
      } catch {
        // ignore transient poll errors
      }
    };

    let eventSource: EventSource | null = null;
    if (typeof EventSource !== "undefined") {
      try {
        eventSource = new EventSource(getSyncUrl("/api/erp-sync/stream"));
        eventSource.addEventListener("sync", (event) => {
          if (!active || pushInFlightRef.current) return;
          try {
            const envelope = JSON.parse((event as MessageEvent<string>).data) as LiveSyncServerEnvelope;
            if (
              envelope.version > serverVersionRef.current ||
              envelope.resetEpoch > resetEpochRef.current
            ) {
              applyServerEnvelope(envelope);
            }
          } catch {
            // ignore malformed SSE frame
          }
        });
      } catch {
        eventSource = null;
      }
    }

    const timer = window.setInterval(() => {
      if (!eventSource || eventSource.readyState !== EventSource.OPEN) {
        void pollNow();
      }
    }, 1500);
    const handleFocus = () => {
      void pollNow();
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
      eventSource?.close();
    };
  }, [hydrated, syncEnabled, applyServerEnvelope]);

  const school = findSchoolByCode(state.session?.schoolCode ?? "MERLIN01") ?? SCHOOL_TENANTS[0]!;

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-school-theme",
      state.studentSettings?.preferredTheme ?? school.theme,
    );
  }, [state.studentSettings?.preferredTheme, school.theme]);

  const login = (schoolCode: string, role: UserRole) => {
    const matched = findSchoolByCode(schoolCode) ?? SCHOOL_TENANTS[0]!;
    const resolvedRole = isPortalRoleEnabled(role) ? role : normalizeActivePortalRole(role);
    activeRoleRef.current = resolvedRole;
    setState((prev) => {
      if (resolvedRole === "admin") {
        return {
          ...prev,
          session: {
            schoolCode: matched.code,
            role: "admin",
            userId: "ADM-1",
            userName: "School Admin",
            activeChildId: prev.students[0]?.id ?? "",
          },
        };
      }
      if (resolvedRole === "faculty") {
        const teacher =
          prev.staff.find((s) => s.empId === prev.facultyProfile.empId) ?? prev.staff[0] ?? null;
        const nextProfile = teacher ? buildFacultyProfileFromStaff(teacher) : prev.facultyProfile;
        return {
          ...prev,
          facultyProfile: nextProfile,
          session: {
            schoolCode: matched.code,
            role: "faculty",
            userId: teacher?.empId ?? nextProfile.empId,
            userName: teacher?.name ?? nextProfile.name,
            activeChildId: prev.students[0]?.id ?? "",
          },
        };
      }
      const student =
        prev.students.find((s) => s.id === prev.session?.activeChildId) ?? prev.students[0] ?? null;
      return {
        ...prev,
        session: {
          schoolCode: matched.code,
          role: "student",
          userId: student?.id ?? "",
          userName: student?.name ?? "",
          activeChildId: student?.id ?? "",
        },
      };
    });
  };

  const loginWithProfile = (input: {
    schoolCode: string;
    role: ActivePortalRole;
    profileId: string;
  }) => {
    const matched = findSchoolByCode(input.schoolCode) ?? SCHOOL_TENANTS[0]!;
    activeRoleRef.current = input.role;
    setState((prev) => {
      if (input.role === "admin") {
        return {
          ...prev,
          session: {
            schoolCode: matched.code,
            role: "admin",
            userId: "ADM-1",
            userName: "School Admin",
            activeChildId: prev.students[0]?.id ?? "",
          },
        };
      }
      if (input.role === "faculty") {
        const teacher =
          prev.staff.find((s) => s.id === input.profileId || s.empId === input.profileId) ??
          prev.staff[0] ??
          null;
        if (!teacher) return prev;
        const nextProfile = buildFacultyProfileFromStaff(teacher);
        const hasTeacherSlots = prev.timetable.some((slot) => slot.teacher === teacher.name);
        const classNames = Array.from(new Set(prev.students.map((s) => s.className)));
        const nextTimetable = hasTeacherSlots
          ? prev.timetable
          : [...prev.timetable, ...buildDefaultScheduleForTeacher(teacher, classNames)];
        return {
          ...prev,
          timetable: nextTimetable,
          facultyProfile: nextProfile,
          session: {
            schoolCode: matched.code,
            role: "faculty",
            userId: teacher.empId,
            userName: teacher.name,
            activeChildId: prev.students[0]?.id ?? "",
          },
        };
      }
      const student =
        prev.students.find((s) => s.id === input.profileId) ?? prev.students[0] ?? null;
      if (!student) return prev;
      return {
        ...prev,
        session: {
          schoolCode: matched.code,
          role: "student",
          userId: student.id,
          userName: student.name,
          activeChildId: student.id,
        },
      };
    });
  };

  const createStudentProfile = (input: {
    name: string;
    className: string;
    rollNo?: number;
    admissionNo?: string;
    parentPhone?: string;
    email?: string;
    feePending?: number;
  }): StudentProfile => {
    assertAdminProvisioning();
    const cleanName = input.name.trim();
    const nextRoll =
      input.rollNo && input.rollNo > 0
        ? input.rollNo
        : state.students.filter((s) => s.className === input.className).length + 1;
    const suffix = String(state.students.length + 101);
    const id = `stu-${Date.now()}-${state.students.length + 1}`;
    const created: StudentProfile = {
      id,
      name: cleanName,
      className: input.className,
      rollNo: nextRoll,
      admissionNo: input.admissionNo?.trim() || `MF2026-${suffix}`,
      parentName: "Parent / Guardian",
      parentPhone: input.parentPhone?.trim() || "",
      email:
        input.email?.trim() ||
        `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@merlinflow.edu.in`,
      guardianEmail: "",
      dateOfBirth: "",
      gender: "Not specified",
      house: "Sapphire Blue",
      address: "",
      bloodGroup: "O+",
      busRouteId: "",
      busStop: "",
      attendancePct: 100,
      feePaid: 0,
      feePending: input.feePending ?? 0,
      status: "active",
    };
    setState((prev) => ({
      ...prev,
      students: [...prev.students, created],
    }));
    return created;
  };

  const createTeacherProfile = (input: {
    name: string;
    empId?: string;
    teachingSubjects: string[];
    isClassTeacher: boolean;
    classTeacherOf?: string;
    phone?: string;
    email?: string;
  }): StaffMember => {
    assertAdminProvisioning();
    const cleanName = input.name.trim();
    const subjects =
      input.teachingSubjects.length > 0 ? input.teachingSubjects : ["Mathematics"];
    const nextEmpId = input.empId?.trim() || `T${101 + state.staff.length}`;
    const member: StaffMember = {
      id: `stf-${Date.now()}-${state.staff.length + 1}`,
      empId: nextEmpId,
      name: cleanName,
      subject: subjects[0] ?? "Mathematics",
      category: "Teaching",
      phone: input.phone?.trim() || "",
      email:
        input.email?.trim() ||
        `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@merlinflow.edu.in`,
      status: "Present",
      isClassTeacher: input.isClassTeacher,
      ...(input.isClassTeacher
        ? { classTeacherOf: input.classTeacherOf || "Class X - A" }
        : {}),
      teachingSubjects: subjects,
    };
    const nextProfile = buildFacultyProfileFromStaff(member);
    setState((prev) => {
      const classNames = Array.from(new Set(prev.students.map((s) => s.className)));
      const hasSlots = prev.timetable.some((slot) => slot.teacher === member.name);
      const nextTimetable = hasSlots
        ? prev.timetable
        : [...prev.timetable, ...buildDefaultScheduleForTeacher(member, classNames)];
      return {
        ...prev,
        staff: [...prev.staff, member],
        timetable: nextTimetable,
        facultyProfile: nextProfile,
      };
    });
    return member;
  };

  const clearAllData = () => {
    activeRoleRef.current = null;
    const emptySnapshot = extractSharedSnapshot(DEFAULT_STATE);
    const emptyJson = stableStringify(emptySnapshot);
    lastSyncedSnapshotRef.current = emptySnapshot;
    lastSyncedSharedJsonRef.current = emptyJson;
    setState(DEFAULT_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    if (syncEnabled) {
      void fetch(getSyncUrl("/api/erp-sync"), { method: "DELETE" })
        .then(async (resp) => {
          if (!resp.ok) return;
          const envelope = (await resp.json()) as LiveSyncServerEnvelope;
          serverVersionRef.current = envelope.version;
          resetEpochRef.current = envelope.resetEpoch;
          persistResetEpoch(envelope.resetEpoch);
        })
        .catch(() => {
          // ignore offline clear errors
        });
    }
  };

  const logout = () => {
    activeRoleRef.current = null;
    setState((prev) => ({ ...prev, session: null }));
  };

  const setActiveChild = (childId: string) =>
    setState((prev) => ({
      ...prev,
      session: prev.session
        ? { ...prev.session, activeChildId: childId }
        : {
            schoolCode: "MERLIN01",
            role: "student",
            userId: childId,
            userName: prev.students.find((s) => s.id === childId)?.name ?? "",
            activeChildId: childId,
          },
    }));

  const payFee = (
    studentId: string,
    amount: number,
    mode: FeeReceipt["mode"],
    title = "Online Fee Payment",
  ): FeeReceipt => {
    const receipt: FeeReceipt = {
      id: `rec-${Date.now()}`,
      receiptNo: `MF26${Math.floor(1000 + Math.random() * 9000)}`,
      studentId,
      title,
      amount,
      date: "04 Dec 2026",
      mode,
      status: "Paid",
    };
    setState((prev) => ({
      ...prev,
      receipts: [receipt, ...prev.receipts],
      students: prev.students.map((s) =>
        s.id === studentId
          ? { ...s, feePaid: s.feePaid + amount, feePending: Math.max(0, s.feePending - amount) }
          : s,
      ),
      notifications: [
        {
          id: `notif-${Date.now()}`,
          category: "Fees",
          title: `Fee Receipt #${receipt.receiptNo} Generated`,
          body: `${title}: ₹${amount.toLocaleString("en-IN")} received via ${mode}.`,
          time: "Just now",
          read: false,
          target: "fees",
        },
        ...prev.notifications,
      ],
    }));
    return receipt;
  };

  const toggleStudentHomeworkReview = (id: string) =>
    setState((prev) => ({
      ...prev,
      homework: prev.homework.map((h) => {
        if (h.id !== id || h.reviewStatus === "done") return h;
        const nextStatus: HomeworkReviewStatus =
          h.reviewStatus === "in_review" ? "pending" : "in_review";
        return { ...h, reviewStatus: nextStatus, completed: false };
      }),
    }));

  const reviewHomework = (id: string, nextStatus: HomeworkReviewStatus) =>
    setState((prev) => ({
      ...prev,
      homework: prev.homework.map((h) =>
        h.id === id ? { ...h, reviewStatus: nextStatus, completed: nextStatus === "done" } : h,
      ),
    }));

  const toggleHomework = (id: string) =>
    setState((prev) => ({
      ...prev,
      homework: prev.homework.map((h) => {
        if (h.id !== id) return h;
        const nextCompleted = !h.completed;
        return {
          ...h,
          completed: nextCompleted,
          reviewStatus: nextCompleted ? "done" : "pending",
        };
      }),
    }));

  const addHomework = (
    item: Omit<HomeworkItem, "id" | "completed" | "reviewStatus"> & {
      reviewStatus?: HomeworkReviewStatus;
    },
  ) =>
    setState((prev) => {
      const hwId = `hw-${Date.now()}`;
      return {
        ...prev,
        homework: [
          {
            ...item,
            id: hwId,
            completed: item.reviewStatus === "done",
            reviewStatus: item.reviewStatus ?? "pending",
          },
          ...prev.homework,
        ],
        assignments: [
          {
            id: `asg-${hwId}`,
            subject: item.subject,
            className: item.className,
            title: item.title,
            instructions: item.description,
            dueDate: item.dueDate,
            type: "Problem Set",
            maxMarks: 10,
            assignedBy: prev.facultyProfile.name || "Subject Teacher",
            status: "Pending",
          },
          ...prev.assignments,
        ],
        notifications: [
          {
            id: `notif-${hwId}`,
            category: "Academics",
            title: `New Assignment: ${item.title}`,
            body: `${item.subject} (${item.className}) — Due ${item.dueDate}`,
            time: "Just now",
            read: false,
            target: "assignments",
          },
          ...prev.notifications,
        ],
      };
    });

  const currentSubmissions = state.assignmentSubmissions ?? DEFAULT_STATE.assignmentSubmissions;

  const submitAssignmentWork = (input: {
    assignmentId: string;
    studentId: string;
    workNote: string;
    attachmentName: string;
    attachmentUrl?: string;
    attachmentType?: string;
  }) => {
    const todayIso = getLocalTodayIso();
    const nowLabel = `${formatAttendanceDateLabel(todayIso)} • ${new Date().toLocaleTimeString(
      "en-IN",
      { hour: "2-digit", minute: "2-digit" },
    )}`;

    setState((prev) => {
      const assignment = prev.homework.find((h) => h.id === input.assignmentId);
      const student = prev.students.find((s) => s.id === input.studentId);
      if (!assignment || !student) return prev;

      const prevSubs = prev.assignmentSubmissions ?? DEFAULT_STATE.assignmentSubmissions;
      const existing = prevSubs.find(
        (s) => s.assignmentId === input.assignmentId && s.studentId === input.studentId,
      );

      const nextSub: AssignmentSubmission = {
        id: existing?.id ?? `sub-${Date.now()}`,
        assignmentId: assignment.id,
        studentId: student.id,
        studentName: student.name,
        className: student.className,
        subject: assignment.subject,
        unit: assignment.unit ?? "General Unit",
        topic: assignment.topic ?? assignment.title,
        assignmentTitle: assignment.title,
        workNote: input.workNote.trim() || "Submitted completed assignment work.",
        attachmentName: input.attachmentName.trim() || "student_work.pdf",
        ...(input.attachmentUrl ? { attachmentUrl: input.attachmentUrl } : {}),
        ...(input.attachmentType ? { attachmentType: input.attachmentType } : {}),
        submittedDate: todayIso,
        submittedAt: nowLabel,
        status: "pending",
      };

      const nextSubs = existing
        ? prevSubs.map((s) => (s.id === existing.id ? nextSub : s))
        : [nextSub, ...prevSubs];

      const linkedAssignmentId = `asg-${assignment.id}`;
      return {
        ...prev,
        assignmentSubmissions: nextSubs,
        homework: prev.homework.map((h) =>
          h.id === assignment.id
            ? { ...h, completed: false, reviewStatus: "in_review" }
            : h,
        ),
        assignments: prev.assignments.map((a) =>
          a.id === linkedAssignmentId || a.id === assignment.id
            ? {
                ...a,
                status: "Submitted" as const,
                submittedAt: nowLabel,
                ...(input.workNote.trim() ? { submissionNote: input.workNote.trim() } : {}),
                ...(input.attachmentName.trim() ? { fileName: input.attachmentName.trim() } : {}),
                ...(input.attachmentUrl ? { fileUrl: input.attachmentUrl } : {}),
              }
            : a,
        ),
      };
    });
  };

  const reviewAssignmentSubmission = (
    submissionId: string,
    decision: "approved" | "rejected",
    remark?: string,
  ) => {
    const reviewedAt = formatAttendanceDateLabel(getLocalTodayIso());
    setState((prev) => {
      const prevSubs = prev.assignmentSubmissions ?? DEFAULT_STATE.assignmentSubmissions;
      const targetSub = prevSubs.find((s) => s.id === submissionId);
      const trimmedRemark = remark?.trim();
      const linkedHomeworkId = targetSub?.assignmentId ?? "";
      const linkedAssignmentId = linkedHomeworkId.startsWith("asg-")
        ? linkedHomeworkId
        : `asg-${linkedHomeworkId}`;

      const nextNotifications: AppNotification[] = targetSub
        ? [
            {
              id: `notif-asg-rev-${Date.now()}`,
              category: "Academics",
              title:
                decision === "approved"
                  ? `Assignment Approved: ${targetSub.assignmentTitle}`
                  : `Revision Needed: ${targetSub.assignmentTitle}`,
              body: `${targetSub.subject} submission was ${decision}${trimmedRemark ? ` — ${trimmedRemark}` : "."}`,
              time: "Just now",
              read: false,
              target: "assignments",
            },
            ...prev.notifications,
          ]
        : prev.notifications;

      return {
        ...prev,
        assignmentSubmissions: prevSubs.map((sub) =>
          sub.id === submissionId
            ? {
                ...sub,
                status: decision,
                reviewedAt,
                ...(trimmedRemark ? { facultyRemark: trimmedRemark } : {}),
              }
            : sub,
        ),
        homework: prev.homework.map((h) =>
          h.id === linkedHomeworkId
            ? {
                ...h,
                reviewStatus: decision === "approved" ? "done" : "pending",
                completed: decision === "approved",
              }
            : h,
        ),
        assignments: prev.assignments.map((a) =>
          a.id === linkedHomeworkId || a.id === linkedAssignmentId
            ? {
                ...a,
                status: decision === "approved" ? ("Graded" as const) : ("Pending" as const),
                ...(trimmedRemark ? { teacherRemark: trimmedRemark } : {}),
              }
            : a,
        ),
        notifications: nextNotifications,
      };
    });
  };

  const currentBatches = state.attendanceBatches ?? DEFAULT_STATE.attendanceBatches;
  const currentEditLogs = state.attendanceEditLogs ?? DEFAULT_STATE.attendanceEditLogs;
  const currentEditRequests = state.attendanceEditRequests ?? DEFAULT_STATE.attendanceEditRequests;
  const currentFaMarks = state.faMarks ?? DEFAULT_STATE.faMarks;

  const saveAttendanceBatch = (
    date: string,
    session: AttendanceSession,
    updates: Record<string, AttendanceStatus>,
    className?: string,
  ): SaveAttendanceResult => {
    const term = resolveTermFromDate(date);
    const firstStuId = Object.keys(updates)[0];
    const resolvedClass =
      className ?? state.students.find((s) => s.id === firstStuId)?.className ?? "Class X - A";
    const batchKey = getAttendanceBatchKey(resolvedClass, date, session);
    const monthKey = getCurrentMonthKey();
    const facultyId = state.session?.userId ?? state.facultyProfile.empId;
    const facultyName = state.session?.userName ?? state.facultyProfile.name;
    const nowLabel = `${formatAttendanceDateLabel(date)} • ${new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    })}`;

    const existingBatch = currentBatches.find((b) => b.key === batchKey);
    const editsUsed = currentEditLogs.filter(
      (l) => l.facultyId === facultyId && l.monthKey === monthKey,
    ).length;
    const approvedReq = currentEditRequests.find(
      (r) => r.batchKey === batchKey && r.facultyId === facultyId && r.status === "approved",
    );
    const todayIso = getLocalTodayIso();
    const daysBefore = getDaysBeforeToday(date, todayIso);

    if (daysBefore < 0) {
      return {
        ok: false,
        mode: "blocked",
        term,
        editsUsed,
        reason: "Future dates cannot be selected or uploaded.",
      };
    }

    if (existingBatch && daysBefore > MAX_ATTENDANCE_EDIT_DAYS && !approvedReq) {
      return {
        ok: false,
        mode: "blocked",
        term,
        editsUsed,
        reason: `Attendance can only be edited up to ${MAX_ATTENDANCE_EDIT_DAYS} days before today.`,
      };
    }

    if (existingBatch && editsUsed >= MONTHLY_ATTENDANCE_EDIT_LIMIT && !approvedReq) {
      return {
        ok: false,
        mode: "blocked",
        term,
        editsUsed,
        reason: `Monthly edit limit (${MONTHLY_ATTENDANCE_EDIT_LIMIT}/month) reached. Request Admin approval to reupload.`,
      };
    }

    setState((prev) => {
      const prevBatches = prev.attendanceBatches ?? DEFAULT_STATE.attendanceBatches;
      const prevLogs = prev.attendanceEditLogs ?? DEFAULT_STATE.attendanceEditLogs;
      const prevRequests = prev.attendanceEditRequests ?? DEFAULT_STATE.attendanceEditRequests;

      const nextAttendance = [...prev.attendance];
      for (const [studentId, status] of Object.entries(updates)) {
        const idx = nextAttendance.findIndex((e) => e.studentId === studentId && e.date === date);
        if (idx >= 0) {
          const existing = nextAttendance[idx]!;
          nextAttendance[idx] =
            session === "AM"
              ? { ...existing, term, am: status }
              : { ...existing, term, pm: status };
        } else {
          nextAttendance.unshift({
            id: `att-${studentId}-${date}`,
            studentId,
            date,
            term,
            am: session === "AM" ? status : "present",
            pm: session === "PM" ? status : "present",
          });
        }
      }

      const prevBatch = prevBatches.find((b) => b.key === batchKey);
      const nextBatches = prevBatch
        ? prevBatches.map((b) =>
            b.key === batchKey
              ? { ...b, term, editCount: b.editCount + 1, lastEditedAt: nowLabel }
              : b,
          )
        : [
            {
              key: batchKey,
              className: resolvedClass,
              date,
              session,
              term,
              uploadedAt: nowLabel,
              editCount: 0,
            },
            ...prevBatches,
          ];

      const prevApproved = prevRequests.find(
        (r) => r.batchKey === batchKey && r.facultyId === facultyId && r.status === "approved",
      );

      let nextLogs = prevLogs;
      let nextRequests = prevRequests;

      if (prevBatch) {
        if (prevApproved) {
          nextRequests = prevRequests.map((r) =>
            r.id === prevApproved.id ? { ...r, status: "used" as const } : r,
          );
        } else {
          nextLogs = [
            {
              id: `edit-${Date.now()}`,
              facultyId,
              facultyName,
              monthKey,
              batchKey,
              className: resolvedClass,
              date,
              session,
              term,
              editedAt: nowLabel,
            },
            ...prevLogs,
          ];
        }
      }

      const updateCount = Object.keys(updates).length;
      const absentCount = Object.values(updates).filter((st) => st === "absent").length;
      const attNotification: AppNotification[] =
        updateCount > 0
          ? [
              {
                id: `notif-att-${Date.now()}`,
                category: "Attendance",
                title: `${session} Attendance Updated (${resolvedClass})`,
                body: `${formatAttendanceDateLabel(date)} marked by ${facultyName}${absentCount > 0 ? ` • ${absentCount} absent` : ""}.`,
                time: "Just now",
                read: false,
                target: "attendance",
              },
              ...prev.notifications,
            ]
          : prev.notifications;

      return {
        ...prev,
        attendance: nextAttendance,
        attendanceBatches: nextBatches,
        attendanceEditLogs: nextLogs,
        attendanceEditRequests: nextRequests,
        notifications: attNotification,
      };
    });

    const isReupload = Boolean(existingBatch);
    return {
      ok: true,
      mode: isReupload ? "reuploaded" : "uploaded",
      term,
      editsUsed: isReupload && !approvedReq ? editsUsed + 1 : editsUsed,
      ...(isReupload && approvedReq ? { usedAdminApproval: true } : {}),
    };
  };

  const requestAttendanceEdit = (input: {
    className: string;
    date: string;
    session: AttendanceSession;
    reason: string;
    studentId?: string;
    studentName?: string;
    requestedStatus?: AttendanceStatus;
  }): AttendanceEditRequest | null => {
    const facultyId = state.session?.userId ?? state.facultyProfile.empId;
    const facultyName = state.session?.userName ?? state.facultyProfile.name;
    const batchKey = getAttendanceBatchKey(input.className, input.date, input.session);
    const existingPending = currentEditRequests.find(
      (r) => r.batchKey === batchKey && r.facultyId === facultyId && r.status === "pending",
    );
    if (existingPending) return null;

    const req: AttendanceEditRequest = {
      id: `req-${Date.now()}`,
      facultyId,
      facultyName,
      ...(input.studentId ? { studentId: input.studentId } : {}),
      ...(input.studentName ? { studentName: input.studentName } : {}),
      ...(input.requestedStatus ? { requestedStatus: input.requestedStatus } : {}),
      monthKey: getCurrentMonthKey(),
      batchKey,
      className: input.className,
      date: input.date,
      session: input.session,
      term: resolveTermFromDate(input.date),
      reason: input.reason.trim() || "Need to update uploaded attendance record",
      status: "pending",
      requestedAt: new Date().toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setState((prev) => ({
      ...prev,
      attendanceEditRequests: [
        req,
        ...(prev.attendanceEditRequests ?? DEFAULT_STATE.attendanceEditRequests),
      ],
    }));
    return req;
  };

  const resolveAttendanceEditRequest = (requestId: string, decision: "approved" | "rejected") => {
    const resolvedAt = new Date().toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
    setState((prev) => ({
      ...prev,
      attendanceEditRequests: (
        prev.attendanceEditRequests ?? DEFAULT_STATE.attendanceEditRequests
      ).map((r) => (r.id === requestId ? { ...r, status: decision, resolvedAt } : r)),
    }));
  };

  const saveMarks = (studentId: string, subject: string, marks: number, examCode: ExamCode = "SA1") =>
    setState((prev) => ({
      ...prev,
      results: prev.results.map((r) => {
        if (r.studentId !== studentId || r.examCode !== examCode) return r;
        return {
          ...r,
          subjects: r.subjects.map((sub) =>
            sub.subject === subject ? { ...sub, marks, grade: calculateGrade(marks, sub.maxMarks) } : sub,
          ),
        };
      }),
      notifications: [
        {
          id: `notif-mk-${Date.now()}`,
          category: "Academics",
          title: `Marks Updated (${examCode} • ${subject})`,
          body: `${subject} score updated to ${marks}. Open Report Cards to view.`,
          time: "Just now",
          read: false,
          target: "results",
        },
        ...prev.notifications,
      ],
    }));

  const saveFaMarksBatch = (input: {
    className: string;
    subject: string;
    term: AttendanceTerm;
    fa: FaAssessment;
    maxMarks: number;
    scores: Record<string, number>;
  }) => {
    const updatedAt = formatAttendanceDateLabel(getLocalTodayIso());
    setState((prev) => {
      const prevFa = prev.faMarks ?? DEFAULT_STATE.faMarks;
      const nextMap = new Map(prevFa.map((entry) => [entry.id, entry]));

      for (const [studentId, marks] of Object.entries(input.scores)) {
        const id = `${studentId}__${input.subject}__${input.term}__${input.fa}`;
        nextMap.set(id, {
          id,
          studentId,
          className: input.className,
          subject: input.subject,
          term: input.term,
          fa: input.fa,
          marks,
          maxMarks: input.maxMarks,
          grade: calculateGrade(marks, input.maxMarks),
          updatedAt,
        });
      }

      const faCodeMap: Record<FaAssessment, ExamCode> = {
        "FA 1": "FA1",
        "FA 2": "FA2",
        "FA 3": "FA3",
        "FA 4": "FA4",
      };
      const targetExamCode = faCodeMap[input.fa];
      const targetTermGroup = input.term === "Term II" ? "Term 2" : "Term 1";
      const nextResults = [...prev.results];

      for (const [studentId, score] of Object.entries(input.scores)) {
        const subjectEntry = {
          subject: input.subject,
          marks: score,
          maxMarks: input.maxMarks,
          grade: calculateGrade(score, input.maxMarks),
        };
        const existingIdx = nextResults.findIndex(
          (r) =>
            r.studentId === studentId &&
            r.examCode === targetExamCode &&
            (r.termGroup === targetTermGroup ||
              r.term.includes(input.term === "Term II" ? "II" : "I")),
        );
        if (existingIdx >= 0) {
          const r = nextResults[existingIdx]!;
          const hasSubject = r.subjects.some((s) => s.subject === input.subject);
          const nextSubjects = hasSubject
            ? r.subjects.map((sub) => (sub.subject === input.subject ? subjectEntry : sub))
            : [...r.subjects, subjectEntry];
          nextResults[existingIdx] = { ...r, subjects: nextSubjects };
        } else {
          nextResults.push({
            id: `res-${studentId}-${targetExamCode.toLowerCase()}-${targetTermGroup === "Term 2" ? "t2" : "t1"}`,
            studentId,
            examCode: targetExamCode,
            category: "Formative",
            termGroup: targetTermGroup,
            term: `${input.fa} (${input.term})`,
            examDate: updatedAt,
            published: true,
            subjects: [subjectEntry],
          });
        }
      }

      return {
        ...prev,
        faMarks: Array.from(nextMap.values()),
        results: nextResults,
        notifications: [
          {
            id: `notif-fa-${Date.now()}`,
            category: "Academics",
            title: `${input.fa} Marks Published (${input.subject})`,
            body: `${input.className} • ${input.term} results are now live in Report Cards.`,
            time: "Just now",
            read: false,
            target: "results",
          },
          ...prev.notifications,
        ],
      };
    });
  };

  const addBehavior = (item: Omit<BehaviorRecord, "id" | "date" | "updatedAt">) => {
    const todayLabel = formatAttendanceDateLabel(getLocalTodayIso());
    setState((prev) => ({
      ...prev,
      behavior: [{ ...item, id: `beh-${Date.now()}`, date: todayLabel }, ...prev.behavior],
      notifications: [
        {
          id: `notif-beh-${Date.now()}`,
          category: "Academics",
          title: `Conduct Remark: ${item.performanceCategory}`,
          body: `${item.type} (${item.rating}/5) for ${item.studentName} by ${item.loggedBy}`,
          time: "Just now",
          read: false,
          target: "feedback",
        },
        ...prev.notifications,
      ],
    }));
  };

  const updateBehavior = (
    id: string,
    updates: {
      type: BehaviorRecord["type"];
      performanceCategory: string;
      rating: BehaviorRating;
      description: string;
    },
  ) => {
    const updatedLabel = formatAttendanceDateLabel(getLocalTodayIso());
    setState((prev) => ({
      ...prev,
      behavior: prev.behavior.map((b) =>
        b.id === id
          ? {
              ...b,
              type: updates.type,
              performanceCategory: updates.performanceCategory,
              rating: updates.rating,
              description: updates.description,
              updatedAt: updatedLabel,
            }
          : b,
      ),
    }));
  };

  const replyParentMessage = (threadId: string, text: string) =>
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === threadId
          ? {
              ...m,
              lastMessage: text,
              time: "Just now",
              unread: 0,
              messages: [
                ...m.messages,
                { id: `cmsg-${Date.now()}`, sender: "faculty", text, time: "Just now" },
              ],
            }
          : m,
      ),
    }));

  const sendStudentParentMessage = (studentId: string, text: string): string => {
    const trimmed = text.trim();
    if (!trimmed) return "";

    const student = state.students.find((s) => s.id === studentId);
    const existing = state.messages.find(
      (m) =>
        m.studentId === studentId ||
        (student && m.studentName === student.name && m.className === student.className),
    );
    const targetThreadId = existing?.id ?? `msg-${studentId}-${Date.now()}`;
    const newMsgId = `cmsg-${Date.now()}`;

    setState((prev) => {
      const stu = prev.students.find((s) => s.id === studentId);
      const found = prev.messages.find(
        (m) =>
          m.studentId === studentId ||
          (stu && m.studentName === stu.name && m.className === stu.className),
      );
      if (found) {
        const resolvedStudentId = stu?.id ?? found.studentId;
        return {
          ...prev,
          messages: prev.messages.map((m) =>
            m.id === found.id
              ? {
                  ...m,
                  ...(resolvedStudentId ? { studentId: resolvedStudentId } : {}),
                  lastMessage: trimmed,
                  time: "Just now",
                  unread: 0,
                  messages: [
                    ...m.messages,
                    { id: newMsgId, sender: "faculty", text: trimmed, time: "Just now" },
                  ],
                }
              : m,
          ),
        };
      }
      if (!stu) return prev;
      const newThread: ParentMessage = {
        id: targetThreadId,
        studentId: stu.id,
        parentName: stu.parentName,
        studentName: stu.name,
        className: stu.className,
        lastMessage: trimmed,
        time: "Just now",
        unread: 0,
        messages: [{ id: newMsgId, sender: "faculty", text: trimmed, time: "Just now" }],
      };
      return {
        ...prev,
        messages: [newThread, ...prev.messages],
      };
    });

    return targetThreadId;
  };

  const replyAsStudentMessage = (studentId: string, text: string): string => {
    const trimmed = text.trim();
    if (!trimmed) return "";

    const student = state.students.find((s) => s.id === studentId);
    const existing = state.messages.find(
      (m) =>
        m.studentId === studentId ||
        (student && m.studentName === student.name && m.className === student.className),
    );
    const targetThreadId = existing?.id ?? `msg-${studentId}-${Date.now()}`;
    const newMsgId = `cmsg-stu-${Date.now()}`;

    setState((prev) => {
      const stu = prev.students.find((s) => s.id === studentId);
      const found = prev.messages.find(
        (m) =>
          m.studentId === studentId ||
          (stu && m.studentName === stu.name && m.className === stu.className),
      );
      if (found) {
        return {
          ...prev,
          messages: prev.messages.map((m) =>
            m.id === found.id
              ? {
                  ...m,
                  ...(stu?.id ? { studentId: stu.id } : {}),
                  lastMessage: trimmed,
                  time: "Just now",
                  unread: (m.unread ?? 0) + 1,
                  messages: [
                    ...m.messages,
                    { id: newMsgId, sender: "parent", text: trimmed, time: "Just now" },
                  ],
                }
              : m,
          ),
        };
      }
      if (!stu) return prev;
      const newThread: ParentMessage = {
        id: targetThreadId,
        studentId: stu.id,
        parentName: stu.parentName,
        studentName: stu.name,
        className: stu.className,
        lastMessage: trimmed,
        time: "Just now",
        unread: 1,
        messages: [{ id: newMsgId, sender: "parent", text: trimmed, time: "Just now" }],
      };
      return {
        ...prev,
        messages: [newThread, ...prev.messages],
      };
    });

    return targetThreadId;
  };

  const editFacultyMessage = (threadId: string, messageId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((thread) => {
        if (thread.id !== threadId) return thread;
        const nextMessages = thread.messages.map((msg) =>
          msg.id === messageId ? { ...msg, text: trimmed, edited: true } : msg,
        );
        const latest = nextMessages[nextMessages.length - 1];
        return {
          ...thread,
          messages: nextMessages,
          lastMessage: latest ? latest.text : "No messages yet",
        };
      }),
    }));
  };

  const deleteFacultyMessage = (threadId: string, messageId: string) => {
    setState((prev) => ({
      ...prev,
      messages: prev.messages.map((thread) => {
        if (thread.id !== threadId) return thread;
        const nextMessages = thread.messages.filter((msg) => msg.id !== messageId);
        const latest = nextMessages[nextMessages.length - 1];
        return {
          ...thread,
          messages: nextMessages,
          lastMessage: latest ? latest.text : "No messages yet",
        };
      }),
    }));
  };

  const addStudent = (student: Omit<StudentProfile, "id" | "attendancePct" | "feePaid" | "status">) => {
    assertAdminProvisioning();
    setState((prev) => ({
      ...prev,
      students: [{ ...student, id: `stu-${Date.now()}`, attendancePct: 100, feePaid: 0, status: "active" }, ...prev.students],
    }));
  };

  const addStaff = (member: Omit<StaffMember, "id" | "status">) => {
    assertAdminProvisioning();
    setState((prev) => ({
      ...prev,
      staff: [{ ...member, id: `stf-${Date.now()}`, status: "Present" }, ...prev.staff],
    }));
  };

  const addAdmission = (enquiry: Omit<AdmissionEnquiry, "id" | "date" | "stage">) =>
    setState((prev) => ({
      ...prev,
      admissions: [{ ...enquiry, id: `adm-${Date.now()}`, stage: "Enquiry", date: "02 Dec 2026" }, ...prev.admissions],
    }));

  const advanceAdmissionStage = (id: string) => {
    const order: AdmissionEnquiry["stage"][] = ["Enquiry", "Application", "Shortlisted", "Admitted"];
    setState((prev) => ({
      ...prev,
      admissions: prev.admissions.map((a) => {
        if (a.id !== id) return a;
        const nextIdx = Math.min(order.length - 1, order.indexOf(a.stage) + 1);
        return { ...a, stage: order[nextIdx] ?? "Admitted" };
      }),
    }));
  };

  const addNotice = (
    notice: Omit<NoticeItem, "id" | "date" | "priority"> & { priority?: NoticePriority },
  ) =>
    setState((prev) => {
      const noticeId = `not-${Date.now()}`;
      const shouldNotifyStudents =
        notice.audience === "All" || notice.audience === "Parents" || notice.audience === "Class";
      return {
        ...prev,
        notices: [
          {
            ...notice,
            priority: notice.priority ?? "Medium",
            id: noticeId,
            date: "Just now",
          },
          ...prev.notices,
        ],
        notifications: shouldNotifyStudents
          ? [
              {
                id: `notif-${noticeId}`,
                category: "Academics",
                title: `Notice: ${notice.title}`,
                body: notice.body,
                time: "Just now",
                read: false,
                target: "alerts",
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      };
    });

  const togglePermission = (role: RolePermission["role"], key: keyof Omit<RolePermission, "role">) =>
    setState((prev) => ({
      ...prev,
      permissions: prev.permissions.map((p) => (p.role === role ? { ...p, [key]: !p[key] } : p)),
    }));

  const addLeaveRequest = (item: Omit<LeaveRequestItem, "id" | "status">) =>
    setState((prev) => ({
      ...prev,
      leaves: [{ ...item, id: `lv-${Date.now()}`, status: "Pending" }, ...prev.leaves],
    }));

  const updateLeaveStatus = (id: string, status: LeaveRequestItem["status"]) =>
    setState((prev) => ({
      ...prev,
      leaves: prev.leaves.map((l) => (l.id === id ? { ...l, status } : l)),
    }));

  const requestLibraryBookAction = (
    id: string,
    action: "take" | "return",
    studentName: string,
    dueDate = "18 Dec 2026",
  ) =>
    setState((prev) => ({
      ...prev,
      libraryBooks: prev.libraryBooks.map((book) => {
        if (book.id !== id) return book;
        return {
          ...book,
          pendingAction: action,
          requestedBy: studentName,
          ...(action === "take" ? { requestedDueDate: dueDate } : {}),
        };
      }),
    }));

  const cancelLibraryBookRequest = (id: string) =>
    setState((prev) => ({
      ...prev,
      libraryBooks: prev.libraryBooks.map((book) => {
        if (book.id !== id) return book;
        const { pendingAction: _pa, requestedBy: _rb, requestedDueDate: _rd, ...clean } = book;
        return clean;
      }),
    }));

  const reviewLibraryBookRequest = (id: string, decision: "accept" | "reject") =>
    setState((prev) => {
      const targetBook = prev.libraryBooks.find((b) => b.id === id);
      const nextBooks = prev.libraryBooks.map((book) => {
        if (book.id !== id || !book.pendingAction) return book;
        const { pendingAction, requestedBy, requestedDueDate, ...base } = book;
        if (decision === "reject") {
          return base;
        }
        if (pendingAction === "take") {
          return {
            ...base,
            status: "Issued" as const,
            issuedTo: requestedBy ?? prev.students[0]?.name ?? "Student",
            dueDate: requestedDueDate ?? "18 Dec 2026",
            fine: 0,
          };
        }
        return {
          id: base.id,
          isbn: base.isbn,
          title: base.title,
          author: base.author,
          status: "Available" as const,
          fine: 0,
        };
      });

      return {
        ...prev,
        libraryBooks: nextBooks,
        notifications:
          targetBook && targetBook.pendingAction
            ? [
                {
                  id: `notif-lib-${Date.now()}`,
                  category: "Library",
                  title: `Library Request ${decision === "accept" ? "Approved" : "Rejected"}`,
                  body: `"${targetBook.title}" (${targetBook.pendingAction})`,
                  time: "Just now",
                  read: false,
                  target: "library",
                },
                ...prev.notifications,
              ]
            : prev.notifications,
      };
    });

  const addLessonPlan = (input: Omit<LessonPlan, "id" | "progress" | "status">) =>
    setState((prev) => ({
      ...prev,
      lessonPlans: [
        { ...input, id: `lp-${Date.now()}`, progress: 0, status: "Upcoming" },
        ...prev.lessonPlans,
      ],
    }));

  const updateLessonPlanProgress = (id: string, progress: number) =>
    setState((prev) => ({
      ...prev,
      lessonPlans: prev.lessonPlans.map((lp) =>
        lp.id === id
          ? {
              ...lp,
              progress,
              status:
                progress >= 100 ? "Completed" : progress > 0 ? "In Progress" : "Upcoming",
            }
          : lp,
      ),
    }));

  const addStudyMaterial = (
    input: Omit<StudyMaterial, "id" | "date" | "uploadedBy"> & { uploadedBy?: string },
  ) => {
    const dateLabel = formatAttendanceDateLabel(getLocalTodayIso());
    const item: StudyMaterial = {
      id: `mat-${Date.now()}`,
      className: input.className,
      subject: input.subject,
      title: input.title,
      type: input.type,
      uploadedBy: input.uploadedBy ?? state.facultyProfile.name,
      date: dateLabel,
      ...(input.youtubeUrl ? { youtubeUrl: input.youtubeUrl } : {}),
      ...(input.pdfName ? { pdfName: input.pdfName } : {}),
      ...(input.pdfUrl ? { pdfUrl: input.pdfUrl } : {}),
      ...(input.description ? { description: input.description } : {}),
    };
    setState((prev) => ({
      ...prev,
      materials: [item, ...prev.materials],
      studyMaterials: [item, ...prev.studyMaterials],
      notifications: [
        {
          id: `notif-${item.id}`,
          category: "Academics",
          title: `New Study Material: ${item.title}`,
          body: `${item.subject} (${item.className}) uploaded by ${item.uploadedBy || "Teacher"}`,
          time: "Just now",
          read: false,
          target: "library",
        },
        ...prev.notifications,
      ],
    }));
  };

  const updateStudyMaterial = (
    id: string,
    updates: {
      className: string;
      subject: string;
      title: string;
      type: StudyMaterial["type"];
      youtubeUrl?: string;
      pdfName?: string;
      pdfUrl?: string;
      description?: string;
    },
  ) => {
    const editedLabel = formatAttendanceDateLabel(getLocalTodayIso());
    const applyUpdate = (m: StudyMaterial): StudyMaterial => {
      if (m.id !== id) return m;
      return {
        id: m.id,
        className: updates.className,
        subject: updates.subject,
        title: updates.title,
        type: updates.type,
        uploadedBy: m.uploadedBy,
        date: m.date,
        updatedAt: editedLabel,
        ...(updates.youtubeUrl ? { youtubeUrl: updates.youtubeUrl } : {}),
        ...(updates.pdfName ? { pdfName: updates.pdfName } : {}),
        ...(updates.pdfUrl ? { pdfUrl: updates.pdfUrl } : {}),
        ...(updates.description ? { description: updates.description } : {}),
      };
    };
    setState((prev) => ({
      ...prev,
      materials: prev.materials.map(applyUpdate),
      studyMaterials: prev.studyMaterials.map(applyUpdate),
    }));
  };

  const replyStudentDoubt = (
    id: string,
    reply: string | { text?: string; photoName?: string; photoUrl?: string },
  ) => {
    const payload = typeof reply === "string" ? { text: reply } : reply;
    setState((prev) => {
      const targetDoubt = prev.doubts.find((d) => d.id === id);
      return {
        ...prev,
        doubts: prev.doubts.map((d) => {
          if (d.id !== id) return d;
          const next: StudentDoubt = {
            ...d,
            status: "Resolved",
            ...(payload.text ? { reply: payload.text } : {}),
            ...(payload.photoName ? { replyPhotoName: payload.photoName } : {}),
            ...(payload.photoUrl ? { replyPhotoUrl: payload.photoUrl } : {}),
          };
          return next;
        }),
        notifications:
          targetDoubt && payload.text
            ? [
                {
                  id: `notif-${Date.now()}`,
                  category: "Academics",
                  title: `Doubt Answered (${targetDoubt.subject})`,
                  body: `${targetDoubt.topic ?? targetDoubt.question}: ${payload.text}`,
                  time: "Just now",
                  read: false,
                  target: "doubts",
                },
                ...prev.notifications,
              ]
            : prev.notifications,
      };
    });
  };

  const addOnlineClass = (
    input: Omit<OnlineClassSession, "id" | "status" | "createdBy">,
  ) =>
    setState((prev) => {
      const ocId = `oc-${Date.now()}`;
      return {
        ...prev,
        onlineClasses: [
          {
            ...input,
            id: ocId,
            status: "Scheduled",
            createdBy: prev.facultyProfile.name,
          },
          ...prev.onlineClasses,
        ],
        notifications: [
          {
            id: `notif-${ocId}`,
            category: "Academics",
            title: `Live Class Scheduled: ${input.title}`,
            body: `${input.subject} (${input.className}) • ${input.date} at ${input.time}`,
            time: "Just now",
            read: false,
            target: "lms",
          },
          ...prev.notifications,
        ],
      };
    });

  const updateOnlineClassLink = (
    id: string,
    updates: {
      platform: OnlineClassSession["platform"];
      link: string;
      date?: string;
      time?: string;
    },
  ) =>
    setState((prev) => ({
      ...prev,
      onlineClasses: prev.onlineClasses.map((oc) =>
        oc.id === id && oc.status === "Scheduled"
          ? {
              ...oc,
              platform: updates.platform,
              link: updates.link,
              date: updates.date ?? oc.date,
              time: updates.time ?? oc.time,
            }
          : oc,
      ),
    }));

  const startOnlineClass = (id: string) =>
    setState((prev) => {
      const targetClass = prev.onlineClasses.find((oc) => oc.id === id);
      return {
        ...prev,
        onlineClasses: prev.onlineClasses.map((oc) =>
          oc.id === id ? { ...oc, status: "Live" } : oc,
        ),
        notifications: targetClass
          ? [
              {
                id: `notif-oc-live-${Date.now()}`,
                category: "Academics",
                title: `Live Now: ${targetClass.title}`,
                body: `${targetClass.subject} (${targetClass.className}) started — tap Join Live Class.`,
                time: "Just now",
                read: false,
                target: "lms",
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      };
    });

  const updateFacultyProfile = (updates: Partial<FacultyProfile>) =>
    setState((prev) => ({
      ...prev,
      facultyProfile: { ...prev.facultyProfile, ...updates },
    }));

  const updateStaffRoleAccess = (
    staffId: string,
    updates: {
      isClassTeacher: boolean;
      classTeacherOf?: string;
      teachingSubjects: string[];
    },
  ) => {
    setState((prev) => {
      const target = prev.staff.find((s) => s.id === staffId);
      const nextStaff = prev.staff.map((s) => {
        if (s.id !== staffId) return s;
        const nextSubjects =
          updates.teachingSubjects.length > 0 ? updates.teachingSubjects : [s.subject];
        const nextClassOf = updates.isClassTeacher
          ? updates.classTeacherOf ?? s.classTeacherOf ?? "Class X - A"
          : undefined;
        return {
          id: s.id,
          empId: s.empId,
          name: s.name,
          subject: nextSubjects[0] ?? s.subject,
          category: s.category,
          phone: s.phone,
          email: s.email,
          status: s.status,
          isClassTeacher: updates.isClassTeacher,
          ...(nextClassOf ? { classTeacherOf: nextClassOf } : {}),
          teachingSubjects: nextSubjects,
        };
      });

      const syncProfile =
        target && target.empId === prev.facultyProfile.empId
          ? {
              ...prev.facultyProfile,
              classTeacherOf: updates.isClassTeacher
                ? (updates.classTeacherOf ?? prev.facultyProfile.classTeacherOf)
                : "None (Subject Teacher)",
              subjectsTaught: updates.teachingSubjects.join(", ") || prev.facultyProfile.subjectsTaught,
            }
          : prev.facultyProfile;

      return {
        ...prev,
        staff: nextStaff,
        facultyProfile: syncProfile,
      };
    });
  };

  const facultyAccess = resolveFacultyAccess(state.staff, state.facultyProfile);

  const createQuiz = (input: {
    className: string;
    subject: string;
    unit: string;
    topic: string;
    title: string;
    questions: Omit<QuizMcqQuestion, "id">[];
  }): string => {
    const quizId = `qz-${Date.now()}`;
    const todayIso = getLocalTodayIso();
    const stampedQuestions: QuizMcqQuestion[] = input.questions.map((q, idx) => ({
      id: `${quizId}-q-${idx + 1}`,
      question: q.question,
      options: q.options,
      correctIndex: q.correctIndex,
    }));
    const newQuiz: FacultyQuiz = {
      id: quizId,
      className: input.className,
      subject: input.subject,
      unit: input.unit,
      topic: input.topic,
      title: input.title,
      questions: stampedQuestions,
      createdBy: state.facultyProfile.name,
      createdDate: todayIso,
      createdAtLabel: formatAttendanceDateLabel(todayIso),
    };
    setState((prev) => ({
      ...prev,
      quizzes: [newQuiz, ...prev.quizzes],
      notifications: [
        {
          id: `notif-${quizId}`,
          category: "Academics",
          title: `New Practice Quiz: ${input.title}`,
          body: `${input.subject} (${input.className}) • ${stampedQuestions.length} MCQs`,
          time: "Just now",
          read: false,
          target: "quiz",
        },
        ...prev.notifications,
      ],
    }));
    return quizId;
  };

  const submitQuizAttempt = (input: {
    quizId: string;
    studentId: string;
    answers: number[];
  }): FacultyQuizAttempt | null => {
    const quiz = state.quizzes.find((q) => q.id === input.quizId);
    const student = state.students.find((s) => s.id === input.studentId);
    if (!quiz || !student) return null;

    const totalQuestions = quiz.questions.length;
    const score = quiz.questions.reduce(
      (acc, q, idx) => acc + (input.answers[idx] === q.correctIndex ? 1 : 0),
      0,
    );
    const percentage =
      totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
    const todayIso = getLocalTodayIso();
    const attempt: FacultyQuizAttempt = {
      id: `qa-${Date.now()}`,
      quizId: quiz.id,
      quizTitle: quiz.title,
      className: quiz.className,
      subject: quiz.subject,
      unit: quiz.unit,
      topic: quiz.topic,
      studentId: student.id,
      studentName: student.name,
      answers: input.answers,
      score,
      totalQuestions,
      percentage,
      submittedDate: todayIso,
      submittedAt: `${formatAttendanceDateLabel(todayIso)}, Just now`,
    };

    setState((prev) => ({
      ...prev,
      facultyQuizAttempts: [
        attempt,
        ...prev.facultyQuizAttempts.filter(
          (a) => !(a.quizId === quiz.id && a.studentId === student.id),
        ),
      ],
    }));
    return attempt;
  };

  const punchBiometric = (input: {
    punchType: "checkIn" | "checkOut";
    latitude: number;
    longitude: number;
    photoUrl: string;
    timeLabel?: string;
    dateIso?: string;
  }): { ok: boolean; distanceMeters: number; reason?: string } => {
    const geo = verifyCampusGeofence(input.latitude, input.longitude);
    if (!geo.withinFence) {
      return {
        ok: false,
        distanceMeters: geo.distanceMeters,
        reason: `Outside permitted ${geo.radiusMeters}m campus radius (${geo.distanceMeters}m away). Move within ${geo.radiusMeters}m of school to mark attendance.`,
      };
    }

    const dateIso = input.dateIso ?? getLocalTodayIso();
    const monthKey = dateIso.slice(0, 7);
    const nowTime =
      input.timeLabel ??
      new Date().toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

    const punch: BiometricPunchDetail = {
      time: nowTime,
      latitude: Number(input.latitude.toFixed(6)),
      longitude: Number(input.longitude.toFixed(6)),
      distanceMeters: geo.distanceMeters,
      photoUrl: input.photoUrl,
      withinFence: true,
    };

    setState((prev) => {
      const existing = prev.biometricRecords.find(
        (r) => r.date === dateIso && r.empId === prev.facultyProfile.empId,
      );
      if (existing) {
        return {
          ...prev,
          biometricRecords: prev.biometricRecords.map((r) =>
            r.id === existing.id
              ? {
                  ...r,
                  status: "Present",
                  ...(input.punchType === "checkIn"
                    ? { checkIn: punch }
                    : { checkOut: punch }),
                }
              : r,
          ),
        };
      }
      const created: BiometricAttendanceRecord = {
        id: `bio-${dateIso}-${Date.now()}`,
        empId: prev.facultyProfile.empId,
        facultyName: prev.facultyProfile.name,
        academicYear: SCHOOL_TENANTS[0]?.academicYear ?? "2026–2027",
        monthKey,
        date: dateIso,
        status: "Present",
        ...(input.punchType === "checkIn" ? { checkIn: punch } : { checkOut: punch }),
      };
      return {
        ...prev,
        biometricRecords: [created, ...prev.biometricRecords],
      };
    });

    return { ok: true, distanceMeters: geo.distanceMeters };
  };

  const submitFacultyLeave = (input: {
    type: string;
    fromDate: string;
    toDate: string;
    reason: string;
    details?: string;
    proofName?: string;
    proofUrl?: string;
    substitute?: string;
  }) => {
    const todayLabel = formatAttendanceDateLabel(getLocalTodayIso());
    const nowTime = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    setState((prev) => {
      const newLeave: LeaveRequestItem = {
        id: `lv-fac-${Date.now()}`,
        applicant: prev.facultyProfile.name,
        empId: prev.facultyProfile.empId,
        role: "Faculty",
        type: input.type,
        fromDate: input.fromDate,
        toDate: input.toDate,
        reason: input.reason,
        ...(input.details ? { details: input.details } : {}),
        ...(input.proofName ? { proofName: input.proofName } : {}),
        ...(input.proofUrl ? { proofUrl: input.proofUrl } : {}),
        ...(input.substitute ? { substitute: input.substitute } : {}),
        approvingAuthority: "Principal / School Admin",
        status: "Pending",
        submittedAt: `${todayLabel}, ${nowTime}`,
      };
      return {
        ...prev,
        leaves: [newLeave, ...prev.leaves],
      };
    });
  };

  const submitStudentLeave = (input: {
    studentId: string;
    type: string;
    fromDate: string;
    toDate: string;
    reason: string;
    details?: string;
    proofName?: string;
    proofUrl?: string;
  }) => {
    const todayLabel = formatAttendanceDateLabel(getLocalTodayIso());
    const nowTime = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    setState((prev) => {
      const stu = prev.students.find((s) => s.id === input.studentId);
      if (!stu) return prev;
      const classTeacher = prev.staff.find(
        (s) => s.isClassTeacher && s.classTeacherOf === stu.className,
      );
      const newLeave: LeaveRequestItem = {
        id: `lv-stu-${Date.now()}`,
        applicant: stu.name,
        applicantId: stu.id,
        className: stu.className,
        role: "Student",
        type: input.type,
        fromDate: input.fromDate,
        toDate: input.toDate,
        reason: input.reason,
        ...(input.details ? { details: input.details } : {}),
        ...(input.proofName ? { proofName: input.proofName } : {}),
        ...(input.proofUrl ? { proofUrl: input.proofUrl } : {}),
        approvingAuthority: classTeacher
          ? `${classTeacher.name} (Class Teacher)`
          : `Class Teacher (${stu.className})`,
        status: "Pending",
        submittedAt: `${todayLabel}, ${nowTime}`,
      };
      return {
        ...prev,
        leaves: [newLeave, ...prev.leaves],
      };
    });
  };

  const resolveLeaveRequest = (
    leaveId: string,
    decision: "Approved" | "Rejected",
    remark?: string,
    reviewerName?: string,
  ) => {
    const reviewedDate = formatAttendanceDateLabel(getLocalTodayIso());
    setState((prev) => {
      const target = prev.leaves.find((l) => l.id === leaveId);
      const cleanRemark = remark?.trim();
      const actor = reviewerName ?? "Class Teacher";
      const nextLeaves = prev.leaves.map((l) =>
        l.id === leaveId
          ? {
              ...l,
              status: decision,
              reviewedAt: reviewedDate,
              reviewedBy: actor,
              ...(cleanRemark ? { reviewRemark: cleanRemark } : {}),
            }
          : l,
      );
      const nextNotifications: AppNotification[] =
        target && target.role === "Student"
          ? [
              {
                id: `notif-lv-${Date.now()}`,
                category: "Attendance",
                title: `Leave Request ${decision}`,
                body: `${target.type} (${target.fromDate} – ${target.toDate}) was ${decision.toLowerCase()} by ${actor}${cleanRemark ? `: ${cleanRemark}` : "."}`,
                time: "Just now",
                read: false,
                target: "leave",
              },
              ...prev.notifications,
            ]
          : prev.notifications;
      return {
        ...prev,
        leaves: nextLeaves,
        notifications: nextNotifications,
      };
    });
  };

  const deleteNotice = (noticeId: string) =>
    setState((prev) => ({
      ...prev,
      notices: prev.notices.filter((n) => n.id !== noticeId),
    }));

  const generateHallTicket = (input: {
    studentId: string;
    examTitle?: string;
    examCenter?: string;
    remarks?: string;
  }) => {
    const todayLabel = formatAttendanceDateLabel(getLocalTodayIso());
    setState((prev) => {
      const stu = prev.students.find((s) => s.id === input.studentId);
      if (!stu) return prev;
      const list = prev.hallTickets ?? DEFAULT_STATE.hallTickets;
      const existing = list.find((t) => t.studentId === stu.id);
      if (existing) {
        return {
          ...prev,
          hallTickets: list.map((t) =>
            t.studentId === stu.id
              ? {
                  ...t,
                  ...(input.examTitle ? { examTitle: input.examTitle } : {}),
                  ...(input.examCenter ? { examCenter: input.examCenter } : {}),
                  ...(input.remarks !== undefined ? { remarks: input.remarks } : {}),
                  status: t.status === "Released" ? "Released" : "Generated",
                  generatedAt: todayLabel,
                }
              : t,
          ),
        };
      }
      const classCode = stu.className.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
      const created: HallTicketRecord = {
        id: `ht-${Date.now()}-${stu.id}`,
        studentId: stu.id,
        studentName: stu.name,
        admissionNo: stu.admissionNo,
        rollNo: stu.rollNo,
        className: stu.className,
        hallTicketNo: `HT-2026-${classCode}-${String(stu.rollNo).padStart(2, "0")}`,
        examTitle: input.examTitle ?? "Term Exam – II",
        examCenter: input.examCenter ?? "Main Academic Block • Exam Hall",
        attendancePct: stu.attendancePct,
        feeClearance: stu.feePending > 0 ? "Pending" : "Cleared",
        status: "Generated",
        examSchedule: DEFAULT_HALL_TICKET_SCHEDULE,
        generatedAt: todayLabel,
        ...(input.remarks ? { remarks: input.remarks } : {}),
      };
      return {
        ...prev,
        hallTickets: [created, ...list],
      };
    });
  };

  const releaseHallTickets = (studentIds: string[]) => {
    if (studentIds.length === 0) return;
    const todayLabel = formatAttendanceDateLabel(getLocalTodayIso());
    setState((prev) => {
      const idSet = new Set(studentIds);
      const list = prev.hallTickets ?? DEFAULT_STATE.hallTickets;
      const existingStudentIds = new Set(list.map((t) => t.studentId));
      const updated = list.map((t) => {
        if (!idSet.has(t.studentId)) return t;
        return {
          ...t,
          status: "Released" as const,
          generatedAt: t.generatedAt ?? todayLabel,
          releasedAt: todayLabel,
          releasedBy: facultyAccess.facultyName,
        };
      });
      const additions: HallTicketRecord[] = [];
      for (const sid of studentIds) {
        if (existingStudentIds.has(sid)) continue;
        const stu = prev.students.find((s) => s.id === sid);
        if (!stu) continue;
        const classCode = stu.className.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
        additions.push({
          id: `ht-${Date.now()}-${stu.id}`,
          studentId: stu.id,
          studentName: stu.name,
          admissionNo: stu.admissionNo,
          rollNo: stu.rollNo,
          className: stu.className,
          hallTicketNo: `HT-2026-${classCode}-${String(stu.rollNo).padStart(2, "0")}`,
          examTitle: "Term Exam – II",
          examCenter: "Main Academic Block • Exam Hall",
          attendancePct: stu.attendancePct,
          feeClearance: stu.feePending > 0 ? "Pending" : "Cleared",
          status: "Released",
          examSchedule: DEFAULT_HALL_TICKET_SCHEDULE,
          generatedAt: todayLabel,
          releasedAt: todayLabel,
          releasedBy: facultyAccess.facultyName,
        });
      }
      return {
        ...prev,
        hallTickets: [...additions, ...updated],
        notifications: [
          {
            id: `notif-ht-${Date.now()}`,
            category: "Academics",
            title: "Hall Ticket Released",
            body: `Exam Hall Tickets released by ${facultyAccess.facultyName || "Class Teacher"}. Open Hall Tickets to view & print.`,
            time: "Just now",
            read: false,
            target: "hallticket",
          },
          ...prev.notifications,
        ],
      };
    });
  };

  const revokeHallTicket = (ticketId: string) =>
    setState((prev) => ({
      ...prev,
      hallTickets: (prev.hallTickets ?? DEFAULT_STATE.hallTickets).map((t) =>
        t.id === ticketId ? { ...t, status: "Generated" as const } : t,
      ),
    }));

  const issueLibraryBook = (bookId: string, studentId: string, dueDate: string) => {
    const todayLabel = formatAttendanceDateLabel(getLocalTodayIso());
    setState((prev) => {
      const stu = prev.students.find((s) => s.id === studentId);
      if (!stu) return prev;
      return {
        ...prev,
        libraryBooks: (prev.libraryBooks ?? DEFAULT_STATE.libraryBooks).map((b) =>
          b.id === bookId
            ? {
                ...b,
                status: "Issued" as const,
                issuedTo: stu.name,
                issuedToStudentId: stu.id,
                issuedClassName: stu.className,
                issuedDate: todayLabel,
                dueDate,
                fine: 0,
              }
            : b,
        ),
        notifications: [
          {
            id: `notif-lib-issue-${Date.now()}`,
            category: "Library",
            title: "Library Book Issued",
            body: `Book issued to ${stu.name} (${stu.className}) • Due ${dueDate}`,
            time: "Just now",
            read: false,
            target: "library",
          },
          ...prev.notifications,
        ],
      };
    });
  };

  const returnLibraryBook = (bookId: string) =>
    setState((prev) => ({
      ...prev,
      libraryBooks: (prev.libraryBooks ?? DEFAULT_STATE.libraryBooks).map((b) => {
        if (b.id !== bookId) return b;
        return {
          id: b.id,
          isbn: b.isbn,
          title: b.title,
          author: b.author,
          ...(b.category ? { category: b.category } : {}),
          status: "Available" as const,
          fine: 0,
        };
      }),
    }));

  const librarianUpdateBook = (
    id: string,
    updates: {
      status: LibraryBook["status"];
      issuedTo?: string;
      dueDate?: string;
      fine?: number;
    },
  ) =>
    setState((prev) => ({
      ...prev,
      libraryBooks: prev.libraryBooks.map((book) => {
        if (book.id !== id) return book;
        if (updates.status === "Available") {
          return {
            id: book.id,
            isbn: book.isbn,
            title: book.title,
            author: book.author,
            status: "Available",
            fine: 0,
          };
        }
        return {
          id: book.id,
          isbn: book.isbn,
          title: book.title,
          author: book.author,
          status: "Issued",
          issuedTo: updates.issuedTo ?? book.issuedTo ?? "Aditya Rao",
          dueDate: updates.dueDate ?? book.dueDate ?? "18 Dec 2026",
          fine: updates.fine ?? book.fine,
        };
      }),
    }));

  const addStudentDoubt = (item: Omit<StudentDoubt, "id" | "status" | "time">) =>
    setState((prev) => ({
      ...prev,
      doubts: [
        { ...item, id: `dbt-${Date.now()}`, status: "Open", time: "Just now" },
        ...prev.doubts,
      ],
    }));

  const addQuizAttempt = (
    item: Omit<QuizAttempt, "id" | "date"> & { date?: string },
  ): QuizAttempt => {
    const attempt: QuizAttempt = {
      id: `qa-${Date.now()}`,
      studentId: item.studentId,
      subject: item.subject,
      score: item.score,
      total: item.total,
      pct: item.pct,
      date: item.date ?? new Date().toISOString().slice(0, 10),
      weakTopics: item.weakTopics,
      answers: item.answers,
    };
    setState((prev) => ({
      ...prev,
      quizAttempts: [...prev.quizAttempts, attempt],
    }));
    return attempt;
  };

  const addQuizQuestion = (question: Omit<QuizQuestion, "id">) =>
    setState((prev) => ({
      ...prev,
      quizQuestions: [
        ...prev.quizQuestions,
        { ...question, id: `q-custom-${Date.now()}` },
      ],
    }));

  const addTeacherFeedback = (
    item: Omit<TeacherFeedbackItem, "id" | "date" | "status">,
  ) =>
    setState((prev) => ({
      ...prev,
      teacherFeedbacks: [
        {
          ...item,
          id: `tfb-${Date.now()}`,
          date: "04 Dec 2026",
          status: "Submitted",
        },
        ...prev.teacherFeedbacks,
      ],
    }));

  const acknowledgeTeacherFeedback = (id: string) =>
    setState((prev) => ({
      ...prev,
      teacherFeedbacks: prev.teacherFeedbacks.map((f) =>
        f.id === id ? { ...f, status: "Acknowledged" } : f,
      ),
    }));

  const addGrievance = (item: Omit<GrievanceItem, "id" | "status" | "date">) =>
    setState((prev) => ({
      ...prev,
      grievances: [
        { ...item, id: `gr-${Date.now()}`, status: "Open", date: "04 Dec 2026" },
        ...prev.grievances,
      ],
    }));

  const resetStudentFeeDue = (studentId: string, pendingAmount = 25000) =>
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId
          ? {
              ...s,
              feePaid: Math.max(0, 50000 - pendingAmount),
              feePending: pendingAmount,
            }
          : s,
      ),
    }));

  const updateBookFine = (bookId: string, fine: number) =>
    setState((prev) => ({
      ...prev,
      libraryBooks: (prev.libraryBooks ?? DEFAULT_STATE.libraryBooks).map((b) =>
        b.id === bookId ? { ...b, fine: Math.max(0, Math.round(fine)) } : b,
      ),
    }));

  const addLibraryBook = (input: {
    title: string;
    author: string;
    isbn: string;
    category?: string;
  }) =>
    setState((prev) => ({
      ...prev,
      libraryBooks: [
        {
          id: `bk-${Date.now()}`,
          title: input.title.trim(),
          author: input.author.trim(),
          isbn: input.isbn.trim(),
          ...(input.category ? { category: input.category } : {}),
          status: "Available" as const,
          fine: 0,
        },
        ...(prev.libraryBooks ?? DEFAULT_STATE.libraryBooks),
      ],
    }));

  const addTimetableSlot = (input: Omit<TimetableSlot, "id">): TimetableSlot => {
    const created: TimetableSlot = {
      ...input,
      id: `tt-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    };
    setState((prev) => ({
      ...prev,
      timetable: [...prev.timetable, created],
    }));
    return created;
  };

  const generateTeacherTimetable = (teacherName?: string): TimetableSlot[] => {
    const targetName = teacherName?.trim() || facultyAccess.facultyName;
    const member =
      state.staff.find((s) => s.name === targetName) ??
      state.staff.find((s) => s.empId === state.facultyProfile.empId) ??
      (targetName
        ? ({
            id: `stf-${state.facultyProfile.empId || "active"}`,
            empId: state.facultyProfile.empId || "T101",
            name: targetName,
            subject: facultyAccess.teachingSubjects[0] ?? "General",
            category: "Teaching",
            phone: state.facultyProfile.phone,
            email: state.facultyProfile.email,
            status: "Present",
            isClassTeacher: facultyAccess.isClassTeacher,
            ...(facultyAccess.classTeacherOf ? { classTeacherOf: facultyAccess.classTeacherOf } : {}),
            teachingSubjects:
              facultyAccess.teachingSubjects.length > 0
                ? facultyAccess.teachingSubjects
                : ["General"],
          } satisfies StaffMember)
        : undefined);
    if (!member) return [];
    const existing = state.timetable.filter((s) => s.teacher === member.name);
    if (existing.length > 0) return existing;

    const classNames = Array.from(new Set(state.students.map((s) => s.className)));
    const generated = buildDefaultScheduleForTeacher(member, classNames);
    setState((prev) => {
      if (prev.timetable.some((s) => s.teacher === member.name)) return prev;
      return {
        ...prev,
        timetable: [...prev.timetable, ...generated],
      };
    });
    return generated;
  };

  const addAcademicCalendarEvent = (
    input: Omit<AcademicCalendarEvent, "id">,
  ): AcademicCalendarEvent => {
    const created: AcademicCalendarEvent = {
      ...input,
      id: `cal-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    };
    setState((prev) => ({
      ...prev,
      academicCalendar: [...(prev.academicCalendar ?? DEFAULT_STATE.academicCalendar), created],
      notifications: [
        {
          id: `notif-cal-${created.id}`,
          category: "Academics",
          title: `Calendar ${created.category}: ${created.title}`,
          body: `${created.date}${created.endDate ? ` – ${created.endDate}` : ""} • ${created.description}`,
          time: "Just now",
          read: false,
          target: "alerts",
        },
        ...prev.notifications,
      ],
    }));
    return created;
  };

  const createSubstitution = (input: {
    date: string;
    slotId: string;
    substituteTeacher: string;
    mode: SubstitutionRecord["mode"];
    exchangeSlotId?: string;
    reason: string;
  }) => {
    const todayLabel = formatAttendanceDateLabel(getLocalTodayIso());
    const nowTime = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    setState((prev) => {
      const slot = prev.timetable.find((s) => s.id === input.slotId);
      if (!slot) return prev;
      const exchangeSlot = input.exchangeSlotId
        ? prev.timetable.find((s) => s.id === input.exchangeSlotId)
        : undefined;
      const summary =
        input.mode === "Period Exchange" && exchangeSlot
          ? `Exchanged with ${exchangeSlot.day} ${exchangeSlot.time} • ${exchangeSlot.className} (${exchangeSlot.subject})`
          : undefined;
      const entry: SubstitutionRecord = {
        id: `sub-${Date.now()}`,
        date: input.date,
        slotId: slot.id,
        day: slot.day,
        time: slot.time,
        className: slot.className,
        subject: slot.subject,
        room: slot.room,
        mode: input.mode,
        originalTeacher: slot.teacher,
        substituteTeacher: input.substituteTeacher,
        ...(exchangeSlot ? { exchangeSlotId: exchangeSlot.id } : {}),
        ...(summary ? { exchangeSummary: summary } : {}),
        reason: input.reason.trim(),
        status: "Confirmed",
        createdAt: `${todayLabel}, ${nowTime}`,
      };
      return {
        ...prev,
        substitutions: [entry, ...(prev.substitutions ?? DEFAULT_STATE.substitutions)],
      };
    });
  };

  const updateSubstitution = (
    id: string,
    updates: {
      substituteTeacher?: string;
      status?: SubstitutionRecord["status"];
      reason?: string;
    },
  ) => {
    const todayLabel = formatAttendanceDateLabel(getLocalTodayIso());
    setState((prev) => ({
      ...prev,
      substitutions: (prev.substitutions ?? DEFAULT_STATE.substitutions).map((s) =>
        s.id === id
          ? {
              ...s,
              ...(updates.substituteTeacher
                ? { substituteTeacher: updates.substituteTeacher }
                : {}),
              ...(updates.status ? { status: updates.status } : {}),
              ...(updates.reason !== undefined ? { reason: updates.reason } : {}),
              updatedAt: todayLabel,
            }
          : s,
      ),
    }));
  };

  const submitAssignment = (
    id: string,
    payload: { submissionNote?: string; fileName?: string; fileUrl?: string },
  ) =>
    setState((prev) => {
      const targetAsg = prev.assignments.find((a) => a.id === id);
      const linkedHwId = id.startsWith("asg-") ? id.slice(4) : id;
      const activeStu =
        prev.students.find((s) => s.id === (prev.session?.activeChildId || prev.students[0]?.id)) ??
        prev.students[0];
      const todayIso = getLocalTodayIso();
      const dateLabel = formatAttendanceDateLabel(todayIso);
      const prevSubs = prev.assignmentSubmissions ?? DEFAULT_STATE.assignmentSubmissions;
      const existingSub = activeStu
        ? prevSubs.find(
            (s) =>
              (s.assignmentId === linkedHwId || s.assignmentId === id) &&
              s.studentId === activeStu.id,
          )
        : undefined;

      const createdSub: AssignmentSubmission | null =
        targetAsg && activeStu
          ? {
              id: existingSub?.id ?? `sub-${Date.now()}`,
              assignmentId: linkedHwId,
              studentId: activeStu.id,
              studentName: activeStu.name,
              className: activeStu.className,
              subject: targetAsg.subject,
              unit: "Assignment",
              topic: targetAsg.title,
              assignmentTitle: targetAsg.title,
              workNote: payload.submissionNote?.trim() || "Submitted assignment online.",
              attachmentName:
                payload.fileName?.trim() ||
                `${activeStu.name.split(" ")[0]?.toLowerCase() ?? "student"}_assignment.pdf`,
              ...(payload.fileUrl ? { attachmentUrl: payload.fileUrl } : {}),
              submittedDate: todayIso,
              submittedAt: dateLabel,
              status: "pending",
            }
          : null;

      const nextSubs = createdSub
        ? existingSub
          ? prevSubs.map((s) => (s.id === existingSub.id ? createdSub : s))
          : [createdSub, ...prevSubs]
        : prevSubs;

      return {
        ...prev,
        assignments: prev.assignments.map((a) =>
          a.id === id
            ? {
                ...a,
                status: "Submitted",
                submittedAt: dateLabel,
                ...(payload.submissionNote ? { submissionNote: payload.submissionNote } : {}),
                ...(payload.fileName ? { fileName: payload.fileName } : {}),
                ...(payload.fileUrl ? { fileUrl: payload.fileUrl } : {}),
              }
            : a,
        ),
        homework: prev.homework.map((h) =>
          h.id === linkedHwId || h.id === id
            ? { ...h, completed: false, reviewStatus: "in_review" }
            : h,
        ),
        assignmentSubmissions: nextSubs,
      };
    });

  const gradeAssignment = (
    id: string,
    obtainedMarks: number,
    teacherRemark?: string,
  ) =>
    setState((prev) => {
      const targetAsg = prev.assignments.find((a) => a.id === id);
      const linkedHwId = id.startsWith("asg-") ? id.slice(4) : id;
      const reviewedAt = formatAttendanceDateLabel(getLocalTodayIso());
      return {
        ...prev,
        assignments: prev.assignments.map((a) =>
          a.id === id
            ? {
                ...a,
                status: "Graded",
                obtainedMarks: Math.min(a.maxMarks, Math.max(0, obtainedMarks)),
                ...(teacherRemark ? { teacherRemark } : {}),
              }
            : a,
        ),
        assignmentSubmissions: (
          prev.assignmentSubmissions ?? DEFAULT_STATE.assignmentSubmissions
        ).map((sub) =>
          sub.assignmentId === linkedHwId || sub.assignmentId === id
            ? {
                ...sub,
                status: "approved" as const,
                reviewedAt,
                ...(teacherRemark ? { facultyRemark: teacherRemark } : {}),
              }
            : sub,
        ),
        homework: prev.homework.map((h) =>
          h.id === linkedHwId || h.id === id
            ? { ...h, completed: true, reviewStatus: "done" }
            : h,
        ),
        notifications: targetAsg
          ? [
              {
                id: `notif-grade-${Date.now()}`,
                category: "Academics",
                title: `Assignment Graded: ${targetAsg.title}`,
                body: `Scored ${obtainedMarks}/${targetAsg.maxMarks}${teacherRemark ? ` — ${teacherRemark}` : ""}`,
                time: "Just now",
                read: false,
                target: "assignments",
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      };
    });

  const markNotificationRead = (id: string) =>
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n,
      ),
    }));

  const markAllNotificationsRead = () =>
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));

  const updateStudentProfile = (
    studentId: string,
    updates: Partial<
      Pick<
        StudentProfile,
        "parentPhone" | "email" | "guardianEmail" | "address" | "bloodGroup" | "busStop"
      >
    >,
  ) =>
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? { ...s, ...updates } : s,
      ),
    }));

  const updateStudentSettings = (updates: Partial<StudentSettings>) =>
    setState((prev) => ({
      ...prev,
      studentSettings: { ...prev.studentSettings, ...updates },
    }));

  const resetDemoData = () =>
    setState((prev) => ({
      ...baseState,
      session: prev.session,
    }));

  const submitSupportTicket = (input: {
    category: SupportTicket["category"];
    priority: SupportTicket["priority"];
    subject: string;
    description: string;
    attachmentName?: string;
    attachmentUrl?: string;
  }) => {
    const todayLabel = formatAttendanceDateLabel(getLocalTodayIso());
    const nowTime = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    setState((prev) => {
      const current = prev.supportTickets ?? DEFAULT_STATE.supportTickets;
      const ticketNo = `SUP-2026-${String(105 + current.length)}`;
      const entry: SupportTicket = {
        id: `sup-${Date.now()}`,
        ticketNo,
        facultyId: facultyAccess.empId,
        facultyName: facultyAccess.facultyName,
        category: input.category,
        priority: input.priority,
        subject: input.subject.trim(),
        description: input.description.trim(),
        ...(input.attachmentName ? { attachmentName: input.attachmentName } : {}),
        ...(input.attachmentUrl ? { attachmentUrl: input.attachmentUrl } : {}),
        status: "Open",
        createdAt: `${todayLabel}, ${nowTime}`,
      };
      return {
        ...prev,
        supportTickets: [entry, ...current],
      };
    });
  };

  const updateSupportTicketStatus = (
    ticketId: string,
    status: SupportTicket["status"],
    adminResponse?: string,
  ) => {
    const todayLabel = formatAttendanceDateLabel(getLocalTodayIso());
    setState((prev) => ({
      ...prev,
      supportTickets: (prev.supportTickets ?? DEFAULT_STATE.supportTickets).map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status,
              ...(adminResponse?.trim()
                ? { adminResponse: adminResponse.trim(), respondedAt: todayLabel }
                : {}),
            }
          : t,
      ),
    }));
  };

  const updateFacultySettings = (updates: Partial<FacultySettings>) =>
    setState((prev) => ({
      ...prev,
      facultySettings: {
        ...(prev.facultySettings ?? DEFAULT_STATE.facultySettings),
        ...updates,
      },
    }));

  return (
    <ErpContext.Provider
      value={{
        ...state,
        attendanceBatches: currentBatches,
        attendanceEditLogs: currentEditLogs,
        attendanceEditRequests: currentEditRequests,
        faMarks: currentFaMarks,
        assignmentSubmissions: currentSubmissions,
        libraryBooks: state.libraryBooks ?? DEFAULT_STATE.libraryBooks,
        hallTickets: state.hallTickets ?? DEFAULT_STATE.hallTickets,
        academicCalendar: state.academicCalendar ?? DEFAULT_STATE.academicCalendar,
        substitutions: state.substitutions ?? DEFAULT_STATE.substitutions,
        supportTickets: state.supportTickets ?? DEFAULT_STATE.supportTickets,
        facultySettings: state.facultySettings ?? DEFAULT_STATE.facultySettings,
        hydrated,
        viewport,
        setViewport,
        viewMode,
        setViewMode,
        school,
        login,
        loginWithProfile,
        createStudentProfile,
        createTeacherProfile,
        clearAllData,
        logout,
        setActiveChild,
        payFee,
        toggleHomework,
        toggleStudentHomeworkReview,
        reviewHomework,
        addHomework,
        submitAssignmentWork,
        reviewAssignmentSubmission,
        saveAttendanceBatch,
        requestAttendanceEdit,
        resolveAttendanceEditRequest,
        saveMarks,
        saveFaMarksBatch,
        addBehavior,
        updateBehavior,
        replyParentMessage,
        sendStudentParentMessage,
        replyAsStudentMessage,
        editFacultyMessage,
        deleteFacultyMessage,
        addStudent,
        addStaff,
        addAdmission,
        advanceAdmissionStage,
        addNotice,
        togglePermission,
        addLeaveRequest,
        updateLeaveStatus,
        addStudyMaterial,
        updateStudyMaterial,
        requestLibraryBookAction,
        cancelLibraryBookRequest,
        reviewLibraryBookRequest,
        librarianUpdateBook,
        addStudentDoubt,
        replyStudentDoubt,
        addQuizAttempt,
        addQuizQuestion,
        addTeacherFeedback,
        acknowledgeTeacherFeedback,
        addGrievance,
        resetStudentFeeDue,
        submitAssignment,
        gradeAssignment,
        markNotificationRead,
        markAllNotificationsRead,
        updateStudentProfile,
        updateStudentSettings,
        resetDemoData,
        addLessonPlan,
        updateLessonPlanProgress,
        addOnlineClass,
        updateOnlineClassLink,
        startOnlineClass,
        updateFacultyProfile,
        facultyAccess,
        updateStaffRoleAccess,
        createQuiz,
        submitQuizAttempt,
        punchBiometric,
        submitFacultyLeave,
        submitStudentLeave,
        resolveLeaveRequest,
        deleteNotice,
        generateHallTicket,
        releaseHallTickets,
        revokeHallTicket,
        issueLibraryBook,
        returnLibraryBook,
        updateBookFine,
        addLibraryBook,
        addTimetableSlot,
        generateTeacherTimetable,
        addAcademicCalendarEvent,
        createSubstitution,
        updateSubstitution,
        submitSupportTicket,
        updateSupportTicketStatus,
        updateFacultySettings,
      }}
    >
      {children}
    </ErpContext.Provider>
  );
}

export function useErp() {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error("useErp must be used within ErpProvider");
  return ctx;
}