import type {
  AdmissionEnquiry,
  AssignmentSubmission,
  AttendanceBatchMeta,
  AttendanceSession,
  AttendanceTerm,
  BehaviorRecord,
  BusRoute,
  DailyAttendanceEntry,
  ExamResult,
  FaAssessment,
  FaMarkEntry,
  FeeItem,
  FeeReceipt,
  HomeworkItem,
  NoticeItem,
  NoticePriority,
  ParentMessage,
  RolePermission,
  SchoolTenant,
  StaffMember,
  StudentProfile,
  TimetableSlot,
} from "./erp-types";

export const SCHOOL_SUBJECTS = [
  "Telugu",
  "Hindi",
  "English",
  "Maths",
  "Science",
  "Social",
  "EVS",
] as const;

export const SCHOOL_TENANTS: SchoolTenant[] = [
  {
    code: "MERLIN01",
    name: "Merlin International School",
    shortName: "MERLINFLOW",
    tagline: "CBSE Affiliated • Nursery to Class X",
    academicYear: "2026 – 2027",
    theme: "merlin",
    city: "Hyderabad",
    accentLabel: "Royal Navy & Gold",
  },
  {
    code: "OAK02",
    name: "Oakridge Public School",
    shortName: "OAKRIDGE",
    tagline: "ICSE Curriculum • Class I to Class X",
    academicYear: "2026 – 2027",
    theme: "oakridge",
    city: "Bengaluru",
    accentLabel: "Emerald & Amber",
  },
  {
    code: "SUN03",
    name: "Sunrise Global Academy",
    shortName: "SUNRISE",
    tagline: "State & CBSE • Pre-Primary to Class X",
    academicYear: "2026 – 2027",
    theme: "sunrise",
    city: "Pune",
    accentLabel: "Crimson & Gold",
  },
];

export const INITIAL_STUDENTS: StudentProfile[] = [
  { id: "stu-1", admissionNo: "A1024", name: "Aditya Rao", className: "Class X - A", rollNo: 1, email: "aditya.rao@merlinflow.edu.in", dateOfBirth: "14 Mar 2011", gender: "Male", house: "Sapphire Blue", address: "Plot 42, Jubilee Hills Rd 12, Hyderabad – 500033", parentName: "Rao K. (Father)", parentPhone: "+91 98765 43210", guardianEmail: "rao.family@merlinflow.in", bloodGroup: "O+", busRouteId: "bus-1", busStop: "Film Nagar Cross", attendancePct: 94, feePaid: 45000, feePending: 5000, status: "active" },
  { id: "stu-2", admissionNo: "A1025", name: "Ananya Rao", className: "Class VI - B", rollNo: 14, email: "ananya.rao@merlinflow.edu.in", dateOfBirth: "22 Aug 2015", gender: "Female", house: "Emerald Green", address: "Plot 42, Jubilee Hills Rd 12, Hyderabad – 500033", parentName: "Rao K. (Father)", parentPhone: "+91 98765 43210", guardianEmail: "rao.family@merlinflow.in", bloodGroup: "O+", busRouteId: "bus-1", busStop: "Film Nagar Cross", attendancePct: 96, feePaid: 38000, feePending: 0, status: "active" },
  { id: "stu-3", admissionNo: "A1026", name: "Bhavana K", className: "Class X - A", rollNo: 2, email: "bhavana.k@merlinflow.edu.in", dateOfBirth: "09 Nov 2011", gender: "Female", house: "Ruby Red", address: "Villa 18, Kondapur Main Rd, Hyderabad – 500084", parentName: "Kiran K.", parentPhone: "+91 98675 55432", guardianEmail: "kiran.k@merlinflow.in", bloodGroup: "B+", busRouteId: "bus-2", busStop: "Gachibowli Circle", attendancePct: 91, feePaid: 40000, feePending: 10000, status: "active" },
  { id: "stu-4", admissionNo: "A1027", name: "Charan S", className: "Class X - A", rollNo: 3, email: "charan.s@merlinflow.edu.in", dateOfBirth: "19 Jan 2011", gender: "Male", house: "Topaz Gold", address: "Apt 404, Madhapur Hitech City, Hyderabad – 500081", parentName: "Suresh S.", parentPhone: "+91 93456 78120", guardianEmail: "suresh.s@merlinflow.in", bloodGroup: "A+", busRouteId: "bus-2", busStop: "Gachibowli Circle", attendancePct: 89, feePaid: 50000, feePending: 0, status: "active" },
  { id: "stu-5", admissionNo: "A1028", name: "Deepika P", className: "Class X - A", rollNo: 4, email: "deepika.p@merlinflow.edu.in", dateOfBirth: "03 Jun 2011", gender: "Female", house: "Sapphire Blue", address: "12-4, Banjara Hills Rd 5, Hyderabad – 500034", parentName: "Prakash P.", parentPhone: "+91 91234 56789", guardianEmail: "prakash.p@merlinflow.in", bloodGroup: "AB+", busRouteId: "bus-1", busStop: "Banjara Hills Rd 12", attendancePct: 95, feePaid: 45000, feePending: 5000, status: "active" },
  { id: "stu-6", admissionNo: "A1029", name: "Eshwar G", className: "Class IX - B", rollNo: 8, email: "eshwar.g@merlinflow.edu.in", dateOfBirth: "27 Sep 2012", gender: "Male", house: "Emerald Green", address: "Plot 9, Manikonda Lanco Hills, Hyderabad – 500089", parentName: "Ganesh G.", parentPhone: "+91 99887 76655", guardianEmail: "ganesh.g@merlinflow.in", bloodGroup: "O-", busRouteId: "bus-3", busStop: "Madhapur Metro", attendancePct: 88, feePaid: 42000, feePending: 8000, status: "active" },
];

