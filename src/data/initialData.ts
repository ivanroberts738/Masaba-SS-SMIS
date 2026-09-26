import {
  AppDatabase,
  GradeInfo,
  GradeLetter,
  ContinuousAssessment,
  EndOfTermMark,
  Student,
  Subject,
  ALevelCombination,
  CalculatedSubjectResult,
  CalculatedStudentResult,
  AcademicConfig
} from '../types';

export const O_LEVEL_GRADE_SCALE: GradeInfo[] = [
  { min: 80, max: 100, grade: 'A', remark: 'Distinction' },
  { min: 70, max: 79, grade: 'B', remark: 'Very Good' },
  { min: 60, max: 69, grade: 'C', remark: 'Good' },
  { min: 50, max: 59, grade: 'D', remark: 'Fair' },
  { min: 0, max: 49, grade: 'E', remark: 'Elementary' },
];

export const GRADE_SCALE = O_LEVEL_GRADE_SCALE;

export function isClassALevel(className: string): boolean {
  if (!className) return false;
  const norm = className.trim().toUpperCase();
  return norm === 'S.5' || norm === 'S.6' || norm.startsWith('S5') || norm.startsWith('S6');
}

export function calculateOLevelGrade(score: number): GradeInfo {
  const rounded = Math.round(Number(score) || 0);
  for (const g of O_LEVEL_GRADE_SCALE) {
    if (rounded >= g.min && rounded <= g.max) {
      return g;
    }
  }
  return { min: 0, max: 49, grade: 'E', remark: 'Elementary' };
}

/**
 * A-Level Grading Rules (Per strict guidelines):
 * NO F grade anywhere in the A-Level grading system.
 * The lowest grade is E.
 *
 * Principal Subjects:
 * - A = 5 points
 * - B = 4 points
 * - C = 3 points
 * - D = 2 points
 * - E = 1 point
 *
 * Subsidiary Subjects (GP, Sub ICT, Sub Maths):
 * - A = 1 point
 * - B = 1 point
 * - C = 1 point
 * - D = 1 point
 * - E = 1 point
 */
export function calculateALevelGrade(
  score: number,
  subjectType: 'Principal' | 'Subsidiary' | 'General' = 'Principal'
): GradeInfo {
  const rounded = Math.round(Number(score) || 0);

  // Subsidiary Subjects (including GP, Sub ICT, Sub Maths):
  // All grades A-E carry 1 point. No F grade!
  if (subjectType === 'Subsidiary' || subjectType === 'General') {
    if (rounded >= 80) return { min: 80, max: 100, grade: 'A', points: 1, remark: 'Distinction' };
    if (rounded >= 70) return { min: 70, max: 79, grade: 'B', points: 1, remark: 'Very Good' };
    if (rounded >= 60) return { min: 60, max: 69, grade: 'C', points: 1, remark: 'Good' };
    if (rounded >= 50) return { min: 50, max: 59, grade: 'D', points: 1, remark: 'Credit' };
    return { min: 0, max: 49, grade: 'E', points: 1, remark: 'Pass' };
  }

  // Principal Subjects: A=5, B=4, C=3, D=2, E=1. No F grade!
  if (rounded >= 80) return { min: 80, max: 100, grade: 'A', points: 5, remark: 'Distinction' };
  if (rounded >= 70) return { min: 70, max: 79, grade: 'B', points: 4, remark: 'Very Good' };
  if (rounded >= 60) return { min: 60, max: 69, grade: 'C', points: 3, remark: 'Good' };
  if (rounded >= 50) return { min: 50, max: 59, grade: 'D', points: 2, remark: 'Credit' };
  return { min: 0, max: 49, grade: 'E', points: 1, remark: 'Pass' };
}

export function calculateGrade(
  score: number,
  isALevel: boolean = false,
  subjectType: 'Principal' | 'Subsidiary' | 'General' = 'Principal'
): GradeInfo {
  if (isALevel) {
    return calculateALevelGrade(score, subjectType);
  }
  return calculateOLevelGrade(score);
}

