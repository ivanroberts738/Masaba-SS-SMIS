import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  Calculator,
  Download,
  Search,
  Filter,
  Trophy,
  ArrowUpDown,
  BookOpen,
  Award,
  Layers,
} from 'lucide-react';
import { exportBroadsheetToExcel } from '../utils/excelUtils';
import { EmptyState } from '../components/EmptyState';
import { isClassALevel } from '../data/initialData';

interface ResultsViewProps {
  initialFilter?: {
    className?: string;
    stream?: string;
  } | null;
  onNavigateToReport?: (studentId: string) => void;
}

export const ResultsView: React.FC<ResultsViewProps> = ({ initialFilter, onNavigateToReport }) => {
  const { db, currentUser, currentTeacher, getClassResults } = useApp();
  const isTeacher = currentUser?.role === 'Teacher';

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

  const availableClasses = useMemo(() => {
    if (teacherAssignments) {
      const clsNames = [...new Set(teacherAssignments.map(a => a.className))];
      return db.classes.filter(c => clsNames.includes(c.name));
    }
    return db.classes;
  }, [teacherAssignments, db.classes]);

  const [selectedClass, setSelectedClass] = useState<string>(
    initialFilter?.className || availableClasses[0]?.name || ''
  );
  const [selectedStream, setSelectedStream] = useState<string>(initialFilter?.stream || 'All');
  const [search, setSearch] = useState('');

  const availableStreams = useMemo(() => {
    if (!selectedClass) return ['All'];
    const curCls = db.classes.find(c => c.name === selectedClass);
    return ['All', ...(curCls?.streams || ['North', 'South', 'East'])];
  }, [selectedClass, db.classes]);

  // Dynamically calculated results on the fly (Zero manual "Process Results" required!)
  const classResults = useMemo(() => {
    if (!selectedClass) return [];
    return getClassResults(
      selectedClass,
      selectedStream,
      activeYear,
      activeTerm
    );
  }, [getClassResults, selectedClass, selectedStream, activeYear, activeTerm]);

  // Subjects applicable for this class
  const classSubjects = useMemo(() => {
    if (!selectedClass) return [];
    const clsObj = db.classes.find(c => c.name === selectedClass);
    const allSubs = db.subjects.filter(s => !clsObj || s.level === clsObj.level);

    if (isTeacher && teacherAssignments) {
      const teacherSubs = teacherAssignments
        .filter(a => a.className === selectedClass)
        .map(a => a.subject.toLowerCase());
      return allSubs.filter(s => teacherSubs.includes(s.name.toLowerCase()));
    }
    return allSubs;
  }, [selectedClass, db.classes, db.subjects, isTeacher, teacherAssignments]);

  const filteredResults = useMemo(() => {
    if (!search.trim()) return classResults;
    const q = search.trim().toLowerCase();
    return classResults.filter(
      r => r.student.name.toLowerCase().includes(q) || r.student.admission.toLowerCase().includes(q)
    );
  }, [classResults, search]);

  const handleExportExcel = () => {
    if (classResults.length === 0) return;
    exportBroadsheetToExcel(
      classResults,
      classSubjects.map(s => s.name),
      selectedClass,
      activeYear,
      activeTerm
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Class Broadsheet & Performance Standings
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 uppercase tracking-wide">
              Live Dynamic Calculation
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Academic Year {activeYear} • {activeTerm} • Continuous Assessment (20%) + End-of-Term Examination (80%)
          </p>
        </div>

        {classResults.length > 0 && (
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export Broadsheet (.xlsx)</span>
          </button>
        )}
      </div>

      {/* Class & Stream Selectors */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
            Class Form
          </label>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-900"
          >
            {availableClasses.map(c => (
              <option key={c.id} value={c.name}>{c.name} ({c.level})</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
            Stream Filter
          </label>
          <select
            value={selectedStream}
            onChange={(e) => setSelectedStream(e.target.value)}
            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
          >
            {availableStreams.map(st => (
              <option key={st} value={st}>{st === 'All' ? 'All Streams' : `Stream ${st}`}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
            Filter Learner
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or admission..."
              className="w-full pl-8 pr-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
            />
          </div>
        </div>
      </div>

      {/* Results Table or Empty State */}
      {classResults.length === 0 ? (
        <EmptyState
          icon={Calculator}
          title="No Results or Learners Available for this Class"
          description={`No active learners found in ${selectedClass} or no marks have been recorded for ${activeYear} ${activeTerm}.`}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden text-xs">
          <div className="p-3 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span className="font-bold text-xs">
                {selectedClass} Broadsheet • {selectedStream === 'All' ? 'All Streams' : `Stream ${selectedStream}`} ({classResults.length} Candidates)
              </span>
            </div>
            <span className="text-[11px] text-slate-300">
              Rankings computed automatically by Total Score & Points
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-2.5 px-3 w-12 text-center sticky left-0 bg-slate-100 z-10">Class Rank</th>
                  <th className="py-2.5 px-2 text-center">Stream Rank</th>
                  <th className="py-2.5 px-3 sticky left-12 bg-slate-100 z-10">Admission</th>
                  <th className="py-2.5 px-3 min-w-[140px] sticky left-28 bg-slate-100 z-10">Learner Name</th>
                  <th className="py-2.5 px-2 text-center">Stream</th>
                  {isClassALevel(selectedClass) && (
                    <th className="py-2.5 px-2 text-center bg-purple-50 text-purple-950 font-bold">
                      Combination
                    </th>
                  )}
                  <th className="py-2.5 px-2 text-center bg-emerald-50 text-emerald-950 font-bold">
                    Marks Saved
                  </th>

                  {/* Subject Columns */}
                  {classSubjects.map(sub => (
                    <th key={sub.id} className="py-2.5 px-2 text-center min-w-[70px] border-l border-slate-200">
                      <span className="block truncate font-bold text-blue-950" title={sub.name}>
                        {sub.code || sub.name.substring(0, 4)}
                      </span>
                      <span className="text-[9px] text-slate-400 font-normal">Final /100</span>
                    </th>
                  ))}

                  {isClassALevel(selectedClass) && (
                    <th className="py-2.5 px-3 text-center border-l-2 border-slate-300 bg-purple-50 text-purple-950 font-black">
                      Points
                    </th>
                  )}
                  <th className={`py-2.5 px-3 text-center ${!isClassALevel(selectedClass) ? 'border-l-2 border-slate-300' : ''} bg-blue-50 text-blue-950 font-black`}>
                    Average
                  </th>
                  <th className="py-2.5 px-3 text-center bg-purple-50 text-purple-950 font-black">
                    Division
                  </th>
                  {onNavigateToReport && (
                    <th className="py-2.5 px-3 text-right">Report</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[11px]">
                {filteredResults.map(res => {
                  const isALevel = isClassALevel(selectedClass);

                  return (
                    <tr key={res.student.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2 px-3 text-center font-bold font-mono text-slate-800 sticky left-0 bg-white">
                        {res.position !== '—' ? `#${res.position}` : <span className="text-slate-400 font-normal">—</span>}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-slate-600 font-semibold">
                        {res.streamPosition !== '—' ? `#${res.streamPosition}` : <span className="text-slate-400 font-normal">—</span>}
                      </td>
                      <td className="py-2 px-3 font-mono font-semibold text-slate-700 sticky left-12 bg-white">
                        {res.student.admission}
                      </td>
                      <td className="py-2 px-3 font-bold text-slate-900 truncate max-w-[160px] sticky left-28 bg-white">
                        {res.student.name}
                      </td>
                      <td className="py-2 px-2 text-center text-slate-500 font-medium">
                        {res.stream}
                      </td>
                      {isALevel && (
                        <td className="py-2 px-2 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-50 text-purple-800 border border-purple-200">
                            {res.combinationCode || res.student.combinationCode || '—'}
                          </span>
                        </td>
                      )}
                      <td className="py-2 px-2 text-center font-mono">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          res.savedSubjectsCount === classSubjects.length && classSubjects.length > 0
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : res.savedSubjectsCount > 0
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}>
                          {res.savedSubjectsCount} / {classSubjects.length}
                        </span>
                      </td>

                      {/* Subject final marks */}
                      {classSubjects.map(sub => {
                        const match = res.subjectResults.find(s => s.subject.toLowerCase() === sub.name.toLowerCase());
                        return (
                          <td key={sub.id} className="py-2 px-2 text-center border-l border-slate-100 font-mono">
                            {match ? (
                              <div>
                                <span className="font-bold text-slate-900 block">{match.finalMark}</span>
                                <span className="text-[9px] font-semibold text-slate-400">{match.grade}</span>
                              </div>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        );
                      })}

                      {isALevel && (
                        <td className="py-2 px-3 text-center font-mono font-bold text-purple-900 bg-purple-50/50 border-l-2 border-slate-300">
                          {res.totalPoints !== undefined ? res.totalPoints : '—'}
                        </td>
                      )}
                      <td className={`py-2 px-3 text-center font-mono font-bold text-blue-900 bg-blue-50/50 ${!isALevel ? 'border-l-2 border-slate-300' : ''}`}>
                        {res.hasMarksRecorded ? `${res.overallAverage.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-2 px-3 text-center bg-purple-50/50">
                        <span className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${
                          res.division === 'Division I' ? 'bg-purple-100 text-purple-900' :
                          res.division === 'Division II' ? 'bg-blue-100 text-blue-900' :
                          res.division === 'Division III' ? 'bg-amber-100 text-amber-900' :
                          res.division === 'Division IV' ? 'bg-orange-100 text-orange-900' :
                          'bg-slate-100 text-slate-700'
                        }`}>
                          {res.division}
                        </span>
                      </td>
                      {onNavigateToReport && (
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => onNavigateToReport(res.student.id)}
                            className="text-[11px] font-bold text-blue-900 hover:underline cursor-pointer"
                          >
                            View Report &rarr;
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