export const INITIAL_ATTENDANCE: DailyAttendanceEntry[] = [
  // Term 2 (Nov – Dec 2026): Aditya Rao -> 13 Present, 5 Absent, 2 Leave (20 sessions = 65%)
  { id: "att-t2-1", studentId: "stu-1", date: "2026-12-02", term: "Term 2", am: "present", pm: "present" },
  { id: "att-t2-2", studentId: "stu-1", date: "2026-12-01", term: "Term 2", am: "present", pm: "present" },
  { id: "att-t2-3", studentId: "stu-1", date: "2026-11-30", term: "Term 2", am: "present", pm: "leave" },
  { id: "att-t2-4", studentId: "stu-1", date: "2026-11-29", term: "Term 2", am: "absent", pm: "absent" },
  { id: "att-t2-5", studentId: "stu-1", date: "2026-11-27", term: "Term 2", am: "present", pm: "present" },
  { id: "att-t2-6", studentId: "stu-1", date: "2026-11-26", term: "Term 2", am: "present", pm: "absent" },
  { id: "att-t2-7", studentId: "stu-1", date: "2026-11-25", term: "Term 2", am: "present", pm: "present" },
  { id: "att-t2-8", studentId: "stu-1", date: "2026-11-24", term: "Term 2", am: "leave", pm: "absent" },
  { id: "att-t2-9", studentId: "stu-1", date: "2026-11-22", term: "Term 2", am: "present", pm: "present" },
  { id: "att-t2-10", studentId: "stu-1", date: "2026-11-21", term: "Term 2", am: "present", pm: "absent" },

  // Term 1 (Jun – Oct 2026): Aditya Rao -> 27 Present, 2 Absent, 1 Leave (30 sessions = 90%)
  { id: "att-t1-1", studentId: "stu-1", date: "2026-10-22", term: "Term 1", am: "present", pm: "present" },
  { id: "att-t1-2", studentId: "stu-1", date: "2026-10-21", term: "Term 1", am: "present", pm: "present" },
  { id: "att-t1-3", studentId: "stu-1", date: "2026-10-20", term: "Term 1", am: "present", pm: "leave" },
  { id: "att-t1-4", studentId: "stu-1", date: "2026-10-18", term: "Term 1", am: "present", pm: "present" },
  { id: "att-t1-5", studentId: "stu-1", date: "2026-10-16", term: "Term 1", am: "present", pm: "present" },
  { id: "att-t1-6", studentId: "stu-1", date: "2026-10-14", term: "Term 1", am: "absent", pm: "present" },
  { id: "att-t1-7", studentId: "stu-1", date: "2026-10-11", term: "Term 1", am: "present", pm: "present" },
  { id: "att-t1-8", studentId: "stu-1", date: "2026-10-08", term: "Term 1", am: "present", pm: "present" },
  { id: "att-t1-9", studentId: "stu-1", date: "2026-09-25", term: "Term 1", am: "present", pm: "present" },
  { id: "att-t1-10", studentId: "stu-1", date: "2026-09-22", term: "Term 1", am: "present", pm: "present" },
  { id: "att-t1-11", studentId: "stu-1", date: "2026-09-18", term: "Term 1", am: "present", pm: "absent" },
  { id: "att-t1-12", studentId: "stu-1", date: "2026-09-12", term: "Term 1", am: "present", pm: "present" },
  { id: "att-t1-13", studentId: "stu-1", date: "2026-08-28", term: "Term 1", am: "present", pm: "present" },
  { id: "att-t1-14", studentId: "stu-1", date: "2026-08-19", term: "Term 1", am: "present", pm: "present" },
  { id: "att-t1-15", studentId: "stu-1", date: "2026-07-15", term: "Term 1", am: "present", pm: "present" },

  // Other students
  { id: "att-2", studentId: "stu-2", date: "2026-12-02", term: "Term 2", am: "present", pm: "present" },
  { id: "att-3", studentId: "stu-3", date: "2026-12-02", term: "Term 2", am: "present", pm: "present" },
  { id: "att-4", studentId: "stu-4", date: "2026-12-02", term: "Term 2", am: "present", pm: "absent" },
  { id: "att-5", studentId: "stu-5", date: "2026-12-02", term: "Term 2", am: "present", pm: "present" },
  { id: "att-9", studentId: "stu-2", date: "2026-12-01", term: "Term 2", am: "present", pm: "present" },
];

export const INITIAL_BUS_ROUTES: BusRoute[] = [
  {
    id: "bus-1",
    routeNo: "Route 04",
    name: "Jubilee Hills – Campus Express",
    vehicleNo: "TS 09 UB 4421",
    driverName: "Ramesh Yadav",
    driverPhone: "+91 98480 11223",
    attendantName: "Lakshmi Devi",
    etaMinutes: 7,
    currentStop: "Film Nagar Cross",
    speedKmh: 28,
    studentsCount: 34,
    stops: [
      { name: "Madhapur Metro", time: "07:25 AM", status: "passed" },
      { name: "Jubilee Checkpost", time: "07:38 AM", status: "passed" },
      { name: "Film Nagar Cross", time: "07:48 AM", status: "current" },
      { name: "Banjara Hills Rd 12", time: "07:55 AM", status: "upcoming" },
      { name: "School Main Gate", time: "08:10 AM", status: "upcoming" },
    ],
  },
  {
    id: "bus-2",
    routeNo: "Route 07",
    name: "Kondapur – Hitech Corridor",
    vehicleNo: "TS 09 UB 7718",
    driverName: "Srinivas Rao",
    driverPhone: "+91 98480 44556",
    attendantName: "Padma K.",
    etaMinutes: 12,
    currentStop: "Gachibowli Circle",
    speedKmh: 32,
    studentsCount: 41,
    stops: [
      { name: "Kondapur X Roads", time: "07:20 AM", status: "passed" },
      { name: "Gachibowli Circle", time: "07:40 AM", status: "current" },
      { name: "Biodiversity Park", time: "07:52 AM", status: "upcoming" },
      { name: "School Main Gate", time: "08:10 AM", status: "upcoming" },
    ],
  },
];