export function calculateDivision(average: number, isALevel: boolean = false, aLevelPoints: number = 0): string {
  if (isALevel) {
    // Total possible: 3 Principals x 5 + 2 Subsidiaries x 1 = 17 points
    if (aLevelPoints >= 14) return 'Division I';
    if (aLevelPoints >= 10) return 'Division II';
    if (aLevelPoints >= 6) return 'Division III';
    if (aLevelPoints >= 3) return 'Division IV';
    return 'Division E'; // Lowest division is E, no F!
  }
  const avg = Number(average) || 0;
  if (avg >= 75) return 'Division I';
  if (avg >= 60) return 'Division II';
  if (avg >= 50) return 'Division III';
  if (avg >= 40) return 'Division IV';
  return 'Division E';
}

/**
 * Calculates Continuous Assessment (CA) performance for a student in a subject.
 * Converts to a contribution strictly out of 20 marks.
 */
export function calculateCaContribution(
  studentId: string,
  subjectCAs: ContinuousAssessment[],
  method: AcademicConfig['caCalculationMethod'] = 'average',
  bestN: number = 3
): {
  caAveragePct: number;
  caContribution: number;
  caRawScores: Array<{ caId: string; title: string; score: number; maxMark: number; percentage: number }>;
} {
  const validScores: Array<{
    caId: string;
    title: string;
    score: number;
    maxMark: number;
    percentage: number;
    weight: number;
  }> = [];

  for (const ca of subjectCAs) {
    const raw = ca.scores?.[studentId];
    if (raw !== undefined && !isNaN(raw)) {
      const clamped = Math.max(0, Math.min(ca.maxMark, Number(raw)));
      const pct = ca.maxMark > 0 ? (clamped / ca.maxMark) * 100 : 0;
      validScores.push({
        caId: ca.id,
        title: ca.title,
        score: clamped,
        maxMark: ca.maxMark,
        percentage: Math.round(pct * 10) / 10,
        weight: ca.weight && ca.weight > 0 ? ca.weight : 1,
      });
    }
  }

  if (validScores.length === 0) {
    return { caAveragePct: 0, caContribution: 0, caRawScores: [] };
  }

  let caAveragePct = 0;

  if (method === 'best_n') {
    const sorted = [...validScores].sort((a, b) => b.percentage - a.percentage);
    const topN = sorted.slice(0, Math.max(1, bestN));
    const sum = topN.reduce((acc, curr) => acc + curr.percentage, 0);
    caAveragePct = sum / topN.length;
  } else if (method === 'weighted') {
    let sumWeighted = 0;
    let sumWeights = 0;
    for (const item of validScores) {
      sumWeighted += item.percentage * item.weight;
      sumWeights += item.weight;
    }
    caAveragePct = sumWeights > 0 ? sumWeighted / sumWeights : 0;
  } else {
    // Default: Simple Average of all valid CAs
    const sum = validScores.reduce((acc, curr) => acc + curr.percentage, 0);
    caAveragePct = sum / validScores.length;
  }

  // Standard conversion to 20 marks: (overall % / 100) * 20
  const caContribution = Math.round(((caAveragePct / 100) * 20) * 10) / 10;

  return {
    caAveragePct: Math.round(caAveragePct * 10) / 10,
    caContribution: Math.min(20, Math.max(0, caContribution)),
    caRawScores: validScores.map(v => ({
      caId: v.caId,
      title: v.title,
      score: v.score,
      maxMark: v.maxMark,
      percentage: v.percentage,
    })),
  };
}

/**
 * Computes single subject result for a student in an academic term:
 * Only treats marks as saved if explicitly recorded.
 * Never defaults missing marks to 0.
 * Omits points for O-Level and calculates proper A-Level points.
 */
