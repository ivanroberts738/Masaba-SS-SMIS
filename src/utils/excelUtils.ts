import * as XLSX from 'xlsx';
import { Student, Teacher, SchoolClass, CalculatedStudentResult } from '../types';

/**
 * Generic helper to export JSON to .xlsx workbook and trigger browser download
 */
export function exportJsonToExcel(data: Record<string, any>[], fileName: string, sheetName: string = 'Sheet1'): void {
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}

/**
 * Generic helper to read uploaded .xlsx file into array of rows
 */
export async function readExcelFile(file: File): Promise<Record<string, any>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const buffer = e.target?.result;
        const workbook = XLSX.read(buffer, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) {
          reject(new Error('The uploaded Excel workbook contains no sheets.'));
          return;
        }
        const worksheet = workbook.Sheets[firstSheetName];
        const jsonData = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, { defval: '' });
        resolve(jsonData);
      } catch (err: any) {
        reject(new Error(err?.message || 'Failed to read the Excel file. Please ensure it is a valid .xlsx file.'));
      }
    };
    reader.onerror = () => reject(new Error('File reader error.'));
    reader.readAsBinaryString(file);
  });
}

// ================= STUDENTS EXCEL =================

export function downloadStudentExcelTemplate(availableClasses: string[] = ['S.1', 'S.2', 'S.3', 'S.4']): void {
  const sampleData = [
    {
      'Admission Number': 'ADM001',
      'Full Name': 'John Mukasa',
      'Class': availableClasses[0] || 'S.1',
      'Stream': 'North',
      'Gender': 'Male',
      'Date of Birth (YYYY-MM-DD)': '2011-04-15',
      'Guardian Phone': '+256700000000',
    },
    {
      'Admission Number': 'ADM002',
      'Full Name': 'Sarah Namatovu',
      'Class': availableClasses[0] || 'S.1',
      'Stream': 'South',
      'Gender': 'Female',
      'Date of Birth (YYYY-MM-DD)': '2011-08-20',
      'Guardian Phone': '+256700000001',
    }
  ];
  exportJsonToExcel(sampleData, 'Student_Import_Template', 'Students');
}

export function exportStudentsToExcel(students: Student[], fileName: string = 'Learners_Directory'): void {
  const data = students.map(s => ({
    'Admission Number': s.admission,
    'Full Name': s.name,
    'Class': s.className,
    'Stream': s.stream,
    'Gender': s.gender,
    'Status': s.status,
    'Date of Birth': s.dob || '',
    'Guardian Phone': s.guardianPhone || '',
  }));
  exportJsonToExcel(data, fileName, 'Students');
}

export interface StudentParseResult {
  valid: Array<Omit<Student, 'id'>>;
  errors: string[];
}

export async function parseStudentsExcel(file: File, existingAdmissions: Set<string>): Promise<StudentParseResult> {
  const rows = await readExcelFile(file);
  const errors: string[] = [];
  const valid: Array<Omit<Student, 'id'>> = [];
  const seenAdmissionsInFile = new Set<string>();

  if (rows.length === 0) {
    return { valid: [], errors: ['Excel file contains no data rows.'] };
  }

  rows.forEach((row, index) => {
    const rowNum = index + 2; // account for header
    // Normalize keys
    const adm = String(row['Admission Number'] || row['Admission'] || row['AdmNo'] || row['admission'] || '').trim();
    const name = String(row['Full Name'] || row['Name'] || row['Student Name'] || row['name'] || '').trim();
    const className = String(row['Class'] || row['ClassName'] || row['class'] || '').trim();
    const stream = String(row['Stream'] || row['stream'] || 'A').trim();
    const rawGender = String(row['Gender'] || row['gender'] || 'Male').trim();
    const dob = String(row['Date of Birth (YYYY-MM-DD)'] || row['Date of Birth'] || row['DOB'] || '').trim();
    const phone = String(row['Guardian Phone'] || row['Phone'] || '').trim();

    if (!name) {
      errors.push(`Row ${rowNum}: Missing student full name.`);
      return;
    }
    if (!adm) {
      errors.push(`Row ${rowNum}: Missing admission number for ${name}.`);
      return;
    }
    if (!className) {
      errors.push(`Row ${rowNum}: Missing class for student ${name}.`);
      return;
    }

    if (existingAdmissions.has(adm.toLowerCase())) {
      errors.push(`Row ${rowNum}: Admission number "${adm}" already exists in the school database.`);
      return;
    }
    if (seenAdmissionsInFile.has(adm.toLowerCase())) {
      errors.push(`Row ${rowNum}: Duplicate admission number "${adm}" within the uploaded Excel file.`);
      return;
    }
    seenAdmissionsInFile.add(adm.toLowerCase());

    const gender: 'Male' | 'Female' = rawGender.toLowerCase().startsWith('f') ? 'Female' : 'Male';

    valid.push({
      admission: adm,
      name,
      className,
      stream: stream || 'General',
      gender,
      status: 'Active',
      dob,
      guardianPhone: phone,
    });
  });

  return { valid, errors };
}

