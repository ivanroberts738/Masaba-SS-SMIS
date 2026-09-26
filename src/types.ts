export type UserRole = 'Administrator' | 'Head Teacher' | 'DOS' | 'Examination Officer' | 'Teacher';

export interface SchoolInfo {
  name: string;
  motto: string;
  address: string;
  poBox: string;
  phone: string;
  email: string;
  website: string;
  headTeacherName?: string;
  logo: string;      // persistent base64 or URL
  stamp: string;     // persistent base64 or URL
  signature: string; // persistent base64 or URL
}

export type CaCalculationMethod = 'average' | 'best_n' | 'weighted';

export interface AcademicConfig {
  activeYear: string;
  activeTerm: 'Term I' | 'Term II' | 'Term III';
  termStartDate: string;
  termEndDate: string;
  nextTermStartDate: string;
  caCalculationMethod: CaCalculationMethod;
  bestNCount: number;
}

export interface SchoolClass {
  id: string;
  name: string; // e.g. "S.1", "S.2", etc.
  level: 'O-Level' | 'A-Level';
  streams: string[]; // e.g. ["North", "South", "East"]
}

export interface Subject {
  id: string;
  code: string; // e.g. "840", "112"
  name: string; // e.g. "Mathematics", "English Language"
  level: 'O-Level' | 'A-Level';
  papers: string; // e.g. "Paper 1, Paper 2"
  type: 'General' | 'Principal' | 'Subsidiary';
}

export interface Teacher {
  id: string;
  name: string;
  email: string;
  phone: string;
  userId: string | null;
  subjects?: string[];
  initials?: string;
  photo?: string;
  status?: 'Active' | 'Inactive';
}

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  role: UserRole;
  status: 'Active' | 'Inactive';
  password?: string;
  teacherId?: string | null;
  photo?: string;
}

export interface TeacherAssignment {
  id: string;
  teacherId: string;
  academicYear: string;
  term: string;
  className: string;
  stream: string;
  subject: string;
  status: 'Active' | 'Inactive';
}

export interface Student {
  id: string;
  admission: string;
  name: string;
  className: string;
  stream: string;
  gender: 'Male' | 'Female';
  status: 'Active' | 'Inactive' | 'Transferred' | 'Graduated';
  dob: string;
  guardianPhone: string;
  photo?: string;
  combinationId?: string;
  combinationCode?: string;
}

export interface ALevelCombination {
  id: string;
  code: string; // e.g. "BCM/ICT", "HEG/Sub Maths"
  name?: string;
  principals: [string, string, string]; // Exactly 3 principal subjects
  subsidiary: 'Subsidiary ICT' | 'Subsidiary Mathematics'; // Exactly 1 optional subsidiary subject
  status: 'Active' | 'Inactive';
}

export interface ContinuousAssessment {
  id: string;
  academicYear: string;
  term: string;
  className: string;
  stream: string; // "All" or specific stream
  subject: string;
  teacherId?: string;
  title: string; // e.g. "CA 1", "CA 2", "Topic Test"
  category: 'AoI' | 'Test' | 'Practical' | 'Project' | 'Assignment';
  maxMark: number; // e.g. 100, 50, 30, 20, 10
  weight?: number; // for weighted calculation
  date: string;
  scores: Record<string, number>; // studentId -> raw score (0 <= score <= maxMark)
}

export interface EndOfTermMark {
  id: string;
  academicYear: string;
  term: string;
  className: string;
  stream: string;
  subject: string;
  studentId: string;
  score: number; // 0 - 80 strictly
  paperScores?: Record<string, number>;
  enteredBy?: string;
  updatedAt?: string;
}

export type GradeLetter = 'A' | 'B' | 'C' | 'D' | 'E';

export interface GradeInfo {
  grade: string;
  points?: number;
  remark: string;
  min: number;
  max: number;
}

export interface CalculatedSubjectResult {
  studentId: string;
  subject: string;
  academicYear: string;
  term: string;
  className: string;
  stream: string;
  isALevel: boolean;
  hasCaSaved: boolean;
  hasExamSaved: boolean;
  hasAnyMarkSaved: boolean;
  caRawScores: Array<{
    caId: string;
    title: string;
    score: number;
    maxMark: number;
    percentage: number;
  }>;
  caAveragePct: number;    // Average % of continuous assessments (0-100)
  caContribution: number;  // 20% component of subject (0-20 marks)
  examScore: number | null; // 80% component of subject (0-80 marks), null if not entered
  finalMark: number;       // Final subject score (0-100 marks)
  grade: string;           // O-Level: A, B, C, D, E. A-Level: A, B, C, D, E, O, F, Sub Pass
  points?: number;         // Defined ONLY for A-Level (O-Level must not have points)
  remark: string;
  paperMarks?: Record<string, number>;
  teacherInitial?: string;
}

export interface CalculatedStudentResult {
  student: Student;
  academicYear: string;
  term: string;
  className: string;
  stream: string;
  isALevel: boolean;
  combinationCode?: string;
  subjectResults: CalculatedSubjectResult[];
  savedSubjectsCount: number;
  totalApplicableSubjects: number;
  hasMarksRecorded: boolean;
  overallAverage: number;
  totalPoints?: number;    // Defined ONLY for A-Level
  division: string;
  position: number | string; // Class Rank (1, 2, ... or "—")
  streamPosition: number | string; // Stream Rank (1, 2, ... or "—")
  totalStudentsInClass: number;
  totalStudentsInStream: number;
}

export interface LearnerMarksSavedStatus {
  studentId: string;
  studentName: string;
  admission: string;
  className: string;
  stream: string;
  totalApplicableSubjects: number;
  savedSubjectsCount: number;
  savedSubjects: Array<{
    subjectName: string;
    hasCa: boolean;
    hasExam: boolean;
    finalMark: number;
    grade: string;
    points?: number;
  }>;
  pendingSubjects: string[];
  status: 'Complete' | 'Partial' | 'No Marks';
}

export interface LearnerPromotionRecord {
  id: string;
  studentId: string;
  studentName: string;
  admission: string;
  fromYear: string;
  fromTerm: string;
  fromClass: string;
  fromStream: string;
  toYear: string;
  toTerm: string;
  toClass: string;
  toStream: string;
  date: string;
  action: 'Promotion' | 'Transfer' | 'Stream Transfer' | 'Repetition';
}

export interface AuditLog {
  id: string;
  timestamp: string;
  time?: string;
  userName: string;
  user?: string;
  action: string;
  details?: string;
}

export interface AppDatabase {
  school: SchoolInfo;
  academicConfig: AcademicConfig;
  classes: SchoolClass[];
  subjects: Subject[];
  combinations: ALevelCombination[];
  teachers: Teacher[];
  users: User[];
  students: Student[];
  assignments: TeacherAssignment[];
  continuousAssessments: ContinuousAssessment[];
  endOfTermMarks: EndOfTermMark[];
  promotionHistory: LearnerPromotionRecord[];
  audit: AuditLog[];
  auditLogs?: AuditLog[];
  permissions: Record<string, Record<string, string>>;
}