export function calculateSubjectResult(
  studentId: string,
  subject: string,
  year: string,
  term: string,
  className: string,
  stream: string,
  allCAs: ContinuousAssessment[],
  allExamMarks: EndOfTermMark[],
  caMethod: AcademicConfig['caCalculationMethod'] = 'average',
  bestN: number = 3,
  subjectType: 'General' | 'Principal' | 'Subsidiary' = 'General'
): CalculatedSubjectResult {
  const isALevel = isClassALevel(className);

  // Find all CAs belonging to (year, term, className, subject)
  const subjectCAs = allCAs.filter(
    ca =>
      ca.academicYear === year &&
      ca.term === term &&
      ca.className === className &&
      ca.subject.toLowerCase() === subject.toLowerCase() &&
      (ca.stream === 'All' || !ca.stream || ca.stream === stream)
  );

  const { caAveragePct, caContribution, caRawScores } = calculateCaContribution(
    studentId,
    subjectCAs,
    caMethod,
    bestN
  );

  // CA is saved if and only if valid scores were recorded
  const hasCaSaved = caRawScores.length > 0;

  // Find End of Term Exam mark (strictly out of 80)
  const examRecord = allExamMarks.find(
    e =>
      e.academicYear === year &&
      e.term === term &&
      e.className === className &&
      e.subject.toLowerCase() === subject.toLowerCase() &&
      e.studentId === studentId
  );

  // An exam mark is ONLY saved if record exists and score is explicitly defined (0 is a valid score)
  const hasExamSaved =
    examRecord !== undefined &&
    examRecord.score !== undefined &&
    examRecord.score !== null &&
    !isNaN(Number(examRecord.score));

  const examScore = hasExamSaved ? Math.min(80, Math.max(0, Number(examRecord.score))) : null;
  const hasAnyMarkSaved = hasCaSaved || hasExamSaved;

  // Final mark calculation:
  // - If both are saved: CA (/20) + Exam (/80) = Final (/100)
  // - If only exam is saved: scale to 100% so learner is not penalized with 0 for missing CA
  // - If only CA is saved: scale to 100%
  // - If neither is saved: 0 (and this subject will be completely omitted from report card!)
  let finalMark = 0;
  if (hasCaSaved && hasExamSaved && examScore !== null) {
    finalMark = Math.min(100, Math.round((caContribution + examScore) * 10) / 10);
  } else if (!hasCaSaved && hasExamSaved && examScore !== null) {
    finalMark = Math.min(100, Math.round(((examScore / 80) * 100) * 10) / 10);
  } else if (hasCaSaved && !hasExamSaved) {
    finalMark = Math.min(100, Math.round(((caContribution / 20) * 100) * 10) / 10);
  }

  const gradeInfo = calculateGrade(finalMark, isALevel, subjectType);

  return {
    studentId,
    subject,
    academicYear: year,
    term,
    className,
    stream,
    isALevel,
    hasCaSaved,
    hasExamSaved,
    hasAnyMarkSaved,
    caRawScores,
    caAveragePct,
    caContribution,
    examScore,
    finalMark,
    grade: gradeInfo.grade,
    points: isALevel ? gradeInfo.points : undefined, // Strictly undefined for O-Level!
    remark: gradeInfo.remark,
    paperMarks: examRecord?.paperScores,
  };
}

/**
 * Computes overall results for all learners in a class/stream for a specific (year, term).
 * Positions are automatically computed for both Class Rank and Stream Rank.
 * For A-Level learners, evaluates their 5 combination subjects (3 Principals + 1 Optional Sub + Compulsory GP).
 * Never penalizes learners for missing subjects by treating them as 0.
 * Averages divide ONLY by the number of subjects with valid saved marks.
 */
