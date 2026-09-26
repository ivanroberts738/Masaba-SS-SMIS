import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import {
  PenLine,
  Save,
  Plus,
  Trash2,
  Edit,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Calculator,
  Sliders,
  Sparkles,
  X,
  Clock,
} from 'lucide-react';
import { ContinuousAssessment, Student } from '../types';
import {
  calculateCaContribution,
  calculateGrade,
  isClassALevel,
} from '../data/initialData';
import {
  downloadCaExcelTemplate,
  parseCaExcel,
  downloadEndOfTermExcelTemplate,
  parseEndOfTermExcel
} from '../utils/excelUtils';
import { EmptyState } from '../components/EmptyState';

interface MarksEntryViewProps {
  initialFilter?: {
    className?: string;
    stream?: string;
    subject?: string;
  } | null;
}

export const MarksEntryView: React.FC<MarksEntryViewProps> = ({ initialFilter }) => {
  const {
    db,
    currentUser,
    currentTeacher,
    addContinuousAssessment,
    updateContinuousAssessment,
    deleteContinuousAssessment,
    saveBulkCaScores,
    saveEndOfTermMark,
    saveBulkEndOfTermMarks,
    showToast,
  } = useApp();

  const isTeacher = currentUser?.role === 'Teacher';

  // Active Academic Container
  const activeYear = db.academicConfig.activeYear;
  const activeTerm = db.academicConfig.activeTerm;

  // Teacher allocation check
  const teacherAssignments = useMemo(() => {
    if (!isTeacher || !currentTeacher) return null;
    return db.assignments.filter(
      a =>
        a.teacherId === currentTeacher.id &&
        a.academicYear === activeYear &&
        a.term === activeTerm &&
        a.status === 'Active'
    );
  }, [isTeacher, currentTeacher, db.assignments, activeYear, activeTerm]);

  // Available classes based on permissions
  const availableClasses = useMemo(() => {
    if (teacherAssignments) {
      const clsNames = [...new Set(teacherAssignments.map(a => a.className))];
      return db.classes.filter(c => clsNames.includes(c.name));
    }
    return db.classes;
  }, [teacherAssignments, db.classes]);

  // Selections
  const [selectedClass, setSelectedClass] = useState<string>(
    initialFilter?.className || availableClasses[0]?.name || ''
  );
  const [selectedStream, setSelectedStream] = useState<string>(initialFilter?.stream || 'All');
  const [selectedSubject, setSelectedSubject] = useState<string>(initialFilter?.subject || '');

  // Sub-tabs: 'ca' (Continuous Assessment - 20%) vs 'exam' (End-of-Term Examination - 80%)
  const [assessmentTab, setAssessmentTab] = useState<'ca' | 'exam'>('ca');

  // Sync initialFilter
  useEffect(() => {
    if (initialFilter?.className) setSelectedClass(initialFilter.className);
    if (initialFilter?.stream) setSelectedStream(initialFilter.stream);
    if (initialFilter?.subject) setSelectedSubject(initialFilter.subject);
  }, [initialFilter]);

  // Available streams for chosen class
  const availableStreams = useMemo(() => {
    if (!selectedClass) return ['All'];
    const curCls = db.classes.find(c => c.name === selectedClass);
    const clsStreams = curCls?.streams || ['North', 'South', 'East'];

    if (teacherAssignments) {
      const allowed = teacherAssignments
        .filter(a => a.className === selectedClass)
        .map(a => a.stream);
      if (allowed.includes('All')) return ['All', ...clsStreams];
      return [...new Set(allowed)];
    }
    return ['All', ...clsStreams];
  }, [selectedClass, teacherAssignments, db.classes]);

  // Available subjects for chosen class & stream
  const availableSubjects = useMemo(() => {
    if (!selectedClass) return [];
    if (teacherAssignments) {
      const subs = teacherAssignments
        .filter(
          a =>
            a.className === selectedClass &&
            (a.stream === 'All' || selectedStream === 'All' || a.stream === selectedStream)
        )
        .map(a => a.subject);
      return [...new Set(subs)];
    }
    const clsObj = db.classes.find(c => c.name === selectedClass);
    return db.subjects.filter(s => !clsObj || s.level === clsObj.level).map(s => s.name);
  }, [selectedClass, selectedStream, teacherAssignments, db.classes, db.subjects]);

  // Ensure default selections
  useEffect(() => {
    if (availableClasses.length > 0 && !availableClasses.some(c => c.name === selectedClass)) {
      setSelectedClass(availableClasses[0].name);
    }
  }, [availableClasses, selectedClass]);

  useEffect(() => {
    if (availableStreams.length > 0 && !availableStreams.includes(selectedStream)) {
      setSelectedStream(availableStreams[0]);
    }
  }, [availableStreams, selectedStream]);

  useEffect(() => {
    if (availableSubjects.length > 0 && !availableSubjects.includes(selectedSubject)) {
      setSelectedSubject(availableSubjects[0]);
    } else if (availableSubjects.length === 0) {
      setSelectedSubject('');
    }
  }, [availableSubjects, selectedSubject]);

  const isSelectedClassALevel = useMemo(() => {
    if (!selectedClass) return false;
    const clsObj = db.classes.find(c => c.name === selectedClass);
    return clsObj?.level === 'A-Level' || isClassALevel(selectedClass);
  }, [selectedClass, db.classes]);

  // Base active learners in selected class and stream
  const baseStudentsInClass = useMemo(() => {
    if (!selectedClass) return [];
    return db.students.filter(
      s =>
        s.className === selectedClass &&
        (selectedStream === 'All' || !selectedStream || s.stream === selectedStream) &&
        s.status === 'Active'
    );
  }, [db.students, selectedClass, selectedStream]);

  // Enrolled learners offering the selected subject
  // For A-Level, filters strictly according to each student's assigned combination
  const enrolledStudents = useMemo(() => {
    if (!selectedClass) return [];

    // For O-Level classes, all active learners take curriculum subjects
    if (!isSelectedClassALevel || !selectedSubject) {
      return baseStudentsInClass;
    }

    // For A-Level classes: filter strictly by combination subjects
    const targetSubClean = selectedSubject.trim().toLowerCase();
    const isTargetGP =
      targetSubClean === 'general paper' ||
      targetSubClean === 'gp' ||
      targetSubClean.includes('general paper');

    return baseStudentsInClass.filter(student => {
      // General Paper (GP) is compulsory subsidiary for all A-Level candidates
      if (isTargetGP) {
        return true;
      }

      // Look up student's combination
      const comb = db.combinations.find(
        c => c.id === student.combinationId || c.code === student.combinationCode
      );

      if (!comb) {
        return false; // Student has no combination assigned or doesn't offer this subject
      }

      // 1. Check 3 Principal Subjects
      const offersPrincipal = comb.principals.some(
        p => p && p.trim().toLowerCase() === targetSubClean
      );
      if (offersPrincipal) {
        return true;
      }

      // 2. Check Optional Subsidiary Subject
      const subClean = comb.subsidiary ? comb.subsidiary.trim().toLowerCase() : '';
      if (subClean === targetSubClean) {
        return true;
      }

      // Subsidiary aliases (e.g. "ICT" vs "Subsidiary ICT", "Sub Maths" vs "Subsidiary Mathematics")
      if (
        comb.subsidiary === 'Subsidiary ICT' &&
        (targetSubClean === 'ict' ||
          targetSubClean === 'sub ict' ||
          targetSubClean.includes('subsidiary ict') ||
          targetSubClean.includes('subsidiary information'))
      ) {
        return true;
      }

      if (
        comb.subsidiary === 'Subsidiary Mathematics' &&
        (targetSubClean === 'sub maths' ||
          targetSubClean === 'sub mathematics' ||
          targetSubClean.includes('subsidiary math'))
      ) {
        return true;
      }

      return false;
    });
  }, [baseStudentsInClass, isSelectedClassALevel, selectedClass, selectedSubject, db.combinations]);

  // Continuous Assessments list for current selection in active period
  const matchingCAs = useMemo(() => {
    if (!selectedClass || !selectedSubject) return [];
    return db.continuousAssessments.filter(
      ca =>
        ca.academicYear === activeYear &&
        ca.term === activeTerm &&
        ca.className === selectedClass &&
        ca.subject.toLowerCase() === selectedSubject.toLowerCase() &&
        (ca.stream === 'All' || selectedStream === 'All' || ca.stream === selectedStream)
    );
  }, [db.continuousAssessments, activeYear, activeTerm, selectedClass, selectedSubject, selectedStream]);

  // State for End-of-Term draft scores: studentId -> score (0-80)
  const [draftExamScores, setDraftExamScores] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!selectedClass || !selectedSubject) return;
    const initial: Record<string, string> = {};
    enrolledStudents.forEach(st => {
      const match = db.endOfTermMarks.find(
        m =>
          m.academicYear === activeYear &&
          m.term === activeTerm &&
          m.className === selectedClass &&
          m.subject.toLowerCase() === selectedSubject.toLowerCase() &&
          m.studentId === st.id
      );
      initial[st.id] = match !== undefined ? String(match.score) : '';
    });
    setDraftExamScores(initial);
  }, [enrolledStudents, activeYear, activeTerm, selectedClass, selectedSubject, db.endOfTermMarks]);

  // CA Task Creation / Edit Modal
  const [isCaModalOpen, setIsCaModalOpen] = useState(false);
  const [editingCa, setEditingCa] = useState<ContinuousAssessment | null>(null);
  const [caForm, setCaForm] = useState({
    title: '',
    category: 'Test' as ContinuousAssessment['category'],
    maxMark: 100,
    weight: 1,
    date: new Date().toISOString().split('T')[0],
  });

  // Selected CA for inline grading
  const [activeCaId, setActiveCaId] = useState<string>('');
  const [draftCaScores, setDraftCaScores] = useState<Record<string, string>>({});

  // Set active CA if matchingCAs change
  useEffect(() => {
    if (matchingCAs.length > 0) {
      if (!activeCaId || !matchingCAs.some(c => c.id === activeCaId)) {
        setActiveCaId(matchingCAs[0].id);
      }
    } else {
      setActiveCaId('');
    }
  }, [matchingCAs, activeCaId]);

  // Load scores for active CA
  const selectedCa = matchingCAs.find(c => c.id === activeCaId);
  useEffect(() => {
    if (!selectedCa) {
      setDraftCaScores({});
      return;
    }
    const initial: Record<string, string> = {};
    enrolledStudents.forEach(st => {
      const sc = selectedCa.scores?.[st.id];
      initial[st.id] = sc !== undefined ? String(sc) : '';
    });
    setDraftCaScores(initial);
  }, [selectedCa, enrolledStudents]);

  // Excel Modal States
  const [isExcelCaModalOpen, setIsExcelCaModalOpen] = useState(false);
  const [isExcelExamModalOpen, setIsExcelExamModalOpen] = useState(false);
  const [excelError, setExcelError] = useState<string | null>(null);
  const excelCaInputRef = useRef<HTMLInputElement>(null);
  const excelExamInputRef = useRef<HTMLInputElement>(null);

  // Check teacher authorization
  const isAuthorized = useMemo(() => {
    if (!isTeacher) return true;
    if (!teacherAssignments) return false;
    return teacherAssignments.some(
      a =>
        a.className === selectedClass &&
        (a.stream === 'All' || selectedStream === 'All' || a.stream === selectedStream) &&
        a.subject.toLowerCase() === selectedSubject.toLowerCase()
    );
  }, [isTeacher, teacherAssignments, selectedClass, selectedStream, selectedSubject]);

  // Handlers for CA
  const handleOpenAddCa = () => {
    setEditingCa(null);
    const caCount = matchingCAs.length + 1;
    setCaForm({
      title: `CA ${caCount}: Topic Assessment`,
      category: 'Test',
      maxMark: 100,
      weight: 1,
      date: new Date().toISOString().split('T')[0],
    });
    setIsCaModalOpen(true);
  };

  const handleOpenEditCa = (ca: ContinuousAssessment) => {
    setEditingCa(ca);
    setCaForm({
      title: ca.title,
      category: ca.category,
      maxMark: ca.maxMark,
      weight: ca.weight || 1,
      date: ca.date,
    });
    setIsCaModalOpen(true);
  };

  const handleCaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caForm.title.trim()) return;

    if (editingCa) {
      updateContinuousAssessment(editingCa.id, {
        title: caForm.title.trim(),
        category: caForm.category,
        maxMark: Number(caForm.maxMark) || 100,
        weight: Number(caForm.weight) || 1,
        date: caForm.date,
      });
    } else {
      const newCa = addContinuousAssessment({
        academicYear: activeYear,
        term: activeTerm,
        className: selectedClass,
        stream: selectedStream,
        subject: selectedSubject,
        title: caForm.title.trim(),
        category: caForm.category,
        maxMark: Number(caForm.maxMark) || 100,
        weight: Number(caForm.weight) || 1,
        date: caForm.date,
      });
      setActiveCaId(newCa.id);
    }
    setIsCaModalOpen(false);
  };

  const handleDeleteCa = (ca: ContinuousAssessment) => {
    if (window.confirm(`Delete Continuous Assessment "${ca.title}"? Associated raw scores will be removed and CA /20 contribution will automatically recompute.`)) {
      deleteContinuousAssessment(ca.id);
    }
  };

  const handleSaveActiveCaScores = () => {
    if (!selectedCa) return;
    const scoresToSave: Record<string, number> = {};

    Object.entries(draftCaScores).forEach(([stId, valStr]) => {
      if (valStr !== '' && valStr !== undefined) {
        const num = Number(valStr);
        if (!isNaN(num) && num >= 0 && num <= selectedCa.maxMark) {
          scoresToSave[stId] = num;
        }
      }
    });

    saveBulkCaScores(selectedCa.id, scoresToSave);
  };

  // Handlers for End of Term Exam (Strictly 0 to 80)
  const handleExamScoreChange = (studentId: string, val: string) => {
    if (val === '') {
      setDraftExamScores(prev => ({ ...prev, [studentId]: '' }));
      return;
    }
    const num = Number(val);
    if (isNaN(num)) return;

    if (num < 0) {
      showToast('Mark cannot be negative.', 'warning');
      return;
    }
    if (num > 80) {
      showToast('End-of-Term Examination mark cannot exceed 80 marks.', 'warning');
      setDraftExamScores(prev => ({ ...prev, [studentId]: '80' }));
      return;
    }

    setDraftExamScores(prev => ({ ...prev, [studentId]: val }));
  };

  const handleSaveAllExamMarks = () => {
    if (!selectedClass || !selectedSubject) {
      showToast('Select class and subject.', 'error');
      return;
    }

    const marksList: Array<Parameters<typeof saveEndOfTermMark>[0]> = [];

    enrolledStudents.forEach(st => {
      const valStr = draftExamScores[st.id];
      if (valStr !== '' && valStr !== undefined) {
        const num = Number(valStr);
        if (!isNaN(num) && num >= 0 && num <= 80) {
          marksList.push({
            academicYear: activeYear,
            term: activeTerm,
            className: selectedClass,
            stream: st.stream,
            subject: selectedSubject,
            studentId: st.id,
            score: num,
          });
        }
      }
    });

    if (marksList.length === 0) {
      showToast('No valid examination marks entered to save.', 'info');
      return;
    }

    saveBulkEndOfTermMarks(marksList);
  };

  // Excel Handlers for CA
  const handleUploadCaExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setExcelError(null);
    const file = e.target.files?.[0];
    if (!file || !selectedCa) return;

    try {
      const res = await parseCaExcel(file, enrolledStudents, selectedCa.maxMark);
      if (res.errors.length > 0) {
        setExcelError(res.errors.join(' | '));
      }
      if (res.totalParsed > 0) {
        saveBulkCaScores(selectedCa.id, res.scores);
        setIsExcelCaModalOpen(false);
      } else {
        showToast('No valid scores found in file.', 'warning');
      }
    } catch (err: any) {
      setExcelError(err?.message || 'Error processing Excel file.');
    }
  };

  // Excel Handlers for Exam
  const handleUploadExamExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setExcelError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const res = await parseEndOfTermExcel(file, enrolledStudents);
      if (res.errors.length > 0) {
        setExcelError(res.errors.join(' | '));
      }
      if (res.marks.length > 0) {
        const toSave = res.marks.map(m => {
          const st = enrolledStudents.find(s => s.id === m.studentId);
          return {
            academicYear: activeYear,
            term: activeTerm,
            className: selectedClass,
            stream: st?.stream || selectedStream,
            subject: selectedSubject,
            studentId: m.studentId,
            score: m.score,
          };
        });
        saveBulkEndOfTermMarks(toSave);
        setIsExcelExamModalOpen(false);
      } else {
        showToast('No valid examination marks found in file.', 'warning');
      }
    } catch (err: any) {
      setExcelError(err?.message || 'Error processing Excel file.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Marks Recording & Assessment Engine
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {activeYear} • {activeTerm} &nbsp;|&nbsp; Continuous Assessment (20%) + End-of-Term Examination (80%) = Final (100%)
          </p>
        </div>
      </div>

      {/* Selector Container: Academic Year & Term are FIXED to the active period, no Exam Sessions! */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          {/* Class Form */}
          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider text-[11px] mb-1.5">
              1. Class Form *
            </label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
            >
              {availableClasses.map(c => (
                <option key={c.id} value={c.name}>{c.name} ({c.level})</option>
              ))}
            </select>
          </div>

          {/* Stream */}
          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider text-[11px] mb-1.5">
              2. Stream
            </label>
            <select
              value={selectedStream}
              onChange={(e) => setSelectedStream(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-semibold"
            >
              {availableStreams.map(st => (
                <option key={st} value={st}>{st === 'All' ? 'All Streams' : `Stream ${st}`}</option>
              ))}
            </select>
          </div>

          {/* Subject */}
          <div>
            <label className="block font-bold text-slate-700 uppercase tracking-wider text-[11px] mb-1.5">
              3. Curriculum Subject *
            </label>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-bold"
            >
              {availableSubjects.length === 0 ? (
                <option value="">No subjects assigned</option>
              ) : (
                availableSubjects.map(sub => (
                  <option key={sub} value={sub}>{sub}</option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Warning if unassigned */}
        {!isAuthorized && (
          <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              Access Restricted: You are not assigned to teach <strong>{selectedSubject}</strong> in <strong>{selectedClass}</strong> for this term. Marks entry is locked.
            </span>
          </div>
        )}

        {/* A-Level Combination Filtering Status Banner */}
        {isSelectedClassALevel && selectedSubject && (
          <div className="mt-3 p-3 bg-purple-50/80 border border-purple-200 rounded-xl text-xs text-purple-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-600 animate-pulse shrink-0"></span>
              <span>
                <strong>A-Level Subject Filtering Active:</strong> Only displaying learners offering <strong>{selectedSubject}</strong> in their combination ({enrolledStudents.length} of {baseStudentsInClass.length} candidates in {selectedClass}{selectedStream !== 'All' ? ` • Stream ${selectedStream}` : ''}).
              </span>
            </div>
            {baseStudentsInClass.length > enrolledStudents.length && (
              <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2.5 py-0.5 rounded-full border border-purple-200 shrink-0 self-start sm:self-auto">
                {baseStudentsInClass.length - enrolledStudents.length} non-offering candidates filtered out
              </span>
            )}
          </div>
        )}
      </div>

      {/* Main Sub-tabs: Continuous Assessment (20%) vs End-of-Term Examination (80%) */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setAssessmentTab('ca')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            assessmentTab === 'ca'
              ? 'bg-blue-900 text-white shadow-xs'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Continuous Assessment (CA) — Contributes 20%</span>
          {matchingCAs.length > 0 && (
            <span className={`px-2 py-0.5 rounded-full text-[10px] ${assessmentTab === 'ca' ? 'bg-blue-800 text-white' : 'bg-slate-100 text-slate-700'}`}>
              {matchingCAs.length} Task(s)
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setAssessmentTab('exam')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            assessmentTab === 'exam'
              ? 'bg-blue-900 text-white shadow-xs'
              : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <PenLine className="w-4 h-4" />
          <span>End-of-Term Examination — Contributes 80% (0–80 Marks)</span>
        </button>
      </div>

      {/* ===================== TAB 1: CONTINUOUS ASSESSMENT (CA 20%) ===================== */}
      {assessmentTab === 'ca' && (
        <div className="space-y-5">
          {/* CA Overview Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-blue-100 text-blue-900">
                  <Calculator className="w-4 h-4" />
                </span>
                <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                  Continuous Assessment Hub ({matchingCAs.length} Tasks Recorded)
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Enter multiple CAs (e.g. CA 1, CA 2, CA 3). The system combines them using the configured <strong>{db.academicConfig.caCalculationMethod}</strong> method and automatically scales them to <strong>20 marks</strong>.
              </p>
            </div>

            {isAuthorized && selectedClass && selectedSubject && (
              <button
                type="button"
                onClick={handleOpenAddCa}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>+ Add Continuous Assessment</span>
              </button>
            )}
          </div>

          {matchingCAs.length === 0 ? (
            <EmptyState
              icon={Sliders}
              title="No Continuous Assessments Have Been Entered"
              description={`There are no Continuous Assessment entries for ${selectedClass} ${selectedSubject} in ${activeYear} ${activeTerm}. Teachers may add multiple CAs (CA 1, CA 2, CA 3...) throughout the term.`}
              actionText={isAuthorized ? 'Add First Continuous Assessment' : undefined}
              onAction={handleOpenAddCa}
            />
          ) : (
            <div className="space-y-4">
              {/* Task Tabs Pill Selector */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-1 shrink-0">
                  Select CA:
                </span>
                {matchingCAs.map((ca, idx) => (
                  <button
                    key={ca.id}
                    type="button"
                    onClick={() => setActiveCaId(ca.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeCaId === ca.id
                        ? 'bg-blue-900 text-white shadow-xs'
                        : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    <span>{ca.title}</span>
                    <span className="text-[10px] opacity-80">(/{ca.maxMark})</span>
                  </button>
                ))}
              </div>

              {/* Active CA Entry Card */}
              {selectedCa && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                  {/* Task Metadata & Action Bar */}
                  <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-extrabold text-sm text-slate-900">{selectedCa.title}</h3>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-900">
                          Max Mark: /{selectedCa.maxMark}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Category: {selectedCa.category} • Date: {selectedCa.date} • {Object.keys(selectedCa.scores || {}).length} of {enrolledStudents.length} Graded
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => downloadCaExcelTemplate(enrolledStudents, selectedCa.title, selectedCa.maxMark, selectedSubject, selectedClass, selectedStream)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer shadow-2xs"
                      >
                        <Download className="w-3.5 h-3.5 text-blue-700" />
                        <span>Export Excel (.xlsx)</span>
                      </button>

                      {isAuthorized && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setExcelError(null);
                              setIsExcelCaModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer shadow-2xs"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Import Scores (.xlsx)</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEditCa(selectedCa)}
                            className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-slate-200 rounded-lg cursor-pointer"
                            title="Edit Task Details"
                          >
                            <Edit className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteCa(selectedCa)}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-slate-200 rounded-lg cursor-pointer"
                            title="Delete Task"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={handleSaveActiveCaScores}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>Save CA Marks</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* CA Grading Table */}
                  {enrolledStudents.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      <PenLine className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                      <p className="font-bold text-slate-800 text-sm">
                        {isSelectedClassALevel
                          ? `No Candidates in ${selectedClass} Offer ${selectedSubject}`
                          : 'No Learners Enrolled'}
                      </p>
                      <p className="text-slate-500 mt-1 max-w-md mx-auto">
                        {isSelectedClassALevel
                          ? `None of the candidates in ${selectedClass} (${selectedStream === 'All' ? 'All Streams' : `Stream ${selectedStream}`}) are assigned an A-Level combination containing ${selectedSubject}. Only learners offering ${selectedSubject} appear on this marks entry sheet.`
                          : `There are currently no active students in ${selectedClass} ${selectedStream}.`}
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                            <th className="py-2.5 px-3 w-12 text-center">#</th>
                            <th className="py-2.5 px-3">Admission</th>
                            <th className="py-2.5 px-4">Student Full Name</th>
                            <th className="py-2.5 px-3 text-center">
                              Score (/{selectedCa.maxMark})
                            </th>
                            <th className="py-2.5 px-3 text-center">Percentage</th>
                            <th className="py-2.5 px-4 text-center bg-blue-50 text-blue-950 font-bold">
                              Combined CA Contribution (/20)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {enrolledStudents.map((st, idx) => {
                            const valStr = draftCaScores[st.id] !== undefined ? draftCaScores[st.id] : '';
                            const num = Number(valStr);
                            const hasScore = valStr !== '' && !isNaN(num);
                            const pct = hasScore && selectedCa.maxMark > 0 ? Math.round((num / selectedCa.maxMark) * 1000) / 10 : 0;

                            // Compute overall CA contribution out of 20
                            const overallCa = calculateCaContribution(
                              st.id,
                              matchingCAs,
                              db.academicConfig.caCalculationMethod,
                              db.academicConfig.bestNCount
                            );

                            return (
                              <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                                <td className="py-2 px-3 text-center text-slate-400 font-mono text-[11px]">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-3 font-mono font-bold text-slate-800">
                                  {st.admission}
                                </td>
                                <td className="py-2 px-4 font-semibold text-slate-900">
                                  <div className="flex items-center gap-2">
                                    <span>{st.name}</span>
                                    {isSelectedClassALevel && (
                                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-50 text-purple-800 border border-purple-200">
                                        {st.combinationCode || 'No Comb.'}
                                      </span>
                                    )}
                                  </div>
                                </td>
                              <td className="py-1.5 px-3 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={selectedCa.maxMark}
                                  step="any"
                                  disabled={!isAuthorized}
                                  placeholder={`0 - ${selectedCa.maxMark}`}
                                  value={valStr}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    setDraftCaScores(prev => ({ ...prev, [st.id]: v }));
                                  }}
                                  className="w-24 py-1 px-2 text-center font-mono font-bold text-xs bg-slate-50 border border-slate-300 rounded-lg focus:border-blue-600 focus:bg-white outline-hidden disabled:opacity-50"
                                />
                              </td>
                              <td className="py-2 px-3 text-center text-slate-600 font-medium">
                                {hasScore ? `${pct}%` : '—'}
                              </td>
                              <td className="py-2 px-4 text-center bg-blue-50/40">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-blue-100 text-blue-900 font-black text-xs font-mono">
                                  {overallCa.caContribution.toFixed(1)} / 20
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  )}

                  {/* Bottom Save Bar */}
                  {isAuthorized && (
                    <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                      <span className="text-[11px] text-slate-500">
                        All scores automatically save into student term assessment records.
                      </span>
                      <button
                        type="button"
                        onClick={handleSaveActiveCaScores}
                        className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl font-bold text-xs shadow-xs transition-colors cursor-pointer"
                      >
                        Save Continuous Assessment Marks
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================== TAB 2: END-OF-TERM EXAMINATION (80% / STRICTLY 0 TO 80) ===================== */}
      {assessmentTab === 'exam' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800">
                  <PenLine className="w-4 h-4" />
                </span>
                <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                  End-of-Term Examination (80% Component)
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Enter Terminal Examination marks <strong>strictly out of 80</strong> (0–80). The system automatically combines CA Contribution (/20) + Examination (/80) = Final Subject Result (/100).
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => downloadEndOfTermExcelTemplate(enrolledStudents, selectedSubject, selectedClass, selectedStream)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer shadow-2xs"
              >
                <Download className="w-3.5 h-3.5 text-blue-700" />
                <span>Export Template (.xlsx)</span>
              </button>

              {isAuthorized && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setExcelError(null);
                      setIsExcelExamModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer shadow-2xs"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Import Exam (.xlsx)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveAllExamMarks}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save All Exam Marks</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {enrolledStudents.length === 0 ? (
            <EmptyState
              icon={PenLine}
              title={
                isSelectedClassALevel
                  ? `No Candidates in ${selectedClass} Offer ${selectedSubject}`
                  : 'No Learners Enrolled in this Class & Stream'
              }
              description={
                isSelectedClassALevel
                  ? `None of the active candidates in ${selectedClass} (${selectedStream === 'All' ? 'All Streams' : `Stream ${selectedStream}`}) are assigned an A-Level combination containing ${selectedSubject}. Only candidates offering ${selectedSubject} appear on this marks entry sheet.`
                  : `There are currently no active students in ${selectedClass} ${selectedStream}.`
              }
            />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 text-[11px] font-bold uppercase tracking-wider">
                      <th className="py-3 px-3 w-12 text-center">#</th>
                      <th className="py-3 px-3">Admission</th>
                      <th className="py-3 px-4">Learner Name</th>
                      <th className="py-3 px-3 text-center">Marks Saved Status</th>
                      <th className="py-3 px-3 text-center bg-blue-50 text-blue-950 font-bold">
                        CA Contribution (/20)
                      </th>
                      <th className="py-3 px-3 text-center bg-emerald-50 text-emerald-950 font-bold">
                        End-of-Term Exam (/80) *
                      </th>
                      <th className="py-3 px-3 text-center font-black">
                        Final Score (/100)
                      </th>
                      <th className="py-3 px-3 text-center">Grade</th>
                      {isClassALevel(selectedClass) && (
                        <th className="py-3 px-3 text-center">Points</th>
                      )}
                      <th className="py-3 px-3">Remark</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enrolledStudents.map((st, idx) => {
                      const isALevel = isClassALevel(selectedClass);
                      const curSubObj = db.subjects.find(s => s.name.toLowerCase() === selectedSubject.toLowerCase());
                      const subType = curSubObj?.type || 'General';

                      const caRes = calculateCaContribution(
                        st.id,
                        matchingCAs,
                        db.academicConfig.caCalculationMethod,
                        db.academicConfig.bestNCount
                      );
                      const existingRecord = db.endOfTermMarks.find(
                        m =>
                          m.academicYear === activeYear &&
                          m.term === activeTerm &&
                          m.className === selectedClass &&
                          m.subject.toLowerCase() === selectedSubject.toLowerCase() &&
                          m.studentId === st.id
                      );
                      const hasSavedExam = existingRecord !== undefined && existingRecord.score !== null && existingRecord.score !== undefined;
                      const valStr = draftExamScores[st.id] !== undefined ? draftExamScores[st.id] : '';
                      const isDraftFilled = valStr !== '' && !isNaN(Number(valStr));
                      const examScore = isDraftFilled ? Number(valStr) : null;

                      let finalMark: number | null = null;
                      if (caRes.caRawScores.length > 0 && examScore !== null) {
                        finalMark = Math.min(100, Math.round((caRes.caContribution + examScore) * 10) / 10);
                      } else if (examScore !== null) {
                        finalMark = Math.min(100, Math.round(((examScore / 80) * 100) * 10) / 10);
                      } else if (caRes.caRawScores.length > 0) {
                        finalMark = Math.min(100, Math.round(((caRes.caContribution / 20) * 100) * 10) / 10);
                      }

                      const gradeInfo = finalMark !== null ? calculateGrade(finalMark, isALevel, subType) : null;

                      return (
                        <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2 px-3 text-center text-slate-400 font-mono text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-slate-800">
                            {st.admission}
                          </td>
                          <td className="py-2 px-4 font-semibold text-slate-900">
                            <div className="flex items-center gap-2">
                              <span>{st.name}</span>
                              {isSelectedClassALevel && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-50 text-purple-800 border border-purple-200">
                                  {st.combinationCode || 'No Comb.'}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-center">
                            {hasSavedExam ? (
                              <span className="inline-flex items-center gap-1 text-emerald-800 font-bold text-[10px] bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Saved ({existingRecord.score}/80)</span>
                              </span>
                            ) : isDraftFilled ? (
                              <span className="inline-flex items-center gap-1 text-amber-800 font-bold text-[10px] bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                                <Clock className="w-3 h-3 text-amber-600" />
                                <span>Unsaved Draft</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-slate-500 font-medium text-[10px] bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                                <span>Pending Entry</span>
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center bg-blue-50/40">
                            <span className="font-mono font-bold text-blue-900">
                              {caRes.caRawScores.length > 0 ? caRes.caContribution.toFixed(1) : '—'}
                            </span>
                          </td>
                          <td className="py-1.5 px-3 text-center bg-emerald-50/40">
                            <input
                              type="number"
                              min={0}
                              max={80}
                              disabled={!isAuthorized}
                              value={valStr}
                              onChange={(e) => handleExamScoreChange(st.id, e.target.value)}
                              placeholder="0 - 80"
                              className="w-24 py-1.5 px-2 text-center font-mono font-bold text-xs bg-white border border-slate-300 rounded-lg focus:border-blue-600 outline-hidden disabled:opacity-50 mx-auto"
                            />
                          </td>
                          <td className="py-2 px-3 text-center font-mono font-black text-sm text-slate-900">
                            {finalMark !== null ? finalMark : '—'}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {gradeInfo ? (
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                gradeInfo.grade === 'A' ? 'bg-emerald-100 text-emerald-800' :
                                gradeInfo.grade === 'B' ? 'bg-blue-100 text-blue-800' :
                                gradeInfo.grade === 'C' ? 'bg-cyan-100 text-cyan-800' :
                                gradeInfo.grade === 'D' ? 'bg-amber-100 text-amber-800' :
                                'bg-orange-100 text-orange-800'
                              }`}>
                                {gradeInfo.grade}
                              </span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          {isALevel && (
                            <td className="py-2 px-3 text-center font-mono font-bold text-purple-900">
                              {gradeInfo?.points !== undefined ? gradeInfo.points : '—'}
                            </td>
                          )}
                          <td className="py-2 px-3 text-slate-600 text-[11px]">
                            {gradeInfo?.remark || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {isAuthorized && (
                <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">
                    Marks must be 0–80. Final subject results and rank standings update immediately.
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveAllExamMarks}
                    className="px-5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl font-bold text-xs shadow-xs transition-colors cursor-pointer"
                  >
                    Save End-of-Term Examination Marks
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit CA Modal */}
      {isCaModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-400" />
                <span>{editingCa ? 'Edit Continuous Assessment' : 'Add Continuous Assessment Task'}</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsCaModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCaSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Assessment Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CA 1: Topic Test, CA 2: AoI Practical"
                  value={caForm.title}
                  onChange={(e) => setCaForm({ ...caForm, title: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Assessment Type</label>
                  <select
                    value={caForm.category}
                    onChange={(e) => setCaForm({ ...caForm, category: e.target.value as ContinuousAssessment['category'] })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="Test">Topic Test</option>
                    <option value="AoI">Activity of Integration (AoI)</option>
                    <option value="Practical">Lab Practical</option>
                    <option value="Project">Project / Fieldwork</option>
                    <option value="Assignment">Assignment</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Maximum Mark *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={200}
                    value={caForm.maxMark}
                    onChange={(e) => setCaForm({ ...caForm, maxMark: Number(e.target.value) || 100 })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">e.g. 100, 50, 30, 20</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Weight Factor</label>
                  <input
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={caForm.weight}
                    onChange={(e) => setCaForm({ ...caForm, weight: Number(e.target.value) || 1 })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Default 1 (equal weighting)</span>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Date Administered</label>
                  <input
                    type="date"
                    value={caForm.date}
                    onChange={(e) => setCaForm({ ...caForm, date: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCaModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                >
                  {editingCa ? 'Save Changes' : 'Create CA Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Excel Upload Modal for CA */}
      {isExcelCaModalOpen && selectedCa && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Upload CA Scores from Excel (.xlsx)</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsExcelCaModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-600">
                Upload the completed Excel spreadsheet for <strong>{selectedCa.title}</strong> (Maximum score: {selectedCa.maxMark}).
              </p>

              <div className="p-4 border-2 border-dashed border-slate-300 rounded-xl text-center space-y-2 bg-slate-50">
                <FileSpreadsheet className="w-8 h-8 text-emerald-700 mx-auto" />
                <input
                  type="file"
                  ref={excelCaInputRef}
                  onChange={handleUploadCaExcel}
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => excelCaInputRef.current?.click()}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold cursor-pointer"
                >
                  Select .xlsx File
                </button>
              </div>

              {excelError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-[11px]">
                  {excelError}
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsExcelCaModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Excel Upload Modal for End of Term Exam */}
      {isExcelExamModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Upload End-of-Term Marks from Excel (.xlsx)</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsExcelExamModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-600">
                Upload Terminal Exam spreadsheet for <strong>{selectedClass} {selectedSubject}</strong>. Marks will be validated between 0 and 80.
              </p>

              <div className="p-4 border-2 border-dashed border-slate-300 rounded-xl text-center space-y-2 bg-slate-50">
                <FileSpreadsheet className="w-8 h-8 text-emerald-700 mx-auto" />
                <input
                  type="file"
                  ref={excelExamInputRef}
                  onChange={handleUploadExamExcel}
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => excelExamInputRef.current?.click()}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold cursor-pointer"
                >
                  Select .xlsx File
                </button>
              </div>

              {excelError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-[11px]">
                  {excelError}
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsExcelExamModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
