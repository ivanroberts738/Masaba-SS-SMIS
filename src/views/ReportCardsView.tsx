import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  Award,
  Printer,
  ChevronLeft,
  ChevronRight,
  School,
  Calendar,
  User,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Layers,
  FileText,
  Clock,
} from 'lucide-react';
import {
  calculateClassResults,
  calculateSubjectResult,
  calculateDivision,
  isClassALevel,
} from '../data/initialData';
import { EmptyState } from '../components/EmptyState';
import { printReportCard, printBulkReportCards, PrintableReportData } from '../utils/printReportCard';

interface ReportCardsViewProps {
  initialStudentId?: string | null;
}

export const ReportCardsView: React.FC<ReportCardsViewProps> = ({ initialStudentId }) => {
  const {
    db,
    currentUser,
    getClassResults,
    getStudentTermResults,
    getLearnerMarksSavedStatus,
    showToast,
  } = useApp();

  const activeYear = db.academicConfig.activeYear;
  const activeTerm = db.academicConfig.activeTerm;

  // Selected Class
  const [selectedClass, setSelectedClass] = useState<string>(db.classes[0]?.name || 'S.1');
  const [selectedStream, setSelectedStream] = useState<string>('All');
  const [showPendingDrawer, setShowPendingDrawer] = useState(false);

  const isALevel = isClassALevel(selectedClass);

  // Enrolled active learners in class & stream
  const enrolledStudents = useMemo(() => {
    return db.students.filter(
      s =>
        s.className === selectedClass &&
        (selectedStream === 'All' || s.stream === selectedStream) &&
        s.status === 'Active'
    );
  }, [db.students, selectedClass, selectedStream]);

  // Selected Student Index
  const [currentIndex, setCurrentIndex] = useState(0);

  // Set initial student if provided
  React.useEffect(() => {
    if (initialStudentId) {
      const found = db.students.find(s => s.id === initialStudentId);
      if (found) {
        setSelectedClass(found.className);
        setSelectedStream(found.stream);
        const idx = db.students
          .filter(s => s.className === found.className && s.status === 'Active')
          .findIndex(s => s.id === initialStudentId);
        if (idx !== -1) setCurrentIndex(idx);
      }
    }
  }, [initialStudentId, db.students]);

  const activeStudent = enrolledStudents[currentIndex];

  // Class rankings
  const classRankings = useMemo(() => {
    if (!selectedClass) return [];
    return getClassResults(selectedClass, 'All', activeYear, activeTerm);
  }, [getClassResults, activeYear, activeTerm, selectedClass]);

  const studentRankData = useMemo(() => {
    if (!activeStudent) return null;
    return getStudentTermResults(activeStudent.id, activeYear, activeTerm);
  }, [getStudentTermResults, activeStudent, activeYear, activeTerm]);

  // Marks Saved Status for this specific individual learner
  const learnerMarksStatus = useMemo(() => {
    if (!activeStudent) return null;
    return getLearnerMarksSavedStatus(activeStudent.id, activeYear, activeTerm);
  }, [getLearnerMarksSavedStatus, activeStudent, activeYear, activeTerm]);

  // Subject Results for this individual learner:
  // CRITICAL REQUIREMENT 3 & 5:
  // If a teacher has not entered/saved a mark for a subject, that subject MUST NOT appear on the report card!
  // Missing marks must remain missing, not automatically become zero.
  const studentCombination = useMemo(() => {
    if (!isALevel || !activeStudent) return null;
    return (
      db.combinations.find(
        c => c.id === activeStudent.combinationId || c.code === activeStudent.combinationCode
      ) || null
    );
  }, [isALevel, activeStudent, db.combinations]);

  const studentSubjectResults = useMemo(() => {
    if (!activeStudent) return [];
    const clsObj = db.classes.find(c => c.name === activeStudent.className);

    let applicableSubjects: Array<{ name: string; type: 'General' | 'Principal' | 'Subsidiary' }> = [];
    if (isALevel) {
      if (studentCombination) {
        applicableSubjects = [
          { name: studentCombination.principals[0], type: 'Principal' },
          { name: studentCombination.principals[1], type: 'Principal' },
          { name: studentCombination.principals[2], type: 'Principal' },
          { name: studentCombination.subsidiary, type: 'Subsidiary' },
          { name: 'General Paper', type: 'Subsidiary' },
        ];
      } else {
        applicableSubjects = db.subjects
          .filter(s => s.level === 'A-Level')
          .map(s => ({ name: s.name, type: (s.type as any) || 'General' }));
        if (!applicableSubjects.some(s => s.name.toLowerCase().includes('general paper'))) {
          applicableSubjects.push({ name: 'General Paper', type: 'Subsidiary' });
        }
      }
    } else {
      applicableSubjects = db.subjects
        .filter(s => !clsObj || s.level === clsObj.level)
        .map(s => ({ name: s.name, type: (s.type as any) || 'General' }));
    }

    const calculated = applicableSubjects.map(sub => {
      // NOTE: Fixed parameter order: (studentId, subject, year, term, className, stream, ...)
      const res = calculateSubjectResult(
        activeStudent.id,
        sub.name,
        activeYear,
        activeTerm,
        activeStudent.className,
        activeStudent.stream,
        db.continuousAssessments,
        db.endOfTermMarks,
        db.academicConfig.caCalculationMethod,
        db.academicConfig.bestNCount,
        sub.type
      );

      // Find teacher assigned to this subject
      const assignment = db.assignments.find(
        a =>
          a.academicYear === activeYear &&
          a.term === activeTerm &&
          a.className === activeStudent.className &&
          a.subject.toLowerCase() === sub.name.toLowerCase() &&
          a.status === 'Active'
      );
      const teacher = assignment ? db.teachers.find(t => t.id === assignment.teacherId) : null;

      return {
        ...res,
        teacherInitial: teacher?.initials || teacher?.name?.substring(0, 2).toUpperCase() || 'TR',
      };
    });

    // OMIT all subjects where no mark has been saved!
    return calculated.filter(sub => sub.hasAnyMarkSaved);
  }, [
    activeStudent,
    isALevel,
    studentCombination,
    db.classes,
    db.subjects,
    activeYear,
    activeTerm,
    db.continuousAssessments,
    db.endOfTermMarks,
    db.academicConfig,
    db.assignments,
    db.teachers,
  ]);

  // Summary computed strictly from saved marks
  const totalMarks = useMemo(() => {
    return studentSubjectResults.reduce((acc, s) => acc + s.finalMark, 0);
  }, [studentSubjectResults]);

  const overallAverage = useMemo(() => {
    if (studentSubjectResults.length === 0) return 0;
    return Math.round((totalMarks / studentSubjectResults.length) * 10) / 10;
  }, [totalMarks, studentSubjectResults]);

  const totalPoints = useMemo(() => {
    if (!isALevel) return undefined;
    return studentSubjectResults.reduce((acc, s) => acc + (s.points || 0), 0);
  }, [isALevel, studentSubjectResults]);

  const division = useMemo(() => {
    if (studentSubjectResults.length === 0) return 'No Marks Recorded';
    return calculateDivision(overallAverage, isALevel, totalPoints || 0);
  }, [studentSubjectResults, overallAverage, isALevel, totalPoints]);

  // Construct printable data
  const currentReportData = useMemo<PrintableReportData | null>(() => {
    if (!activeStudent) return null;
    return {
      school: {
        name: db.school.name,
        motto: db.school.motto,
        address: db.school.address,
        phone: db.school.phone,
        email: db.school.email,
        logo: db.school.logo,
        stamp: db.school.stamp,
        signature: db.school.signature,
        headTeacherName: db.school.headTeacherName,
      },
      student: {
        name: activeStudent.name,
        admission: activeStudent.admission,
        className: activeStudent.className,
        stream: activeStudent.stream,
        gender: activeStudent.gender,
        status: activeStudent.status,
        photo: activeStudent.photo,
        combination: studentCombination?.code || activeStudent.combinationCode,
      },
      academic: {
        year: activeYear,
        term: activeTerm,
        nextTermStartDate: db.academicConfig.nextTermStartDate,
      },
      isALevel,
      subjects: studentSubjectResults.map(s => ({
        subject: s.subject,
        caContribution: s.caContribution,
        examScore: s.examScore,
        finalMark: s.finalMark,
        grade: s.grade,
        points: isALevel ? s.points : undefined,
        remark: s.remark,
        teacherInitial: s.teacherInitial,
      })),
      summary: {
        totalMarks,
        overallAverage,
        totalPoints: isALevel ? totalPoints : undefined,
        division,
        position: studentRankData?.position || '—',
        streamPosition: studentRankData?.streamPosition || '—',
        totalStudents: classRankings.length || enrolledStudents.length,
        totalInStream: studentRankData?.totalStudentsInStream,
      },
    };
  }, [
    activeStudent,
    db.school,
    activeYear,
    activeTerm,
    db.academicConfig,
    isALevel,
    studentSubjectResults,
    totalMarks,
    overallAverage,
    totalPoints,
    division,
    studentRankData,
    classRankings,
    enrolledStudents,
  ]);

  // Print Handlers
  const handlePrintSingle = () => {
    if (!currentReportData) return;
    printReportCard(currentReportData);
  };

  const handlePrintAllClass = () => {
    if (enrolledStudents.length === 0) {
      showToast('No learners in selected class to print.', 'warning');
      return;
    }

    const clsObj = db.classes.find(c => c.name === selectedClass);
    const applicableSubjects = db.subjects.filter(s => !clsObj || s.level === clsObj.level);

    const reports: PrintableReportData[] = [];

    for (const student of enrolledStudents) {
      const studentSubs = applicableSubjects
        .map(sub => {
          const res = calculateSubjectResult(
            student.id,
            sub.name,
            activeYear,
            activeTerm,
            student.className,
            student.stream,
            db.continuousAssessments,
            db.endOfTermMarks,
            db.academicConfig.caCalculationMethod,
            db.academicConfig.bestNCount,
            sub.type
          );
          const assignment = db.assignments.find(
            a =>
              a.academicYear === activeYear &&
              a.term === activeTerm &&
              a.className === student.className &&
              a.subject.toLowerCase() === sub.name.toLowerCase() &&
              a.status === 'Active'
          );
          const teacher = assignment ? db.teachers.find(t => t.id === assignment.teacherId) : null;
          return {
            ...res,
            teacherInitial: teacher?.initials || teacher?.name?.substring(0, 2).toUpperCase() || 'TR',
          };
        })
        .filter(sub => sub.hasAnyMarkSaved); // Only saved marks!

      const sTotal = studentSubs.reduce((acc, s) => acc + s.finalMark, 0);
      const sAvg = studentSubs.length > 0 ? Math.round((sTotal / studentSubs.length) * 10) / 10 : 0;
      const sPts = isALevel ? studentSubs.reduce((acc, s) => acc + (s.points || 0), 0) : undefined;
      const sDiv = studentSubs.length > 0 ? calculateDivision(sAvg, isALevel, sPts || 0) : 'No Marks';

      const sRank = classRankings.find(r => r.student.id === student.id);

      reports.push({
        school: {
          name: db.school.name,
          motto: db.school.motto,
          address: db.school.address,
          phone: db.school.phone,
          email: db.school.email,
          logo: db.school.logo,
          stamp: db.school.stamp,
          signature: db.school.signature,
          headTeacherName: db.school.headTeacherName,
        },
        student: {
          name: student.name,
          admission: student.admission,
          className: student.className,
          stream: student.stream,
          gender: student.gender,
          status: student.status,
          photo: student.photo,
        },
        academic: {
          year: activeYear,
          term: activeTerm,
          nextTermStartDate: db.academicConfig.nextTermStartDate,
        },
        isALevel,
        subjects: studentSubs.map(s => ({
          subject: s.subject,
          caContribution: s.caContribution,
          examScore: s.examScore,
          finalMark: s.finalMark,
          grade: s.grade,
          points: isALevel ? s.points : undefined,
          remark: s.remark,
          teacherInitial: s.teacherInitial,
        })),
        summary: {
          totalMarks: sTotal,
          overallAverage: sAvg,
          totalPoints: sPts,
          division: sDiv,
          position: sRank?.position || '—',
          totalStudents: classRankings.length || enrolledStudents.length,
        },
      });
    }

    showToast(`Generating printable package for ${reports.length} learners...`, 'info');
    printBulkReportCards(reports);
  };

  const handleNext = () => {
    if (currentIndex < enrolledStudents.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Controls (Hidden on Print) */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Academic Report Cards
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                isALevel
                  ? 'bg-purple-50 text-purple-800 border-purple-200'
                  : 'bg-blue-50 text-blue-800 border-blue-200'
              }`}
            >
              {isALevel ? 'A-Level (With Points)' : 'O-Level (No Points)'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            {activeYear} • {activeTerm} &nbsp;|&nbsp; Continuous Assessment (20%) + End-of-Term Examination (80%)
          </p>
        </div>

        {/* Action Buttons: Print Single & Bulk Print */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handlePrintSingle}
            disabled={!activeStudent}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 disabled:opacity-40 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            title="Print the active learner's report card"
          >
            <Printer className="w-4 h-4 text-amber-300" />
            <span>Print Report Card</span>
          </button>

          <button
            type="button"
            onClick={handlePrintAllClass}
            disabled={enrolledStudents.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-40 text-slate-800 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            title="Bulk print report cards for all candidates in this class"
          >
            <Layers className="w-4 h-4 text-blue-700" />
            <span>Print All in Class ({enrolledStudents.length})</span>
          </button>
        </div>
      </div>

      {/* Class & Learner Navigator (Hidden on Print) */}
      <div className="print:hidden bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3 text-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Select Class Form
              </label>
              <select
                value={selectedClass}
                onChange={(e) => {
                  setSelectedClass(e.target.value);
                  setCurrentIndex(0);
                }}
                className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900"
              >
                {db.classes.map(c => (
                  <option key={c.id} value={c.name}>
                    {c.name} ({c.level})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Stream
              </label>
              <select
                value={selectedStream}
                onChange={(e) => {
                  setSelectedStream(e.target.value);
                  setCurrentIndex(0);
                }}
                className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
              >
                <option value="All">All Streams</option>
                {(() => {
                  const clsObj = db.classes.find(c => c.name === selectedClass);
                  return (clsObj?.streams || ['North', 'South']).map(st => (
                    <option key={st} value={st}>
                      Stream {st}
                    </option>
                  ));
                })()}
              </select>
            </div>

            {/* Quick Learner Jump Select */}
            {enrolledStudents.length > 0 && (
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Jump to Learner
                </label>
                <select
                  value={currentIndex}
                  onChange={(e) => setCurrentIndex(Number(e.target.value))}
                  className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900 max-w-[200px]"
                >
                  {enrolledStudents.map((st, i) => (
                    <option key={st.id} value={i}>
                      {i + 1}. {st.name} ({st.admission})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Stepper Navigator */}
          {enrolledStudents.length > 0 && (
            <div className="flex items-center gap-2 self-start md:self-auto">
              <button
                type="button"
                onClick={handlePrev}
                disabled={currentIndex === 0}
                className="p-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg text-slate-700 cursor-pointer"
                title="Previous Learner"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-bold text-slate-800 text-xs px-2 whitespace-nowrap">
                Learner {currentIndex + 1} of {enrolledStudents.length}
              </span>
              <button
                type="button"
                onClick={handleNext}
                disabled={currentIndex >= enrolledStudents.length - 1}
                className="p-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg text-slate-700 cursor-pointer"
                title="Next Learner"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* REQUIREMENT 4: "Marks Saved Per Individual Learner" Indicator */}
        {activeStudent && learnerMarksStatus && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700">Marks Saved Per Individual Learner:</span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  learnerMarksStatus.status === 'Complete'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : learnerMarksStatus.status === 'Partial'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {learnerMarksStatus.status === 'Complete' ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>
                      All {learnerMarksStatus.savedSubjectsCount} of {learnerMarksStatus.totalApplicableSubjects} Subjects Recorded (Complete)
                    </span>
                  </>
                ) : learnerMarksStatus.status === 'Partial' ? (
                  <>
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      {learnerMarksStatus.savedSubjectsCount} of {learnerMarksStatus.totalApplicableSubjects} Subjects Recorded ({learnerMarksStatus.pendingSubjects.length} Pending)
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 text-slate-500" />
                    <span>No Marks Saved Yet (0 of {learnerMarksStatus.totalApplicableSubjects} Subjects)</span>
                  </>
                )}
              </span>
            </div>

            {learnerMarksStatus.pendingSubjects.length > 0 && (
              <button
                type="button"
                onClick={() => setShowPendingDrawer(!showPendingDrawer)}
                className="text-blue-900 font-bold hover:underline cursor-pointer flex items-center gap-1"
              >
                <span>{showPendingDrawer ? 'Hide Pending Subjects' : `View ${learnerMarksStatus.pendingSubjects.length} Pending Subjects`}</span>
              </button>
            )}
          </div>
        )}

        {/* Pending Subjects breakdown list */}
        {showPendingDrawer && learnerMarksStatus && learnerMarksStatus.pendingSubjects.length > 0 && (
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs space-y-1">
            <span className="font-bold text-amber-900 block text-[11px] uppercase">
              Pending Subjects with No Mark Entered (Omitted from Report):
            </span>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {learnerMarksStatus.pendingSubjects.map(pSub => (
                <span
                  key={pSub}
                  className="px-2 py-0.5 rounded-md bg-white border border-amber-300 text-amber-900 text-[11px] font-semibold"
                >
                  {pSub}
                </span>
              ))}
            </div>
            <p className="text-[10px] text-amber-700 italic pt-1">
              * Per grading rules, unrecorded subjects are excluded from the report and do not penalize the learner's average with zeros.
            </p>
          </div>
        )}
      </div>

      {/* REPORT CARD SHEET (High-fidelity design, print-ready) */}
      {!activeStudent ? (
        <EmptyState
          icon={Award}
          title="No Learners Found in Selected Class"
          description={`Please select another class or register students into ${selectedClass}.`}
        />
      ) : (
        <div
          id="printable-report-sheet"
          className="bg-white rounded-2xl border border-slate-300 shadow-md p-6 sm:p-10 max-w-4xl mx-auto print:border-none print:shadow-none print:p-0 print:m-0 text-slate-900"
        >
          {/* Institutional Header */}
          <div className="border-b-2 border-slate-900 pb-5 text-center">
            <div className="flex items-center justify-between gap-4">
              <div className="w-20 h-20 shrink-0 flex items-center justify-center">
                {db.school.logo ? (
                  <img
                    src={db.school.logo}
                    alt="School Crest"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-blue-900 text-amber-400 font-extrabold flex items-center justify-center text-sm shadow-xs border border-blue-800">
                    <School className="w-8 h-8 text-white" />
                  </div>
                )}
              </div>

              <div className="flex-1 text-center">
                <h2 className="text-xl sm:text-2xl font-black text-slate-950 uppercase tracking-tight">
                  {db.school.name || 'MASABA SECONDARY SCHOOL'}
                </h2>
                {db.school.motto && (
                  <p className="text-xs font-bold text-slate-700 italic tracking-wide mt-0.5">
                    "{db.school.motto}"
                  </p>
                )}
                <p className="text-[11px] text-slate-600 mt-1">
                  {db.school.address} &nbsp;|&nbsp; Tel: {db.school.phone} &nbsp;|&nbsp; Email: {db.school.email}
                </p>
                <div className="mt-2 inline-block px-4 py-1 rounded-full bg-slate-100 border border-slate-300 font-black text-xs uppercase tracking-wider text-slate-900">
                  ACADEMIC PROGRESS REPORT • {activeTerm} {activeYear}
                </div>
              </div>

              <div className="w-20 h-20 shrink-0 flex items-center justify-center">
                {activeStudent.photo ? (
                  <img
                    src={activeStudent.photo}
                    alt={activeStudent.name}
                    className="w-16 h-16 rounded-lg object-cover border border-slate-400 shadow-2xs"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-lg bg-slate-100 border border-slate-300 flex items-center justify-center text-slate-400">
                    <User className="w-8 h-8" />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Learner Particulars Box */}
          <div className="my-4 p-3 bg-slate-50 border border-slate-300 rounded-xl grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Learner Full Name</span>
              <span className="font-extrabold text-slate-900 text-sm">{activeStudent.name}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Admission Number</span>
              <span className="font-mono font-bold text-slate-900">{activeStudent.admission}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Class & Stream</span>
              <span className="font-bold text-slate-900">
                {activeStudent.className} • Stream {activeStudent.stream}
              </span>
            </div>
            {isALevel ? (
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Combination</span>
                <span className="font-extrabold text-purple-900 text-xs px-2.5 py-1 bg-purple-50 border border-purple-200 rounded-lg inline-block">
                  {studentCombination?.code || activeStudent.combinationCode || 'Unassigned'}
                </span>
              </div>
            ) : (
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Marks Saved</span>
                <span className="font-bold text-emerald-800">
                  {studentSubjectResults.length} Subjects Evaluated
                </span>
              </div>
            )}
          </div>

          {/* Subject Performance Breakdown Table */}
          {studentSubjectResults.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl mb-4 text-xs">
              <FileText className="w-10 h-10 text-slate-400 mx-auto mb-2" />
              <h3 className="font-bold text-slate-800 text-sm mb-1">
                No Marks Recorded for this Learner
              </h3>
              <p className="text-slate-500 max-w-md mx-auto text-xs">
                No teacher has entered or saved examination marks or continuous assessment scores for{' '}
                <strong>{activeStudent.name}</strong> in {activeTerm} {activeYear} yet.
                Per system rules, unrecorded subjects are omitted and never treated as zero.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-300 rounded-xl mb-4">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 text-[10px] font-bold uppercase tracking-wider">
                    <th className="py-2.5 px-3">Curriculum Subject</th>
                    <th className="py-2.5 px-3 text-center bg-blue-50 text-blue-950 font-black">
                      Continuous Assessment (20%)
                    </th>
                    <th className="py-2.5 px-3 text-center bg-emerald-50 text-emerald-950 font-black">
                      End-of-Term Exam (80%)
                    </th>
                    <th className="py-2.5 px-3 text-center bg-amber-50 text-amber-950 font-black">
                      Final Mark (100%)
                    </th>
                    <th className="py-2.5 px-3 text-center">Grade</th>
                    {/* REQUIREMENT: Points ONLY displayed for A-Level */}
                    {isALevel && (
                      <th className="py-2.5 px-3 text-center bg-purple-50 text-purple-950 font-black">
                        Points
                      </th>
                    )}
                    <th className="py-2.5 px-3">Subject Teacher Remark</th>
                    <th className="py-2.5 px-2 text-center">Initial</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-[11px]">
                  {studentSubjectResults.map(sub => (
                    <tr key={sub.subject} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-bold text-slate-900">{sub.subject}</td>
                      <td className="py-2 px-3 text-center font-mono font-bold text-blue-900 bg-blue-50/40">
                        {sub.hasCaSaved ? sub.caContribution.toFixed(1) : '—'}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-bold text-emerald-900 bg-emerald-50/40">
                        {sub.examScore !== null ? sub.examScore : '—'}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-black text-slate-950 bg-amber-50/40 text-xs">
                        {sub.finalMark}
                      </td>
                      <td className="py-2 px-3 text-center font-extrabold text-slate-900">
                        {sub.grade}
                      </td>
                      {/* Points cell strictly conditional on A-Level */}
                      {isALevel && (
                        <td className="py-2 px-3 text-center font-mono font-bold text-purple-900 bg-purple-50/30">
                          {sub.points !== undefined ? sub.points : '—'}
                        </td>
                      )}
                      <td className="py-2 px-3 text-slate-700 italic">{sub.remark}</td>
                      <td className="py-2 px-2 text-center font-mono text-[10px] text-slate-500 font-bold">
                        {sub.teacherInitial}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Performance Summary Bar (Strictly NO Total Marks; Class Rank & Stream Rank; Points for A-Level) */}
          {studentSubjectResults.length > 0 && (
            <div
              className={`grid ${
                isALevel ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-2 sm:grid-cols-4'
              } gap-2.5 p-3 bg-slate-100 border border-slate-300 rounded-xl text-center text-xs mb-4`}
            >
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Average Score</span>
                <span className="text-base font-black text-blue-900 font-mono">
                  {overallAverage.toFixed(1)}%
                </span>
              </div>
              {/* REQUIREMENT: Total Points ONLY displayed for A-Level */}
              {isALevel && (
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Points</span>
                  <span className="text-base font-black text-purple-900 font-mono">
                    {totalPoints !== undefined ? totalPoints : '—'}
                  </span>
                </div>
              )}
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Class Rank</span>
                <span className="text-base font-black text-amber-900 font-mono">
                  {studentRankData?.position !== '—'
                    ? `#${studentRankData?.position} of ${classRankings.length}`
                    : '—'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Stream Rank</span>
                <span className="text-base font-black text-emerald-900 font-mono">
                  {studentRankData?.streamPosition !== '—'
                    ? `#${studentRankData?.streamPosition}${studentRankData?.totalStudentsInStream ? ' of ' + studentRankData.totalStudentsInStream : ''}`
                    : '—'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Division</span>
                <span className="text-base font-black text-purple-900 font-mono">{division}</span>
              </div>
            </div>
          )}

          {/* Grading Scale Legend (NO F grade in A-Level) */}
          <div className="p-2.5 border border-slate-200 rounded-lg text-[10px] text-slate-600 mb-4 bg-slate-50/50">
            <span className="font-bold text-slate-800">Grading Scale: </span>
            {isALevel ? (
              <span>
                <strong>Principal Subjects:</strong> A = 5 pts (Distinction) • B = 4 pts (Very Good) • C = 3 pts (Good) • D = 2 pts (Credit) • E = 1 pt (Pass) | <strong>Subsidiary (GP, Sub ICT, Sub Maths):</strong> A–E = 1 pt (Pass). Lowest grade is E. No F grade.
              </span>
            ) : (
              <span>
                A (80–100% - Distinction) • B (70–79% - Very Good) • C (60–69% - Good) • D (50–59% - Fair) • E (0–49% - Elementary / Remedial) &bull; <em>Points are not applicable to O-Level curriculum.</em>
              </span>
            )}
          </div>

          {/* Remarks and Institutional Sign-Off Section */}
          <div className="space-y-4 pt-2 border-t border-slate-200 text-xs">
            <div className="p-3 border border-slate-300 rounded-xl space-y-1">
              <span className="font-bold text-slate-800 block text-[11px] uppercase">
                Class Teacher's General Assessment & Conduct:
              </span>
              <p className="text-slate-700 italic">
                {overallAverage >= 70
                  ? 'A very commendable and consistent performance. Keep maintaining this positive academic focus and enthusiasm.'
                  : overallAverage >= 50
                  ? 'Satisfactory effort made this term. With greater dedication to Continuous Assessment tasks and homework, better results will be achieved.'
                  : studentSubjectResults.length > 0
                  ? 'Needs significant academic remediation and closer supervision in core revision areas.'
                  : 'Pending recording of marks by class subject teachers.'}
              </p>
            </div>

            <div className="p-3 border border-slate-300 rounded-xl space-y-1">
              <span className="font-bold text-slate-800 block text-[11px] uppercase">
                Head Teacher's Recommendation & Directive:
              </span>
              <p className="text-slate-700 italic">
                {division.includes('I') || division.includes('1')
                  ? 'Outstanding performance. Promoted with merit. Continue shining as an exemplary scholar.'
                  : division.includes('II') || division.includes('2')
                  ? 'Good results. Has potential to reach Division 1 with focused practice in examination questions.'
                  : studentSubjectResults.length > 0
                  ? 'Advised to attend vacation remedial sessions and submit all Continuous Assessment assignments promptly.'
                  : 'Awaiting completion of terminal assessment records.'}
              </p>
            </div>

            {/* Next Term Notice & Institutional Endorsement */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t border-slate-300 text-xs">
              <div className="space-y-1 text-center sm:text-left">
                <div className="flex items-center gap-1.5 font-bold text-blue-950">
                  <Calendar className="w-4 h-4 text-blue-700" />
                  <span>
                    Next Term Commences: {db.academicConfig.nextTermStartDate || 'To be communicated'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  All fees and requirements must be fulfilled on or before opening day.
                </p>
              </div>

              {/* Official Stamp & Signature rendering */}
              <div className="flex items-center gap-6">
                {/* Official Stamp */}
                <div className="text-center">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block mb-1">
                    Official School Stamp
                  </span>
                  {db.school.stamp ? (
                    <img
                      src={db.school.stamp}
                      alt="Official Stamp"
                      className="w-20 h-20 object-contain mx-auto"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-400 italic">
                      [Official Stamp]
                    </div>
                  )}
                </div>

                {/* Head Teacher Signature */}
                <div className="text-center">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block mb-1">
                    Head Teacher's Sign-Off
                  </span>
                  {db.school.signature ? (
                    <img
                      src={db.school.signature}
                      alt="Head Teacher Signature"
                      className="h-12 w-28 object-contain mx-auto"
                    />
                  ) : (
                    <div className="h-12 w-28 border-b-2 border-slate-400 flex items-end justify-center pb-1 text-[11px] text-slate-500 font-serif italic">
                      Head Teacher
                    </div>
                  )}
                  <span className="text-[10px] text-slate-600 block mt-1 font-bold">
                    {db.school.headTeacherName || 'Authorized Signature'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