export function calculateClassResults(
  students: Student[],
  subjectsList: Array<string | { name: string; type?: 'General' | 'Principal' | 'Subsidiary' }>,
  year: string,
  term: string,
  className: string,
  stream: string,
  allCAs: ContinuousAssessment[],
  allExamMarks: EndOfTermMark[],
  caMethod: AcademicConfig['caCalculationMethod'] = 'average',
  bestN: number = 3,
  combinationsList: ALevelCombination[] = []
): CalculatedStudentResult[] {
  const isALevel = isClassALevel(className);

  const activeStudents = students.filter(
    s =>
      s.className === className &&
      (!stream || stream === 'All' || s.stream === stream) &&
      s.status === 'Active'
  );

  const rawResults: CalculatedStudentResult[] = [];

  for (const student of activeStudents) {
    const subjectResults: CalculatedSubjectResult[] = [];

    // Determine subjects to evaluate for this learner
    let learnerSubjects: Array<{ name: string; type: 'General' | 'Principal' | 'Subsidiary' }> = [];

    if (isALevel) {
      const studentComb = combinationsList.find(
        c => c.id === student.combinationId || c.code === student.combinationCode
      );

      if (studentComb) {
        // Exactly 5 subjects: 3 Principals + 1 Optional Subsidiary + General Paper
        learnerSubjects = [
          { name: studentComb.principals[0], type: 'Principal' },
          { name: studentComb.principals[1], type: 'Principal' },
          { name: studentComb.principals[2], type: 'Principal' },
          { name: studentComb.subsidiary, type: 'Subsidiary' },
          { name: 'General Paper', type: 'Subsidiary' },
        ];
      } else {
        // Fallback: A-Level subjects from curriculum
        learnerSubjects = subjectsList.map(item =>
          typeof item === 'string' ? { name: item, type: 'General' } : { name: item.name, type: item.type || 'General' }
        );
        if (!learnerSubjects.some(s => s.name.toLowerCase().includes('general paper'))) {
          learnerSubjects.push({ name: 'General Paper', type: 'Subsidiary' });
        }
      }
    } else {
      // O-Level curriculum subjects
      learnerSubjects = subjectsList.map(item =>
        typeof item === 'string' ? { name: item, type: 'General' } : { name: item.name, type: item.type || 'General' }
      );
    }

    for (const item of learnerSubjects) {
      const res = calculateSubjectResult(
        student.id,
        item.name,
        year,
        term,
        className,
        student.stream,
        allCAs,
        allExamMarks,
        caMethod,
        bestN,
        item.type
      );

      // Only include subject if a mark has ACTUALLY been saved!
      if (res.hasAnyMarkSaved) {
        subjectResults.push(res);
      }
    }

    const savedSubjectsCount = subjectResults.length;
    const hasMarksRecorded = savedSubjectsCount > 0;

    // Averages must divide ONLY by the number of subjects that have valid saved marks!
    const totalMarksSum = subjectResults.reduce((acc, r) => acc + r.finalMark, 0);
    const overallAverage =
      savedSubjectsCount > 0 ? Math.round((totalMarksSum / savedSubjectsCount) * 10) / 10 : 0;

    const totalPoints = isALevel
      ? subjectResults.reduce((acc, r) => acc + (r.points || 0), 0)
      : undefined;

    const division = hasMarksRecorded
      ? calculateDivision(overallAverage, isALevel, totalPoints || 0)
      : 'No Marks';

    const combObj = isALevel
      ? combinationsList.find(c => c.id === student.combinationId || c.code === student.combinationCode)
      : undefined;
    const combinationCode = combObj?.code || student.combinationCode;

    rawResults.push({
      student,
      academicYear: year,
      term,
      className,
      stream: student.stream,
      isALevel,
      combinationCode,
      subjectResults,
      savedSubjectsCount,
      totalApplicableSubjects: learnerSubjects.length,
      hasMarksRecorded,
      overallAverage,
      totalPoints,
      division,
      position: '—', // Class Rank computed below
      streamPosition: '—', // Stream Rank computed below
      totalStudentsInClass: activeStudents.length,
      totalStudentsInStream: activeStudents.filter(s => s.stream === student.stream).length,
    });
  }

  // Partition candidates: rank only candidates with marks recorded
  const candidatesWithMarks = rawResults.filter(r => r.hasMarksRecorded);
  const candidatesWithoutMarks = rawResults.filter(r => !r.hasMarksRecorded);

  if (isALevel) {
    // A-Level rank by totalPoints descending, then overallAverage descending
    candidatesWithMarks.sort((a, b) => {
      const pDiff = (b.totalPoints || 0) - (a.totalPoints || 0);
      if (pDiff !== 0) return pDiff;
      return b.overallAverage - a.overallAverage;
    });
  } else {
    // O-Level rank strictly by overallAverage descending
    candidatesWithMarks.sort((a, b) => b.overallAverage - a.overallAverage);
  }

  // Compute Class Rank (position)
  let prevVal = -1;
  let prevRank = 1;
  candidatesWithMarks.forEach((r, idx) => {
    const curVal = isALevel ? (r.totalPoints || 0) : r.overallAverage;
    if (idx === 0) {
      r.position = 1;
      prevRank = 1;
      prevVal = curVal;
    } else {
      if (curVal === prevVal) {
        r.position = prevRank;
      } else {
        r.position = idx + 1;
        prevRank = idx + 1;
        prevVal = curVal;
      }
    }
  });

  // Compute Stream Rank (streamPosition)
  const streamNames = [...new Set(activeStudents.map(s => s.stream))];
  streamNames.forEach(str => {
    const streamCandidates = candidatesWithMarks.filter(r => r.stream === str);
    let prevStreamVal = -1;
    let prevStreamRank = 1;
    streamCandidates.forEach((r, idx) => {
      const curVal = isALevel ? (r.totalPoints || 0) : r.overallAverage;
      if (idx === 0) {
        r.streamPosition = 1;
        prevStreamRank = 1;
        prevStreamVal = curVal;
      } else {
        if (curVal === prevStreamVal) {
          r.streamPosition = prevStreamRank;
        } else {
          r.streamPosition = idx + 1;
          prevStreamRank = idx + 1;
          prevStreamVal = curVal;
        }
      }
    });
  });

  // Candidates without marks have position '—' and streamPosition '—'
  candidatesWithoutMarks.forEach(r => {
    r.position = '—';
    r.streamPosition = '—';
  });

  return [...candidatesWithMarks, ...candidatesWithoutMarks];
}