// ================= TEACHERS EXCEL =================

export function downloadTeacherExcelTemplate(): void {
  const sample = [
    {
      'Full Name': 'Mr. Michael Okello',
      'Email': 'okello@school.ac.ug',
      'Phone': '+256700000000',
      'Teaching Subjects (comma separated)': 'Mathematics, Physics',
    },
    {
      'Full Name': 'Ms. Florence Nabirye',
      'Email': 'nabirye@school.ac.ug',
      'Phone': '+256700000001',
      'Teaching Subjects (comma separated)': 'English Language, Literature',
    }
  ];
  exportJsonToExcel(sample, 'Teacher_Import_Template', 'Teachers');
}

export function exportTeachersToExcel(teachers: Teacher[], fileName: string = 'Staff_Directory'): void {
  const data = teachers.map(t => ({
    'Teacher ID': t.id,
    'Full Name': t.name,
    'Email': t.email,
    'Phone': t.phone,
    'Subjects': (t.subjects || []).join(', '),
  }));
  exportJsonToExcel(data, fileName, 'Teachers');
}

export interface TeacherParseResult {
  valid: Array<Omit<Teacher, 'id'>>;
  errors: string[];
}

export async function parseTeachersExcel(file: File, existingEmails: Set<string>): Promise<TeacherParseResult> {
  const rows = await readExcelFile(file);
  const errors: string[] = [];
  const valid: Array<Omit<Teacher, 'id'>> = [];
  const seenEmails = new Set<string>();

  if (rows.length === 0) {
    return { valid: [], errors: ['Excel file contains no data rows.'] };
  }

  rows.forEach((row, idx) => {
    const rowNum = idx + 2;
    const name = String(row['Full Name'] || row['Name'] || '').trim();
    const email = String(row['Email'] || '').trim();
    const phone = String(row['Phone'] || '').trim();
    const rawSubjects = String(row['Teaching Subjects (comma separated)'] || row['Subjects'] || '').trim();

    if (!name) {
      errors.push(`Row ${rowNum}: Missing teacher name.`);
      return;
    }

    if (email) {
      if (existingEmails.has(email.toLowerCase())) {
        errors.push(`Row ${rowNum}: Email "${email}" already registered in the system.`);
        return;
      }
      if (seenEmails.has(email.toLowerCase())) {
        errors.push(`Row ${rowNum}: Duplicate email "${email}" inside uploaded file.`);
        return;
      }
      seenEmails.add(email.toLowerCase());
    }

    const subjects = rawSubjects
      ? rawSubjects.split(',').map(s => s.trim()).filter(Boolean)
      : [];

    valid.push({
      name,
      email,
      phone,
      userId: null,
      subjects,
    });
  });

  return { valid, errors };
}

// ================= CONTINUOUS ASSESSMENT (CA) EXCEL =================

export function downloadCaExcelTemplate(
  students: Student[],
  caTitle: string,
  maxMark: number,
  subject: string,
  className: string,
  stream: string
): void {
  const data = students.map(s => ({
    'Admission': s.admission,
    'Student Name': s.name,
    'Class': s.className,
    'Stream': s.stream,
    [`Score (Out of ${maxMark})`]: '',
  }));
  exportJsonToExcel(data, `CA_Template_${className}_${stream}_${subject}_${caTitle.replace(/\s+/g, '_')}`, 'ContinuousAssessment');
}

export interface CaScoreParseResult {
  scores: Record<string, number>; // studentId -> score
  errors: string[];
  totalParsed: number;
}

