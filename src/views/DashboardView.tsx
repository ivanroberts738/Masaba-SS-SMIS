import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserProfileModal } from '../components/UserProfileModal';
import {
  GraduationCap,
  Users,
  School,
  BookOpen,
  Calendar,
  PenLine,
  Calculator,
  Award,
  ArrowRight,
  TrendingUp,
  Layers,
  KeyRound,
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState';

interface DashboardViewProps {
  onNavigate: (page: string, filter?: Record<string, any>) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { db, currentUser, currentTeacher, can } = useApp();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const isTeacher = currentUser?.role === 'Teacher';

  // Teacher-specific data (strictly restricted to assigned classes and subjects in the active period)
  const teacherAssignments = React.useMemo(() => {
    if (!currentTeacher) return [];
    return db.assignments.filter(
      a =>
        a.teacherId === currentTeacher.id &&
        a.academicYear === db.academicConfig.activeYear &&
        a.term === db.academicConfig.activeTerm &&
        a.status === 'Active'
    );
  }, [currentTeacher, db.assignments, db.academicConfig.activeYear, db.academicConfig.activeTerm]);

  const assignedClasses = [...new Set(teacherAssignments.map(a => a.className))];
  const assignedSubjects = [...new Set(teacherAssignments.map(a => a.subject))];

  // Learners in teacher's assigned classes & streams
  const teacherLearners = React.useMemo(() => {
    if (!isTeacher) return [];
    return db.students.filter(s => {
      if (s.status !== 'Active') return false;
      return teacherAssignments.some(
        a => a.className === s.className && (a.stream === 'All' || a.stream === s.stream)
      );
    });
  }, [isTeacher, db.students, teacherAssignments]);

  // CAs and exam marks recorded by this teacher
  const teacherCAs = React.useMemo(() => {
    if (!isTeacher) return [];
    return db.continuousAssessments.filter(
      ca =>
        ca.academicYear === db.academicConfig.activeYear &&
        ca.term === db.academicConfig.activeTerm &&
        assignedClasses.includes(ca.className) &&
        assignedSubjects.some(sub => sub.toLowerCase() === ca.subject.toLowerCase())
    );
  }, [isTeacher, db.continuousAssessments, db.academicConfig, assignedClasses, assignedSubjects]);

  // School-wide statistics (for Administrator, DOS, Head Teacher, Examination Officer only)
  const totalActiveStudents = db.students.filter(s => s.status === 'Active').length;
  const totalTeachers = db.teachers.length;
  const totalClasses = db.classes.length;
  const totalSubjects = db.subjects.length;
  const totalCAs = db.continuousAssessments.filter(
    c => c.academicYear === db.academicConfig.activeYear && c.term === db.academicConfig.activeTerm
  ).length;
  const totalExamMarks = db.endOfTermMarks.filter(
    m => m.academicYear === db.academicConfig.activeYear && m.term === db.academicConfig.activeTerm
  ).length;

  return (
    <div className="space-y-6">
      {/* Top Welcome Card with Photo & Profile Access */}
      <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-sm border border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* User Photo Avatar */}
            {currentUser?.photo ? (
              <img
                src={currentUser.photo}
                alt={currentUser.name}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-400 shadow-md shrink-0 bg-white"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-blue-800 text-white font-black text-2xl flex items-center justify-center border-2 border-amber-400/60 shadow-md shrink-0">
                {currentUser?.name?.[0] || 'U'}
              </div>
            )}

            <div>
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-slate-950 uppercase tracking-wide">
                  {currentUser?.role}
                </span>
                <span className="text-xs text-slate-300">
                  Academic Year {db.academicConfig.activeYear} • {db.academicConfig.activeTerm}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                Welcome, {currentUser?.name}
              </h1>
              <p className="text-slate-300 text-xs mt-1 max-w-2xl">
                {isTeacher
                  ? `You have ${teacherAssignments.length} active subject allocation(s) across ${assignedClasses.length} class(es) for ${db.academicConfig.activeTerm}.`
                  : `${db.school.name || 'Masaba Secondary School'} Academic Assessment Portal is active for ${db.academicConfig.activeTerm} ${db.academicConfig.activeYear}.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 border border-slate-700 cursor-pointer"
              title="My Profile & Change Password"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-300" />
              <span>Change Password</span>
            </button>
            {can('marks', 'create') && (
              <button
                type="button"
                onClick={() => onNavigate('marks')}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>Enter Marks</span>
              </button>
            )}
            {can('results', 'view') && (
              <button
                type="button"
                onClick={() => onNavigate('results')}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>{isTeacher ? 'My Subject Results' : 'Class Broadsheets'}</span>
              </button>
            )}
            {can('reportcards', 'view') && (
              <button
                type="button"
                onClick={() => onNavigate('reportcards')}
                className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5 border border-white/20 cursor-pointer"
              >
                <Award className="w-3.5 h-3.5 text-amber-300" />
                <span>Report Cards</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dynamic Summary Cards */}
      {isTeacher ? (
        /* TEACHER DASHBOARD: strictly shows only assigned scope, NO school-wide summary! */
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                <span>My Classes</span>
                <School className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">{assignedClasses.length}</p>
              <p className="text-[11px] text-slate-500 mt-1 truncate">
                {assignedClasses.join(', ') || 'No classes assigned'}
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                <span>My Subjects</span>
                <BookOpen className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">{assignedSubjects.length}</p>
              <p className="text-[11px] text-slate-500 mt-1 truncate">
                {assignedSubjects.join(', ') || 'No subjects assigned'}
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                <span>My Learners</span>
                <GraduationCap className="w-4 h-4 text-purple-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">{teacherLearners.length}</p>
              <p className="text-[11px] text-slate-500 mt-1">Across assigned streams</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                <span>My CA Records</span>
                <PenLine className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">{teacherCAs.length}</p>
              <p className="text-[11px] text-slate-500 mt-1">{db.academicConfig.activeTerm} records</p>
            </div>
          </div>

          {/* Teacher's Active Allocations Desk */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                  My Active Teaching Allocations
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Academic Year {db.academicConfig.activeYear} • {db.academicConfig.activeTerm}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('marks')}
                className="text-xs font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 cursor-pointer"
              >
                <span>Enter Marks</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {teacherAssignments.length === 0 ? (
              <EmptyState
                icon={School}
                title="No Teaching Allocations Found"
                description={`You have not yet been assigned to any class or subject for ${db.academicConfig.activeYear} ${db.academicConfig.activeTerm}. Please contact the Director of Studies (DOS) or Administrator.`}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {teacherAssignments.map(a => {
                  const learnersCount = db.students.filter(
                    s => s.status === 'Active' && s.className === a.className && (a.stream === 'All' || s.stream === a.stream)
                  ).length;
                  const casForAllocation = db.continuousAssessments.filter(
                    c =>
                      c.academicYear === a.academicYear &&
                      c.term === a.term &&
                      c.className === a.className &&
                      c.subject.toLowerCase() === a.subject.toLowerCase()
                  ).length;

                  return (
                    <div
                      key={a.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 transition-colors flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <span className="font-mono font-bold text-sm text-blue-950">
                            {a.className} • Stream {a.stream}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Active
                          </span>
                        </div>
                        <h3 className="font-extrabold text-sm text-slate-900">{a.subject}</h3>
                        <p className="text-xs text-slate-500 mt-1">
                          {learnersCount} Enrolled Learners • {casForAllocation} CA Task(s) Recorded
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => onNavigate('marks', { className: a.className, stream: a.stream, subject: a.subject })}
                          className="text-xs font-bold text-blue-900 hover:underline cursor-pointer"
                        >
                          Record Assessment &rarr;
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('results', { className: a.className, stream: a.stream })}
                          className="text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          View Results
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ADMINISTRATOR, DOS, HEAD TEACHER, EXAM OFFICER DASHBOARD */
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                <span>Enrolled Learners</span>
                <GraduationCap className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">{totalActiveStudents}</p>
              <p className="text-[11px] text-slate-500 mt-1">
                {totalActiveStudents === 0 ? 'No learners registered yet' : 'Active students roll'}
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                <span>Teaching Faculty</span>
                <Users className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">{totalTeachers}</p>
              <p className="text-[11px] text-slate-500 mt-1">
                {db.assignments.filter(a => a.status === 'Active').length} active allocations
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                <span>Classes & Streams</span>
                <School className="w-4 h-4 text-purple-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">{totalClasses}</p>
              <p className="text-[11px] text-slate-500 mt-1">
                {totalClasses === 0 ? 'No classes configured' : `${totalSubjects} subjects in curriculum`}
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
                <span>Active Period</span>
                <Calendar className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-black text-slate-900 mt-2">{db.academicConfig.activeTerm}</p>
              <p className="text-[11px] text-slate-500 mt-1">Year {db.academicConfig.activeYear}</p>
            </div>
          </div>

          {/* Assessment Overview Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                  Assessment Architecture Status
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Continuous Assessment contributes 20% • End-of-Term Examination contributes 80% • Final Result = 100%
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-900 border border-blue-200">
                  Method: {db.academicConfig.caCalculationMethod === 'best_n' ? `Best ${db.academicConfig.bestNCount} CAs` : db.academicConfig.caCalculationMethod === 'weighted' ? 'Weighted Average' : 'Average of all CAs'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100">
                <span className="text-[11px] font-bold text-blue-900 uppercase block">Continuous Assessments (CA)</span>
                <p className="text-2xl font-black text-blue-950 mt-1">{totalCAs}</p>
                <p className="text-[11px] text-slate-600 mt-1">Tasks entered for {db.academicConfig.activeTerm} (scaled to 20%)</p>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-100">
                <span className="text-[11px] font-bold text-emerald-900 uppercase block">End-of-Term Marks</span>
                <p className="text-2xl font-black text-emerald-950 mt-1">{totalExamMarks}</p>
                <p className="text-[11px] text-slate-600 mt-1">Exam marks entered out of 80</p>
              </div>

              <div className="p-4 rounded-xl bg-purple-50/60 border border-purple-100">
                <span className="text-[11px] font-bold text-purple-900 uppercase block">Results Processing</span>
                <p className="text-xs font-black text-purple-950 mt-2">100% Automatic</p>
                <p className="text-[11px] text-slate-600 mt-1">No manual calculation step required. Always synchronized.</p>
              </div>
            </div>
          </div>

          {/* Classes Quick View */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                Configured Classes & Enrollment
              </h2>
              {can('classes', 'view') && (
                <button
                  type="button"
                  onClick={() => onNavigate('classes')}
                  className="text-xs font-bold text-blue-700 hover:text-blue-900 flex items-center gap-1 cursor-pointer"
                >
                  <span>Manage Classes</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {db.classes.length === 0 ? (
              <EmptyState
                icon={School}
                title="No Classes Have Been Configured"
                description="Configure your school forms and streams (e.g. S.1 to S.6) or initialize standard classes with one click."
                actionText={can('classes', 'create') ? 'Configure Classes' : undefined}
                onAction={() => onNavigate('classes')}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {db.classes.map(cls => {
                  const studentCount = db.students.filter(s => s.className === cls.name && s.status === 'Active').length;
                  return (
                    <div
                      key={cls.id}
                      onClick={() => onNavigate('results', { className: cls.name })}
                      className="p-3.5 bg-slate-50/80 hover:bg-blue-50/50 border border-slate-200 rounded-xl transition-all cursor-pointer flex items-center justify-between"
                    >
                      <div>
                        <span className="font-extrabold text-sm text-slate-900 block">{cls.name}</span>
                        <span className="text-[11px] text-slate-500">
                          {cls.level} • Streams: {cls.streams.join(', ')}
                        </span>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">
                        {studentCount} learner(s)
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* User Profile & Password Modal */}
      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </div>
  );
};