/**
 * Standard Ugandan secondary curriculum defaults that an Administrator can optionally
 * seed with 1 click if they do not wish to type them all manually.
 */
export const STANDARD_DEFAULT_CLASSES = [
  { id: 'C_S1', name: 'S.1', level: 'O-Level' as const, streams: ['North', 'South', 'East'] },
  { id: 'C_S2', name: 'S.2', level: 'O-Level' as const, streams: ['North', 'South', 'East'] },
  { id: 'C_S3', name: 'S.3', level: 'O-Level' as const, streams: ['North', 'South', 'East'] },
  { id: 'C_S4', name: 'S.4', level: 'O-Level' as const, streams: ['North', 'South', 'East'] },
  { id: 'C_S5', name: 'S.5', level: 'A-Level' as const, streams: ['Arts', 'Sciences'] },
  { id: 'C_S6', name: 'S.6', level: 'A-Level' as const, streams: ['Arts', 'Sciences'] },
];

export const STANDARD_DEFAULT_COMBINATIONS: ALevelCombination[] = [
  { id: 'COMB_PCM_ICT', code: 'PCM/ICT', name: 'Physics, Chemistry, Mathematics with Sub ICT', principals: ['Physics', 'Chemistry', 'Mathematics'], subsidiary: 'Subsidiary ICT', status: 'Active' },
  { id: 'COMB_PCB_SM', code: 'PCB/Sub Maths', name: 'Physics, Chemistry, Biology with Sub Maths', principals: ['Physics', 'Chemistry', 'Biology'], subsidiary: 'Subsidiary Mathematics', status: 'Active' },
  { id: 'COMB_BCM_ICT', code: 'BCM/ICT', name: 'Biology, Chemistry, Mathematics with Sub ICT', principals: ['Biology', 'Chemistry', 'Mathematics'], subsidiary: 'Subsidiary ICT', status: 'Active' },
  { id: 'COMB_PEM_ICT', code: 'PEM/ICT', name: 'Physics, Economics, Mathematics with Sub ICT', principals: ['Physics', 'Economics', 'Mathematics'], subsidiary: 'Subsidiary ICT', status: 'Active' },
  { id: 'COMB_MEG_ICT', code: 'MEG/ICT', name: 'Mathematics, Economics, Geography with Sub ICT', principals: ['Mathematics', 'Economics', 'Geography'], subsidiary: 'Subsidiary ICT', status: 'Active' },
  { id: 'COMB_HEG_SM', code: 'HEG/Sub Maths', name: 'History, Economics, Geography with Sub Maths', principals: ['History', 'Economics', 'Geography'], subsidiary: 'Subsidiary Mathematics', status: 'Active' },
  { id: 'COMB_HEL_SM', code: 'HEL/Sub Maths', name: 'History, Economics, Literature in English with Sub Maths', principals: ['History', 'Economics', 'Literature in English'], subsidiary: 'Subsidiary Mathematics', status: 'Active' },
  { id: 'COMB_DEG_SM', code: 'DEG/Sub Maths', name: 'Christian Religious Education, Economics, Geography with Sub Maths', principals: ['Christian Religious Education', 'Economics', 'Geography'], subsidiary: 'Subsidiary Mathematics', status: 'Active' },
  { id: 'COMB_BCG_ICT', code: 'BCG/ICT', name: 'Biology, Chemistry, Geography with Sub ICT', principals: ['Biology', 'Chemistry', 'Geography'], subsidiary: 'Subsidiary ICT', status: 'Active' },
  { id: 'COMB_BAG_ICT', code: 'BAG/ICT', name: 'Biology, Agriculture, Geography with Sub ICT', principals: ['Biology', 'Agriculture', 'Geography'], subsidiary: 'Subsidiary ICT', status: 'Active' },
];