export const FEE_STRUCTURE: FeeItem[] = [
  { label: "Tuition Fee (Annual)", amount: 38000 },
  { label: "Science & Computer Lab", amount: 5000 },
  { label: "Library & Digital Resources", amount: 3000 },
  { label: "Sports & Activity Fee", amount: 2000 },
  { label: "Examination Fee", amount: 2000 },
];

export const INITIAL_RECEIPTS: FeeReceipt[] = [
  { id: "rec-1", receiptNo: "MF260142", studentId: "stu-1", title: "Term-II Tuition Fee", amount: 25000, date: "15 Aug 2026", mode: "UPI", status: "Paid" },
  { id: "rec-2", receiptNo: "MF260089", studentId: "stu-1", title: "Term-I Tuition & Lab Fee", amount: 20000, date: "10 Apr 2026", mode: "Net Banking", status: "Paid" },
  { id: "rec-3", receiptNo: "MF260110", studentId: "stu-2", title: "Annual Fee (Full)", amount: 38000, date: "12 Apr 2026", mode: "Card", status: "Paid" },
];

export const INITIAL_HOMEWORK: HomeworkItem[] = [
  { id: "hw-1", className: "Class X - A", subject: "Mathematics", unit: "Unit 4: Algebra", topic: "Quadratic Equations & Factorization", title: "Quadratic Equations — Exercise 4.3", description: "Solve Q1 to Q8 in your classwork notebook and show full factorization steps.", dueDate: "04 Dec 2026", assignedBy: "Dr. Priya Menon", completed: false, reviewStatus: "pending" },
  { id: "hw-2", className: "Class X - A", subject: "Science", unit: "Unit 3: Organic Chemistry", topic: "Carbon & Its Compounds", title: "Carbon & Its Compounds Worksheet", description: "Draw electron dot structures for methane, ethane, and ethanoic acid.", dueDate: "05 Dec 2026", assignedBy: "Aravind Kumar", completed: false, reviewStatus: "in_review" },
  { id: "hw-3", className: "Class X - A", subject: "English", unit: "Unit 2: Formal Composition", topic: "Official Letters", title: "Formal Letter Writing Practice", description: "Write a letter to the Municipal Commissioner on rainwater harvesting.", dueDate: "03 Dec 2026", assignedBy: "Leela Nair", completed: true, reviewStatus: "done" },
  { id: "hw-4", className: "Class VI - B", subject: "Mathematics", unit: "Unit 3: Number Systems", topic: "Fractions & Decimals", title: "Fractions & Decimals Drill", description: "Complete workbook page 42 (Problems 1–10).", dueDate: "04 Dec 2026", assignedBy: "Dr. Priya Menon", completed: false, reviewStatus: "pending" },
  { id: "hw-5", className: "Class IX - B", subject: "Mathematics", unit: "Unit 5: Geometry", topic: "Triangles & Congruence", title: "Triangle Congruence Proofs", description: "Prove SAS and ASA congruence exercises 1–5.", dueDate: "06 Dec 2026", assignedBy: "Dr. Priya Menon", completed: false, reviewStatus: "pending" },
];

export const INITIAL_SUBMISSIONS: AssignmentSubmission[] = [
  {
    id: "sub-1",
    assignmentId: "hw-1",
    studentId: "stu-1",
    studentName: "Aditya Rao",
    className: "Class X - A",
    subject: "Mathematics",
    unit: "Unit 4: Algebra",
    topic: "Quadratic Equations & Factorization",
    assignmentTitle: "Quadratic Equations — Exercise 4.3",
    workNote: "Solved Q1 to Q8 showing discriminant and root factorization steps.",
    attachmentName: "aditya_ex4_3_maths.pdf",
    attachmentType: "application/pdf",
    submittedDate: "2026-12-03",
    submittedAt: "03 Dec 2026 • 05:40 PM",
    status: "pending",
  },
  {
    id: "sub-2",
    assignmentId: "hw-1",
    studentId: "stu-3",
    studentName: "Bhavana K",
    className: "Class X - A",
    subject: "Mathematics",
    unit: "Unit 4: Algebra",
    topic: "Quadratic Equations & Factorization",
    assignmentTitle: "Quadratic Equations — Exercise 4.3",
    workNote: "Completed Q1–Q6 in notebook; attempted Q7–Q8.",
    attachmentName: "bhavana_quadratic_notes.pdf",
    attachmentType: "application/pdf",
    submittedDate: "2026-12-03",
    submittedAt: "03 Dec 2026 • 06:15 PM",
    status: "pending",
  },
  {
    id: "sub-3",
    assignmentId: "hw-4",
    studentId: "stu-2",
    studentName: "Ananya Rao",
    className: "Class VI - B",
    subject: "Mathematics",
    unit: "Unit 3: Number Systems",
    topic: "Fractions & Decimals",
    assignmentTitle: "Fractions & Decimals Drill",
    workNote: "Completed workbook page 42 problems 1 to 10 with rough work.",
    attachmentName: "ananya_fractions_p42.pdf",
    attachmentType: "application/pdf",
    submittedDate: "2026-12-04",
    submittedAt: "04 Dec 2026 • 09:50 AM",
    status: "pending",
  },
  {
    id: "sub-4",
    assignmentId: "hw-5",
    studentId: "stu-6",
    studentName: "Eshwar G",
    className: "Class IX - B",
    subject: "Mathematics",
    unit: "Unit 5: Geometry",
    topic: "Triangles & Congruence",
    assignmentTitle: "Triangle Congruence Proofs",
    workNote: "Attached geometric diagrams and SAS/ASA step proofs.",
    attachmentName: "eshwar_triangles_proofs.pdf",
    attachmentType: "application/pdf",
    submittedDate: "2026-12-04",
    submittedAt: "04 Dec 2026 • 10:10 AM",
    status: "pending",
  },
  {
    id: "sub-5",
    assignmentId: "hw-2",
    studentId: "stu-4",
    studentName: "Charan S",
    className: "Class X - A",
    subject: "Science",
    unit: "Unit 3: Organic Chemistry",
    topic: "Carbon & Its Compounds",
    assignmentTitle: "Carbon & Its Compounds Worksheet",
    workNote: "Uploaded electron dot structures for methane, ethane, and ethanoic acid.",
    attachmentName: "charan_carbon_structures.pdf",
    attachmentType: "application/pdf",
    submittedDate: "2026-12-02",
    submittedAt: "02 Dec 2026 • 06:30 PM",
    status: "approved",
    facultyRemark: "Accurate covalent bond diagrams!",
    reviewedAt: "03 Dec 2026",
  },
];