export async function parseCaExcel(
  file: File,
  students: Student[],
  maxMark: number
): Promise<CaScoreParseResult> {
  const rows = await readExcelFile(file);
  const errors: string[] = [];
  const scores: Record<string, number> = {};

  if (rows.length === 0) {
    return { scores: {}, errors: ['Excel file contains no data rows.'], totalParsed: 0 };
  }

  // Create lookup maps by admission and name
  const admMap = new Map<string, Student>();
  const nameMap = new Map<string, Student>();
  students.forEach(s => {
    admMap.set(s.admission.toLowerCase().trim(), s);
    nameMap.set(s.name.toLowerCase().trim(), s);
  });

  rows.forEach((row, idx) => {
    const rowNum = idx + 2;
    const adm = String(row['Admission'] || row['Admission Number'] || '').trim().toLowerCase();
    const name = String(row['Student Name'] || row['Full Name'] || '').trim().toLowerCase();

    // Find the score column (e.g., "Score (Out of 100)" or "Score" or "Mark")
    const scoreKey = Object.keys(row).find(k => k.toLowerCase().includes('score') || k.toLowerCase().includes('mark'));
    const rawVal = scoreKey ? row[scoreKey] : '';

    if (rawVal === '' || rawVal === null || rawVal === undefined) {
      return; // Skip learner without mark
    }

    const num = Number(rawVal);
    if (isNaN(num)) {
      errors.push(`Row ${rowNum}: Invalid score value "${rawVal}". Must be numeric.`);
      return;
    }
    if (num < 0) {
      errors.push(`Row ${rowNum}: Score cannot be negative (${num}).`);
      return;
    }
    if (num > maxMark) {
      errors.push(`Row ${rowNum}: Score ${num} exceeds maximum allowed mark of ${maxMark}.`);
      return;
    }

    const matchedStudent = admMap.get(adm) || nameMap.get(name);
    if (!matchedStudent) {
      errors.push(`Row ${rowNum}: Student "${adm || name}" not found in current class list.`);
      return;
    }

    scores[matchedStudent.id] = num;
  });

  return { scores, errors, totalParsed: Object.keys(scores).length };
}

// ================= END-OF-TERM EXAM EXCEL =================

export function downloadEndOfTermExcelTemplate(
  students: Student[],
  subject: string,
  className: string,
  stream: string
): void {
  const data = students.map(s => ({
    'Admission': s.admission,
    'Student Name': s.name,
    'Class': s.className,
    'Stream': s.stream,
    'End of Term Exam Score (0 to 80)': '',
  }));
  exportJsonToExcel(data, `Exam_Template_${className}_${stream}_${subject.replace(/\s+/g, '_')}`, 'EndOfTermExam');
}

export interface EndOfTermParseResult {
  marks: Array<{ studentId: string; score: number }>;
  errors: string[];
  totalParsed: number;
}

export async function parseEndOfTermExcel(
  file: File,
  students: Student[]
): Promise<EndOfTermParseResult> {
  const rows = await readExcelFile(file);
  const errors: string[] = [];
  const marks: Array<{ studentId: string; score: number }> = [];

  if (rows.length === 0) {
    return { marks: [], errors: ['Excel file contains no data rows.'], totalParsed: 0 };
  }

  const admMap = new Map<string, Student>();
  const nameMap = new Map<string, Student>();
  students.forEach(s => {
    admMap.set(s.admission.toLowerCase().trim(), s);
    nameMap.set(s.name.toLowerCase().trim(), s);
  });

  rows.forEach((row, idx) => {
    const rowNum = idx + 2;
    const adm = String(row['Admission'] || row['Admission Number'] || '').trim().toLowerCase();
    const name = String(row['Student Name'] || row['Full Name'] || '').trim().toLowerCase();

    const scoreKey = Object.keys(row).find(
      k => k.toLowerCase().includes('score') || k.toLowerCase().includes('exam') || k.toLowerCase().includes('mark')
    );
    const rawVal = scoreKey ? row[scoreKey] : '';

    if (rawVal === '' || rawVal === null || rawVal === undefined) {
      return;
    }

    const num = Number(rawVal);
    if (isNaN(num)) {
      errors.push(`Row ${rowNum}: Invalid mark "${rawVal}". Must be numeric.`);
      return;
    }
    if (num < 0) {
      errors.push(`Row ${rowNum}: Mark cannot be negative (${num}).`);
      return;
    }
    if (num > 80) {
      errors.push(`Row ${rowNum}: End-of-Term Examination mark (${num}) cannot exceed 80 marks.`);
      return;
    }

    const matched = admMap.get(adm) || nameMap.get(name);
    if (!matched) {
      errors.push(`Row ${rowNum}: Learner "${adm || name}" not recognized in enrolled class roster.`);
      return;
    }

    marks.push({ studentId: matched.id, score: num });
  });

  return { marks, errors, totalParsed: marks.length };
}