export const STANDARD_DEFAULT_SUBJECTS = [
  // O-Level Curriculum Subjects
  { id: 'SUB_MTC', code: '840', name: 'Mathematics', level: 'O-Level' as const, papers: 'Paper 1, Paper 2', type: 'General' as const },
  { id: 'SUB_ENG', code: '112', name: 'English Language', level: 'O-Level' as const, papers: 'Paper 1, Paper 2', type: 'General' as const },
  { id: 'SUB_PHY', code: '535', name: 'Physics', level: 'O-Level' as const, papers: 'Paper 1, Paper 2', type: 'General' as const },
  { id: 'SUB_CHM', code: '545', name: 'Chemistry', level: 'O-Level' as const, papers: 'Paper 1, Paper 2', type: 'General' as const },
  { id: 'SUB_BIO', code: '553', name: 'Biology', level: 'O-Level' as const, papers: 'Paper 1, Paper 2', type: 'General' as const },
  { id: 'SUB_GEO', code: '273', name: 'Geography', level: 'O-Level' as const, papers: 'Paper 1, Paper 2', type: 'General' as const },
  { id: 'SUB_HIS', code: '241', name: 'History', level: 'O-Level' as const, papers: 'Paper 1, Paper 2', type: 'General' as const },
  { id: 'SUB_ICT', code: '845', name: 'Information & Communications Technology (ICT)', level: 'O-Level' as const, papers: 'Paper 1, Paper 2', type: 'General' as const },
  { id: 'SUB_CRE', code: '223', name: 'Christian Religious Education', level: 'O-Level' as const, papers: 'Paper 1', type: 'General' as const },
  { id: 'SUB_AGR', code: '527', name: 'Agriculture', level: 'O-Level' as const, papers: 'Paper 1, Paper 2', type: 'General' as const },

  // A-Level Subsidiary Subjects (GP Compulsory for all, Sub ICT or Sub Maths optional)
  { id: 'SUB_A_GP', code: 'S101', name: 'General Paper', level: 'A-Level' as const, papers: 'Paper 1', type: 'Subsidiary' as const },
  { id: 'SUB_A_SICT', code: 'S850', name: 'Subsidiary ICT', level: 'A-Level' as const, papers: 'Paper 1, Paper 2', type: 'Subsidiary' as const },
  { id: 'SUB_A_SMTH', code: 'S475', name: 'Subsidiary Mathematics', level: 'A-Level' as const, papers: 'Paper 1', type: 'Subsidiary' as const },

  // A-Level Principal Subjects
  { id: 'SUB_A_MTC', code: 'P425', name: 'Mathematics', level: 'A-Level' as const, papers: 'Paper 1, Paper 2', type: 'Principal' as const },
  { id: 'SUB_A_PHY', code: 'P510', name: 'Physics', level: 'A-Level' as const, papers: 'Paper 1, Paper 2, Paper 3', type: 'Principal' as const },
  { id: 'SUB_A_CHM', code: 'P525', name: 'Chemistry', level: 'A-Level' as const, papers: 'Paper 1, Paper 2, Paper 3', type: 'Principal' as const },
  { id: 'SUB_A_BIO', code: 'P530', name: 'Biology', level: 'A-Level' as const, papers: 'Paper 1, Paper 2, Paper 3', type: 'Principal' as const },
  { id: 'SUB_A_ECO', code: 'P220', name: 'Economics', level: 'A-Level' as const, papers: 'Paper 1, Paper 2', type: 'Principal' as const },
  { id: 'SUB_A_GEO', code: 'P250', name: 'Geography', level: 'A-Level' as const, papers: 'Paper 1, Paper 2', type: 'Principal' as const },
  { id: 'SUB_A_HIS', code: 'P210', name: 'History', level: 'A-Level' as const, papers: 'Paper 1, Paper 2, Paper 3', type: 'Principal' as const },
  { id: 'SUB_A_LIT', code: 'P310', name: 'Literature in English', level: 'A-Level' as const, papers: 'Paper 1, Paper 2', type: 'Principal' as const },
  { id: 'SUB_A_AGR', code: 'P515', name: 'Agriculture', level: 'A-Level' as const, papers: 'Paper 1, Paper 2', type: 'Principal' as const },
  { id: 'SUB_A_CRE', code: 'P245', name: 'Christian Religious Education', level: 'A-Level' as const, papers: 'Paper 1, Paper 2', type: 'Principal' as const },
  { id: 'SUB_A_ENT', code: 'P230', name: 'Entrepreneurship', level: 'A-Level' as const, papers: 'Paper 1, Paper 2', type: 'Principal' as const },
];