export const INITIAL_RESULTS: ExamResult[] = [
  {
    id: "res-stu1-fa1",
    studentId: "stu-1",
    examCode: "FA1",
    category: "Formative",
    termGroup: "Term 1",
    term: "Formative Assessment – I (FA-1)",
    examDate: "Jul 2026",
    published: true,
    subjects: [
      { subject: "Telugu", marks: 17, maxMarks: 20, grade: "A" },
      { subject: "Hindi", marks: 17, maxMarks: 20, grade: "A" },
      { subject: "English", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Maths", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Science", marks: 17, maxMarks: 20, grade: "A" },
      { subject: "Social", marks: 16, maxMarks: 20, grade: "A" },
      { subject: "EVS", marks: 19, maxMarks: 20, grade: "A+" },
    ],
  },
  {
    id: "res-stu1-fa2",
    studentId: "stu-1",
    examCode: "FA2",
    category: "Formative",
    termGroup: "Term 1",
    term: "Formative Assessment – II (FA-2)",
    examDate: "Aug 2026",
    published: true,
    subjects: [
      { subject: "Telugu", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Hindi", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "English", marks: 17, maxMarks: 20, grade: "A" },
      { subject: "Maths", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Science", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Social", marks: 17, maxMarks: 20, grade: "A" },
      { subject: "EVS", marks: 19, maxMarks: 20, grade: "A+" },
    ],
  },
  {
    id: "res-stu1-sa1",
    studentId: "stu-1",
    examCode: "SA1",
    category: "Summative",
    termGroup: "Term 1",
    term: "Summative Assessment – I (SA-1)",
    examDate: "Oct 2026",
    published: true,
    subjects: [
      { subject: "Telugu", marks: 91, maxMarks: 100, grade: "A+" },
      { subject: "Hindi", marks: 93, maxMarks: 100, grade: "A+" },
      { subject: "English", marks: 90, maxMarks: 100, grade: "A+" },
      { subject: "Maths", marks: 95, maxMarks: 100, grade: "A+" },
      { subject: "Science", marks: 91, maxMarks: 100, grade: "A+" },
      { subject: "Social", marks: 88, maxMarks: 100, grade: "A" },
      { subject: "EVS", marks: 94, maxMarks: 100, grade: "A+" },
    ],
  },
  {
    id: "res-stu1-fa3",
    studentId: "stu-1",
    examCode: "FA3",
    category: "Formative",
    termGroup: "Term 2",
    term: "Formative Assessment – III (FA-3)",
    examDate: "Nov 2026",
    published: true,
    subjects: [
      { subject: "Telugu", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Hindi", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "English", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Maths", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Science", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Social", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "EVS", marks: 19, maxMarks: 20, grade: "A+" },
    ],
  },
  {
    id: "res-stu1-fa4",
    studentId: "stu-1",
    examCode: "FA4",
    category: "Formative",
    termGroup: "Term 2",
    term: "Formative Assessment – IV (FA-4)",
    examDate: "Jan 2027",
    published: true,
    subjects: [
      { subject: "Telugu", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Hindi", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "English", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Maths", marks: 20, maxMarks: 20, grade: "A+" },
      { subject: "Science", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Social", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "EVS", marks: 20, maxMarks: 20, grade: "A+" },
    ],
  },
  {
    id: "res-stu1-sa2",
    studentId: "stu-1",
    examCode: "SA2",
    category: "Summative",
    termGroup: "Term 2",
    term: "Summative Assessment – II (SA-2)",
    examDate: "Mar 2027",
    published: true,
    subjects: [
      { subject: "Telugu", marks: 93, maxMarks: 100, grade: "A+" },
      { subject: "Hindi", marks: 95, maxMarks: 100, grade: "A+" },
      { subject: "English", marks: 91, maxMarks: 100, grade: "A+" },
      { subject: "Maths", marks: 98, maxMarks: 100, grade: "A+" },
      { subject: "Science", marks: 94, maxMarks: 100, grade: "A+" },
      { subject: "Social", marks: 92, maxMarks: 100, grade: "A+" },
      { subject: "EVS", marks: 96, maxMarks: 100, grade: "A+" },
    ],
  },
  {
    id: "res-stu2-fa1",
    studentId: "stu-2",
    examCode: "FA1",
    category: "Formative",
    termGroup: "Term 1",
    term: "Formative Assessment – I (FA-1)",
    examDate: "Jul 2026",
    published: true,
    subjects: [
      { subject: "Telugu", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Hindi", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "English", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Maths", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Science", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Social", marks: 17, maxMarks: 20, grade: "A" },
      { subject: "EVS", marks: 19, maxMarks: 20, grade: "A+" },
    ],
  },
  {
    id: "res-stu2-fa2",
    studentId: "stu-2",
    examCode: "FA2",
    category: "Formative",
    termGroup: "Term 1",
    term: "Formative Assessment – II (FA-2)",
    examDate: "Aug 2026",
    published: true,
    subjects: [
      { subject: "Telugu", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Hindi", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "English", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Maths", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Science", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Social", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "EVS", marks: 20, maxMarks: 20, grade: "A+" },
    ],
  },
  {
    id: "res-stu2-sa1",
    studentId: "stu-2",
    examCode: "SA1",
    category: "Summative",
    termGroup: "Term 1",
    term: "Summative Assessment – I (SA-1)",
    examDate: "Oct 2026",
    published: true,
    subjects: [
      { subject: "Telugu", marks: 94, maxMarks: 100, grade: "A+" },
      { subject: "Hindi", marks: 93, maxMarks: 100, grade: "A+" },
      { subject: "English", marks: 96, maxMarks: 100, grade: "A+" },
      { subject: "Maths", marks: 95, maxMarks: 100, grade: "A+" },
      { subject: "Science", marks: 92, maxMarks: 100, grade: "A+" },
      { subject: "Social", marks: 89, maxMarks: 100, grade: "A" },
      { subject: "EVS", marks: 97, maxMarks: 100, grade: "A+" },
    ],
  },
  {
    id: "res-stu2-fa3",
    studentId: "stu-2",
    examCode: "FA3",
    category: "Formative",
    termGroup: "Term 2",
    term: "Formative Assessment – III (FA-3)",
    examDate: "Nov 2026",
    published: true,
    subjects: [
      { subject: "Telugu", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Hindi", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "English", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "Maths", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Science", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Social", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "EVS", marks: 19, maxMarks: 20, grade: "A+" },
    ],
  },
  {
    id: "res-stu2-fa4",
    studentId: "stu-2",
    examCode: "FA4",
    category: "Formative",
    termGroup: "Term 2",
    term: "Formative Assessment – IV (FA-4)",
    examDate: "Jan 2027",
    published: true,
    subjects: [
      { subject: "Telugu", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Hindi", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "English", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Maths", marks: 20, maxMarks: 20, grade: "A+" },
      { subject: "Science", marks: 19, maxMarks: 20, grade: "A+" },
      { subject: "Social", marks: 18, maxMarks: 20, grade: "A+" },
      { subject: "EVS", marks: 20, maxMarks: 20, grade: "A+" },
    ],
  },
  {
    id: "res-stu2-sa2",
    studentId: "stu-2",
    examCode: "SA2",
    category: "Summative",
    termGroup: "Term 2",
    term: "Summative Assessment – II (SA-2)",
    examDate: "Mar 2027",
    published: true,
    subjects: [
      { subject: "Telugu", marks: 95, maxMarks: 100, grade: "A+" },
      { subject: "Hindi", marks: 94, maxMarks: 100, grade: "A+" },
      { subject: "English", marks: 96, maxMarks: 100, grade: "A+" },
      { subject: "Maths", marks: 97, maxMarks: 100, grade: "A+" },
      { subject: "Science", marks: 94, maxMarks: 100, grade: "A+" },
      { subject: "Social", marks: 91, maxMarks: 100, grade: "A+" },
      { subject: "EVS", marks: 98, maxMarks: 100, grade: "A+" },
    ],
  },
];

export const INITIAL_TIMETABLE: TimetableSlot[] = [
  { id: "tt-m1", day: "Mon", time: "09:00 – 09:50 AM", subject: "Mathematics", className: "Class X - A", room: "Room 201", teacher: "Dr. Priya Menon", tone: "sky" },
  { id: "tt-m2", day: "Mon", time: "10:00 – 10:50 AM", subject: "Mathematics", className: "Class IX - B", room: "Room 109", teacher: "Dr. Priya Menon", tone: "mint" },
  { id: "tt-m3", day: "Mon", time: "11:10 – 12:00 PM", subject: "Science", className: "Class X - A", room: "Science Lab", teacher: "Aravind Kumar", tone: "lavender" },
  { id: "tt-t1", day: "Tue", time: "09:00 – 09:50 AM", subject: "Mathematics", className: "Class VI - B", room: "Room 105", teacher: "Dr. Priya Menon", tone: "peach" },
  { id: "tt-t2", day: "Tue", time: "10:00 – 10:50 AM", subject: "English", className: "Class X - A", room: "Room 201", teacher: "Leela Nair", tone: "sky" },
  { id: "tt-1", day: "Wed", time: "09:00 – 09:50 AM", subject: "Mathematics", className: "Class X - A", room: "Room 201", teacher: "Dr. Priya Menon", tone: "sky" },
  { id: "tt-2", day: "Wed", time: "10:00 – 10:50 AM", subject: "Science", className: "Class X - A", room: "Science Lab", teacher: "Aravind Kumar", tone: "mint" },
  { id: "tt-3", day: "Wed", time: "11:10 – 12:00 PM", subject: "English", className: "Class X - A", room: "Room 201", teacher: "Leela Nair", tone: "lavender" },
  { id: "tt-4", day: "Wed", time: "01:00 – 01:50 PM", subject: "Social Studies", className: "Class X - A", room: "Room 204", teacher: "Meera Joshi", tone: "peach" },
  { id: "tt-5", day: "Thu", time: "09:00 – 09:50 AM", subject: "Mathematics", className: "Class VI - B", room: "Room 105", teacher: "Dr. Priya Menon", tone: "sky" },
  { id: "tt-6", day: "Thu", time: "10:00 – 10:50 AM", subject: "Computer Science", className: "Class X - A", room: "Comp Lab", teacher: "Rakesh S", tone: "lavender" },
  { id: "tt-f1", day: "Fri", time: "09:00 – 09:50 AM", subject: "Mathematics", className: "Class X - A", room: "Room 201", teacher: "Dr. Priya Menon", tone: "mint" },
  { id: "tt-f2", day: "Fri", time: "11:10 – 12:00 PM", subject: "Mathematics", className: "Class IX - B", room: "Room 109", teacher: "Dr. Priya Menon", tone: "sky" },
  { id: "tt-f3", day: "Fri", time: "01:00 – 01:50 PM", subject: "Science", className: "Class VI - B", room: "Room 105", teacher: "Aravind Kumar", tone: "peach" },
  { id: "tt-s1", day: "Sat", time: "09:00 – 09:50 AM", subject: "Mathematics", className: "Class X - A", room: "Room 201", teacher: "Dr. Priya Menon", tone: "lavender" },
  { id: "tt-s2", day: "Sat", time: "10:00 – 10:50 AM", subject: "Doubt & Revision Lab", className: "Class VI - B", room: "Room 105", teacher: "Dr. Priya Menon", tone: "mint" },
];

export const INITIAL_NOTICES: NoticeItem[] = [
  {
    id: "not-1",
    title: "Annual Sports Day 2026",
    body: "Students must report by 8:30 AM in house uniforms at the main ground on 12 Dec 2026.",
    date: "2h ago",
    audience: "All",
    category: "Event",
    publishedBy: "School Administration",
    senderRole: "Admin",
    priority: "Low",
  },
  {
    id: "not-2",
    title: "Term-III Fee Due Reminder",
    body: "Kindly clear pending Term-III tuition fees before 20 Dec 2026 to avoid late charges.",
    date: "5h ago",
    audience: "Parents",
    category: "Fee",
    publishedBy: "Accounts & Administration",
    senderRole: "Admin",
    priority: "Medium",
  },
  {
    id: "not-3",
    title: "Pre-Board Exam Schedule Released",
    body: "Class X Pre-Board timetable is now live under Examinations. Hall tickets open next week.",
    date: "1d ago",
    audience: "All",
    category: "Exam",
    publishedBy: "Principal Office",
    senderRole: "Admin",
    priority: "High",
  },
  {
    id: "not-7",
    title: "Science & Maths Practical Record Verification",
    body: "Submit signed lab manuals and project files to subject teachers by 06 Dec 2026.",
    date: "3h ago",
    audience: "All",
    category: "Exam",
    publishedBy: "Science & Maths Dept.",
    senderRole: "Admin",
    priority: "High",
  },
  {
    id: "not-4",
    title: "Faculty Academic Review & CBSE Audit Briefing",
    body: "All teaching faculty members are requested to join the Term II syllabus review at 03:45 PM in the Auditorium.",
    date: "3h ago",
    audience: "Faculty",
    category: "Event",
    publishedBy: "School Administration",
    senderRole: "Admin",
    priority: "Important",
  },
  {
    id: "not-5",
    title: "Class X - A Practical Graph Sheets Reminder",
    body: "Students of Class X - A must bring geometry boxes and signed maths lab journals tomorrow.",
    date: "Today, 09:15 AM",
    audience: "Class",
    category: "Exam",
    className: "Class X - A",
    publishedBy: "Dr. Priya Menon (Class Teacher)",
    senderRole: "Class Teacher",
    priority: "Normal",
  },
  {
    id: "not-6",
    title: "Class VI - B Science Herbarium Kit Submission",
    body: "Class VI - B students should submit leaf taxonomy notebooks in Science Lab Period 2.",
    date: "Yesterday",
    audience: "Class",
    category: "Event",
    className: "Class VI - B",
    publishedBy: "Aravind Kumar (Class Teacher)",
    senderRole: "Class Teacher",
    priority: "Normal",
  },
];

export const INITIAL_BEHAVIOR: BehaviorRecord[] = [
  {
    id: "beh-1",
    studentId: "stu-1",
    studentName: "Aditya Rao",
    className: "Class X - A",
    type: "Positive",
    performanceCategory: "Teamwork & Leadership",
    rating: 5,
    description: "Led the inter-school Science Exhibition team to 1st place.",
    date: "01 Dec 2026",
    loggedBy: "Dr. Priya Menon",
  },
  {
    id: "beh-2",
    studentId: "stu-4",
    studentName: "Charan S",
    className: "Class X - A",
    type: "Remark",
    performanceCategory: "Discipline & Punctuality",
    rating: 3,
    description: "Needs to submit Mathematics lab record on time.",
    date: "30 Nov 2026",
    loggedBy: "Dr. Priya Menon",
  },
  {
    id: "beh-3",
    studentId: "stu-2",
    studentName: "Ananya Rao",
    className: "Class VI - B",
    type: "Positive",
    performanceCategory: "Academic Participation",
    rating: 5,
    description: "Actively explained fraction simplification steps to peers in class.",
    date: "02 Dec 2026",
    loggedBy: "Dr. Priya Menon",
  },
  {
    id: "beh-4",
    studentId: "stu-6",
    studentName: "Eshwar G",
    className: "Class IX - B",
    type: "Remark",
    performanceCategory: "Classroom Conduct",
    rating: 4,
    description: "Participated well in group quiz; encouraged to double-check geometry proofs.",
    date: "03 Dec 2026",
    loggedBy: "Dr. Priya Menon",
  },
];

export const INITIAL_MESSAGES: ParentMessage[] = [
  {
    id: "msg-1",
    studentId: "stu-1",
    parentName: "Rao K. (Aditya's Father)",
    studentName: "Aditya Rao",
    className: "Class X - A",
    lastMessage: "Thank you ma'am, he will revise Chapter 4 tonight.",
    time: "10:24 AM",
    unread: 1,
    messages: [
      { id: "cmsg-1", sender: "faculty", text: "Hello Mr. Rao, Aditya scored 98/100 in Term-I Maths. Please have him practice the Quadratic Equations sheet.", time: "10:15 AM" },
      { id: "cmsg-2", sender: "parent", text: "Thank you ma'am, he will revise Chapter 4 tonight.", time: "10:24 AM" },
    ],
  },
  {
    id: "msg-2",
    studentId: "stu-3",
    parentName: "Kiran K. (Bhavana's Parent)",
    studentName: "Bhavana K",
    className: "Class X - A",
    lastMessage: "Can we schedule a brief PTM call on Friday?",
    time: "Yesterday",
    unread: 0,
    messages: [
      { id: "cmsg-3", sender: "parent", text: "Can we schedule a brief PTM call on Friday?", time: "Yesterday" },
    ],
  },
];

export const INITIAL_STAFF: StaffMember[] = [
  {
    id: "stf-1",
    empId: "F1027",
    name: "Dr. Priya Menon",
    subject: "Mathematics",
    category: "Teaching",
    phone: "+91 98450 22110",
    email: "priya.menon@merlinflow.in",
    status: "Present",
    isClassTeacher: true,
    classTeacherOf: "Class X - A",
    teachingSubjects: ["Mathematics"],
  },
  {
    id: "stf-2",
    empId: "F1028",
    name: "Aravind Kumar",
    subject: "Science",
    category: "Teaching",
    phone: "+91 98450 33112",
    email: "aravind.k@merlinflow.in",
    status: "Present",
    isClassTeacher: true,
    classTeacherOf: "Class VI - B",
    teachingSubjects: ["Science"],
  },
  {
    id: "stf-3",
    empId: "F1029",
    name: "Leela Nair",
    subject: "English",
    category: "Teaching",
    phone: "+91 98450 44118",
    email: "leela.nair@merlinflow.in",
    status: "Present",
    isClassTeacher: false,
    teachingSubjects: ["English"],
  },
  {
    id: "stf-4",
    empId: "F1030",
    name: "Rakesh S",
    subject: "Computer Science",
    category: "Teaching",
    phone: "+91 98450 55119",
    email: "rakesh.s@merlinflow.in",
    status: "Leave",
    isClassTeacher: true,
    classTeacherOf: "Class IX - B",
    teachingSubjects: ["Computer Science", "Mathematics"],
  },
  {
    id: "stf-5",
    empId: "N2004",
    name: "Suresh Babu",
    subject: "Transport Coordinator",
    category: "Non-Teaching",
    phone: "+91 98450 66120",
    email: "transport@merlinflow.in",
    status: "Present",
    isClassTeacher: false,
    teachingSubjects: [],
  },
];

export const INITIAL_ADMISSIONS: AdmissionEnquiry[] = [
  { id: "adm-1", studentName: "Vivaan Sharma", applyingClass: "Class I", parentName: "Rohit Sharma", phone: "+91 98111 22334", stage: "Shortlisted", date: "02 Dec 2026" },
  { id: "adm-2", studentName: "Diya Reddy", applyingClass: "Class V", parentName: "Kavitha Reddy", phone: "+91 98222 33445", stage: "Application", date: "01 Dec 2026" },
  { id: "adm-3", studentName: "Kabir Verma", applyingClass: "Class VIII", parentName: "Anil Verma", phone: "+91 98333 44556", stage: "Admitted", date: "28 Nov 2026" },
  { id: "adm-4", studentName: "Meera Iyer", applyingClass: "Class III", parentName: "Subramanian Iyer", phone: "+91 98444 55667", stage: "Enquiry", date: "02 Dec 2026" },
];

export const INITIAL_PERMISSIONS: RolePermission[] = [
  { role: "School Admin", attendance: true, fees: true, exams: true, transport: true, circulars: true, admissions: true },
  { role: "Principal", attendance: true, fees: true, exams: true, transport: true, circulars: true, admissions: true },
  { role: "Faculty", attendance: true, fees: false, exams: true, transport: false, circulars: true, admissions: false },
  { role: "Parent / Student", attendance: false, fees: true, exams: false, transport: true, circulars: false, admissions: false },
];

export function calculateGrade(marks: number, maxMarks = 100): string {
  const pct = (marks / maxMarks) * 100;
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B+";
  if (pct >= 60) return "B";
  if (pct >= 45) return "C";
  return "D";
}

export const NOTICE_PRIORITY_RANK: Record<NoticePriority, number> = {
  High: 0,
  Important: 0,
  Medium: 1,
  Normal: 1,
  Low: 2,
};

/** Orders school notices strictly from High -> Medium -> Low priority while preserving order within each tier. */
export function sortNoticesByPriority(notices: NoticeItem[]): NoticeItem[] {
  return [...notices].sort(
    (a, b) =>
      (NOTICE_PRIORITY_RANK[a.priority ?? "Medium"] ?? 1) -
      (NOTICE_PRIORITY_RANK[b.priority ?? "Medium"] ?? 1),
  );
}

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/**
 * Automatically settles Term I (Apr-Sep) vs Term II (Oct-Mar) from an ISO date (YYYY-MM-DD).
 */
export function resolveTermFromDate(dateIso: string): AttendanceTerm {
  const parts = dateIso.split("-");
  const month = Number(parts[1]);
  if (month >= 4 && month <= 9) return "Term I";
  return "Term II";
}

export const MAX_ATTENDANCE_EDIT_DAYS = 3;

export function getLocalTodayIso(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDaysBeforeToday(dateIso: string, todayIso = getLocalTodayIso()): number {
  const [ty, tm, td] = todayIso.split("-").map(Number);
  const [dy, dm, dd] = dateIso.split("-").map(Number);
  if (!ty || !tm || !td || !dy || !dm || !dd) return 0;
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const targetUtc = Date.UTC(dy, dm - 1, dd);
  return Math.round((todayUtc - targetUtc) / (1000 * 60 * 60 * 24));
}

export function getCurrentMonthKey(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function getAttendanceBatchKey(
  className: string,
  date: string,
  session: AttendanceSession,
): string {
  return `${className}__${date}__${session}`;
}

export function formatAttendanceDateLabel(dateIso: string): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  if (!y || !m || !d) return dateIso;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export const MARKS_TERMS: AttendanceTerm[] = ["Term I", "Term II"];
export const FA_ASSESSMENTS: FaAssessment[] = ["FA 1", "FA 2", "FA 3", "FA 4"];
export const DEFAULT_SUBJECTS: string[] = [
  "Mathematics",
  "Science",
  "Social Studies",
  "English",
  "Hindi / 2nd Lang",
  "Computer Science",
];

export function buildInitialFaMarks(
  students: StudentProfile[],
  results: ExamResult[],
): FaMarkEntry[] {
  const entries: FaMarkEntry[] = [];
  const seen = new Set<string>();
  const studentMap = new Map(students.map((s) => [s.id, s]));

  for (const res of results) {
    const stu = studentMap.get(res.studentId);
    if (!stu) continue;
    const term: AttendanceTerm = res.term.includes("II") ? "Term II" : "Term I";
    for (const sub of res.subjects) {
      const id = `${stu.id}__${sub.subject}__${term}__FA 1`;
      seen.add(id);
      entries.push({
        id,
        studentId: stu.id,
        className: stu.className,
        subject: sub.subject,
        term,
        fa: "FA 1",
        marks: sub.marks,
        maxMarks: sub.maxMarks,
        grade: sub.grade,
        updatedAt: "02 Dec 2026",
      });
    }
  }

  // Seed comprehensive Term I & Term II + FA 1..4 marks across classes, subjects, and students
  const analyticsSubjects = ["Mathematics", "Science", "English", "Social Studies"];
  const studentBaseScores: Record<string, Record<string, number>> = {
    "stu-1": { Mathematics: 96, Science: 93, English: 90, "Social Studies": 91 },
    "stu-2": { Mathematics: 94, Science: 91, English: 95, "Social Studies": 88 },
    "stu-3": { Mathematics: 86, Science: 84, English: 88, "Social Studies": 82 },
    "stu-4": { Mathematics: 72, Science: 68, English: 75, "Social Studies": 70 },
    "stu-5": { Mathematics: 90, Science: 89, English: 86, "Social Studies": 85 },
    "stu-6": { Mathematics: 81, Science: 78, English: 76, "Social Studies": 74 },
  };
  const faDeltas: Record<FaAssessment, number> = {
    "FA 1": 0,
    "FA 2": -3,
    "FA 3": 2,
    "FA 4": -1,
  };

  for (const stu of students) {
    for (const subject of analyticsSubjects) {
      const base = studentBaseScores[stu.id]?.[subject] ?? 80;
      for (const term of MARKS_TERMS) {
        const termShift = term === "Term II" ? 1 : 0;
        for (const fa of FA_ASSESSMENTS) {
          const id = `${stu.id}__${subject}__${term}__${fa}`;
          if (seen.has(id)) continue;
          seen.add(id);
          const rawScore = Math.max(40, Math.min(100, base + faDeltas[fa] + termShift));
          entries.push({
            id,
            studentId: stu.id,
            className: stu.className,
            subject,
            term,
            fa,
            marks: rawScore,
            maxMarks: 100,
            grade: calculateGrade(rawScore, 100),
            updatedAt: "03 Dec 2026",
          });
        }
      }
    }
  }

  return entries;
}

export function buildInitialAttendanceBatches(
  students: StudentProfile[],
  attendance: DailyAttendanceEntry[],
): AttendanceBatchMeta[] {
  const seen = new Set<string>();
  const batches: AttendanceBatchMeta[] = [];
  const studentMap = new Map(students.map((s) => [s.id, s]));

  for (const entry of attendance) {
    const stu = studentMap.get(entry.studentId);
    if (!stu) continue;
    const term: AttendanceTerm =
      entry.term === "Term 1" || entry.term === "Term I"
        ? "Term I"
        : entry.term === "Term 2" || entry.term === "Term II"
          ? "Term II"
          : resolveTermFromDate(entry.date);
    for (const session of ["AM", "PM"] as const) {
      const key = getAttendanceBatchKey(stu.className, entry.date, session);
      if (seen.has(key)) continue;
      seen.add(key);
      batches.push({
        key,
        className: stu.className,
        date: entry.date,
        session,
        term,
        uploadedAt: `${formatAttendanceDateLabel(entry.date)} • 09:15 AM`,
        editCount: 0,
      });
    }
  }
  return batches;
}