// ================= CLASSES EXCEL =================

export function downloadClassExcelTemplate(): void {
  const sample = [
    {
      'Class Name': 'S.1',
      'Level': 'O-Level',
      'Streams (comma separated)': 'North, South, East',
    },
    {
      'Class Name': 'S.5',
      'Level': 'A-Level',
      'Streams (comma separated)': 'Arts, Sciences',
    },
  ];
  exportJsonToExcel(sample, 'Class_Import_Template', 'Classes');
}

export function exportClassesToExcel(classes: SchoolClass[], fileName: string = 'Classes_Directory'): void {
  const data = classes.map(c => ({
    'Class Name': c.name,
    'Level': c.level,
    'Streams': (c.streams || []).join(', '),
  }));
  exportJsonToExcel(data, fileName, 'Classes');
}

export interface ClassParseResult {
  valid: Array<Omit<SchoolClass, 'id'>>;
  errors: string[];
}

export async function parseClassesExcel(file: File, existingNames: Set<string>): Promise<ClassParseResult> {
  const rows = await readExcelFile(file);
  const errors: string[] = [];
  const valid: Array<Omit<SchoolClass, 'id'>> = [];
  const seenNames = new Set<string>();

  if (rows.length === 0) {
    return { valid: [], errors: ['Excel file contains no data rows.'] };
  }

  rows.forEach((row, idx) => {
    const rowNum = idx + 2;
    const name = String(row['Class Name'] || row['Name'] || row['Class'] || '').trim();
    const rawLevel = String(row['Level'] || row['Education Level'] || 'O-Level').trim();
    const rawStreams = String(row['Streams (comma separated)'] || row['Streams'] || 'General').trim();

    if (!name) {
      errors.push(`Row ${rowNum}: Missing class name.`);
      return;
    }

    if (existingNames.has(name.toLowerCase())) {
      errors.push(`Row ${rowNum}: Class "${name}" already exists in the system.`);
      return;
    }
    if (seenNames.has(name.toLowerCase())) {
      errors.push(`Row ${rowNum}: Duplicate class "${name}" inside uploaded file.`);
      return;
    }
    seenNames.add(name.toLowerCase());

    const level: 'O-Level' | 'A-Level' = rawLevel.toLowerCase().includes('a') ? 'A-Level' : 'O-Level';
    const streams = rawStreams.split(',').map(s => s.trim()).filter(Boolean);

    valid.push({
      name,
      level,
      streams: streams.length > 0 ? streams : ['General'],
    });
  });

  return { valid, errors };
}

// ================= RESULTS BROADSHEET EXCEL EXPORT =================

export function exportBroadsheetToExcel(
  results: CalculatedStudentResult[],
  subjectsList: string[],
  className: string,
  year: string,
  term: string
): void {
  const exportRows = results.map(r => {
    const row: Record<string, any> = {
      'Class Rank': r.position,
      'Stream Rank': r.streamPosition,
      'Admission': r.student.admission,
      'Learner Full Name': r.student.name,
      'Stream': r.stream,
    };

    if (r.isALevel) {
      row['Combination'] = r.combinationCode || r.student.combinationCode || '-';
    }

    // Add subject columns
    subjectsList.forEach(subj => {
      const subRes = r.subjectResults.find(s => s.subject.toLowerCase() === subj.toLowerCase());
      if (subRes) {
        row[`${subj} (CA/20)`] = subRes.caContribution;
        row[`${subj} (Exam/80)`] = subRes.examScore;
        row[`${subj} (Total/100)`] = subRes.finalMark;
        row[`${subj} (Grade)`] = subRes.grade;
      } else {
        row[`${subj} (CA/20)`] = '-';
        row[`${subj} (Exam/80)`] = '-';
        row[`${subj} (Total/100)`] = '-';
        row[`${subj} (Grade)`] = '-';
      }
    });

    row['Overall Average (%)'] = r.overallAverage;
    if (r.isALevel) {
      row['Total Points'] = r.totalPoints !== undefined ? r.totalPoints : '-';
    }
    row['Division'] = r.division;

    return row;
  });

  exportJsonToExcel(
    exportRows,
    `Broadsheet_${className}_${year}_${term.replace(/\s+/g, '_')}`,
    'ClassResults'
  );
}