/**
 * Clean initial database state:
 * - NO hardcoded students
 * - NO hardcoded teachers
 * - NO hardcoded marks
 * - NO hardcoded exam sessions
 * - Clean Administrator account to allow initial login
 */
export const INITIAL_DATA: AppDatabase = {
  school: {
    name: 'Masaba Secondary School',
    motto: 'For Knowledge Wisdom And Character',
    address: 'Budadiri, Sironko District, Eastern Uganda',
    poBox: 'P.O. Box 714, Mbale / Budadiri, Uganda',
    phone: '+256 772 123 456',
    email: 'masabasecondaryschool@gmail.com',
    website: 'https://masabasecondary.sc.ug',
    headTeacherName: 'Head Teacher',
    logo: '/masaba_logo.jpg',
    stamp: '',
    signature: '',
  },
  academicConfig: {
    activeYear: '2026',
    activeTerm: 'Term I',
    termStartDate: '',
    termEndDate: '',
    nextTermStartDate: '',
    caCalculationMethod: 'average',
    bestNCount: 3,
  },
  classes: [],
  subjects: [],
  combinations: STANDARD_DEFAULT_COMBINATIONS,
  teachers: [],
  users: [
    {
      id: 'U_ADMIN',
      name: 'System Administrator',
      username: 'admin',
      email: 'admin@school.ac.ug',
      phone: '',
      role: 'Administrator',
      status: 'Active',
      password: 'admin',
      teacherId: null,
    },
    {
      id: 'U_OWNER',
      name: 'Masaba SS Administrator',
      username: 'masabass',
      email: 'hopeministriesbuhuguliving@gmail.com',
      phone: '+256 772 123 456',
      role: 'Administrator',
      status: 'Active',
      password: 'password123',
      teacherId: null,
    },
    {
      id: 'U_ADMIN_WETAKA',
      name: 'Ivan Wetaka',
      username: 'iwetaka',
      email: 'wetakaivan@drwesina.com',
      phone: '',
      role: 'Administrator',
      status: 'Active',
      password: 'password123',
      teacherId: null,
    }
  ],
  students: [],
  assignments: [],
  continuousAssessments: [],
  endOfTermMarks: [],
  promotionHistory: [],
  audit: [
    {
      id: 'AUD_INIT',
      time: new Date().toLocaleString(),
      timestamp: new Date().toISOString(),
      user: 'System',
      userName: 'System',
      action: 'System initialized with dynamic Academic Year + Term architecture',
      details: 'System initialized with dynamic Academic Year + Term architecture',
    }
  ],
  auditLogs: [
    {
      id: 'AUD_INIT',
      time: new Date().toLocaleString(),
      timestamp: new Date().toISOString(),
      user: 'System',
      userName: 'System',
      action: 'System initialized with dynamic Academic Year + Term architecture',
      details: 'System initialized with dynamic Academic Year + Term architecture',
    }
  ],
  permissions: {
    Administrator: { all: 'true' },
    'Head Teacher': {
      dashboard: 'view',
      students: 'view,export',
      classes: 'view',
      subjects: 'view',
      assignments: 'view',
      marks: 'view',
      results: 'view,export',
      reportcards: 'view,print',
      promotion: 'view,approve',
      teachers: 'view',
      users: 'view',
      settings: 'view,edit',
      analytics: 'view',
      audit: 'view',
    },
    DOS: {
      dashboard: 'view',
      students: 'view,create,edit,delete,import,export',
      classes: 'view,create,edit,import,export',
      subjects: 'view,create,edit,import,export',
      assignments: 'view,create,edit,delete',
      marks: 'view,create,edit,export',
      results: 'view,export',
      reportcards: 'view,print',
      promotion: 'view,approve',
      teachers: 'view,create,edit,delete,import,export',
      users: 'view',
      analytics: 'view',
      settings: 'view,edit',
    },
    'Examination Officer': {
      dashboard: 'view',
      students: 'view,export',
      classes: 'view',
      subjects: 'view',
      assignments: 'view',
      marks: 'view,create,edit,import,export',
      results: 'view,export',
      reportcards: 'view,print',
      promotion: 'view',
      teachers: 'view',
      analytics: 'view',
    },
    Teacher: {
      dashboard: 'view',
      students: 'view',
      marks: 'view,create,edit,import,export',
      results: 'view',
    },
  },
};
