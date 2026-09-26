import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { BookMarked, Plus, Trash2, X, CheckCircle2, XCircle } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';

export const AssignmentsView: React.FC = () => {
  const { db, can, addAssignment, deleteAssignment, toggleAssignment } = useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [filterTeacher, setFilterTeacher] = useState('');
  const [filterClass, setFilterClass] = useState('');

  const [formData, setFormData] = useState({
    teacherId: db.teachers[0]?.id || '',
    academicYear: db.academicConfig.activeYear,
    term: db.academicConfig.activeTerm,
    className: db.classes[0]?.name || 'S.1',
    stream: 'All',
    subject: db.subjects[0]?.name || '',
    status: 'Active' as 'Active' | 'Inactive',
  });

  const handleOpenAdd = () => {
    setFormData({
      teacherId: db.teachers[0]?.id || '',
      academicYear: db.academicConfig.activeYear,
      term: db.academicConfig.activeTerm,
      className: db.classes[0]?.name || 'S.1',
      stream: 'All',
      subject: db.subjects[0]?.name || '',
      status: 'Active',
    });
    setIsModalOpen(true);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.teacherId || !formData.className || !formData.subject) {
      return;
    }
    const success = addAssignment(formData);
    if (success) {
      setIsModalOpen(false);
    }
  };

  const filteredAssignments = db.assignments.filter(a => {
    if (filterTeacher && a.teacherId !== filterTeacher) return false;
    if (filterClass && a.className !== filterClass) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Teacher Allocations & Access Authorization
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Define teacher access boundaries by Academic Year, Term, Class, Stream, and Subject
          </p>
        </div>

        {can('assignments', 'create') && (
          <button
            type="button"
            onClick={handleOpenAdd}
            disabled={db.teachers.length === 0 || db.classes.length === 0 || db.subjects.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 disabled:opacity-40 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Teaching Allocation</span>
          </button>
        )}
      </div>

      {/* Enforcement Rule Banner */}
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl text-xs text-blue-950 flex items-start gap-3">
        <BookMarked className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold block text-sm">Security & Access Enforcement Rule:</span>
          <p className="text-blue-900 mt-0.5 leading-relaxed">
            A teacher can <strong>only</strong> see and enter marks for the specific <strong>Class + Stream + Subject</strong> combinations they are assigned to in the active Academic Year & Term. Teachers cannot view or manipulate marks for unallocated subjects.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
            Filter by Teacher
          </label>
          <select
            value={filterTeacher}
            onChange={(e) => setFilterTeacher(e.target.value)}
            className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
          >
            <option value="">All Teaching Staff ({db.teachers.length})</option>
            {db.teachers.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
            Filter by Class
          </label>
          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
          >
            <option value="">All Classes ({db.classes.length})</option>
            {db.classes.map(c => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Table or Empty State */}
      {db.assignments.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title="No Teaching Allocations Have Been Registered"
          description={
            db.teachers.length === 0
              ? 'Please register teachers and configure classes first before allocating workloads.'
              : 'Assign teachers to classes, streams, and subjects for the active academic period.'
          }
          actionText={can('assignments', 'create') && db.teachers.length > 0 ? 'Create Teaching Allocation' : undefined}
          onAction={handleOpenAdd}
        />
      ) : filteredAssignments.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          No allocations found matching the selected filters.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden text-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Assigned Teacher</th>
                  <th className="py-3 px-4">Academic Period</th>
                  <th className="py-3 px-4">Class</th>
                  <th className="py-3 px-4">Stream</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Access Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAssignments.map(assignment => {
                  const teacher = db.teachers.find(t => t.id === assignment.teacherId);
                  const isActive = assignment.status === 'Active';

                  return (
                    <tr key={assignment.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900 block">{teacher?.name || 'Unassigned'}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{teacher?.email || teacher?.phone || ''}</span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700">
                        {assignment.academicYear} • {assignment.term}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">{assignment.className}</td>
                      <td className="py-3 px-4 text-slate-600 font-medium">{assignment.stream}</td>
                      <td className="py-3 px-4 font-bold text-blue-900">{assignment.subject}</td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {isActive ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                          <span>{assignment.status}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {can('assignments', 'edit') && (
                            <button
                              type="button"
                              onClick={() => toggleAssignment(assignment.id)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                            >
                              {isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                          {can('assignments', 'delete') && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm('Delete this teaching allocation?')) {
                                  deleteAssignment(assignment.id);
                                }
                              }}
                              className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                              title="Delete Allocation"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Allocation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <BookMarked className="w-4 h-4 text-amber-400" />
                <span>New Teacher Allocation</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Teacher *</label>
                <select
                  required
                  value={formData.teacherId}
                  onChange={(e) => setFormData({ ...formData, teacherId: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                >
                  <option value="">-- Choose Teacher --</option>
                  {db.teachers.map(t => (
                    <option key={t.id} value={t.id}>{t.name} ({t.email || t.phone})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Academic Year</label>
                  <input
                    type="text"
                    required
                    value={formData.academicYear}
                    onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Term</label>
                  <select
                    value={formData.term}
                    onChange={(e) => setFormData({ ...formData, term: e.target.value as 'Term I' | 'Term II' | 'Term III' })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="Term I">Term I</option>
                    <option value="Term II">Term II</option>
                    <option value="Term III">Term III</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class Form *</label>
                  <select
                    value={formData.className}
                    onChange={(e) => setFormData({ ...formData, className: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    {db.classes.map(c => (
                      <option key={c.id} value={c.name}>{c.name} ({c.level})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Stream *</label>
                  <select
                    value={formData.stream}
                    onChange={(e) => setFormData({ ...formData, stream: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  >
                    <option value="All">All Streams</option>
                    {(() => {
                      const curCls = db.classes.find(c => c.name === formData.className);
                      return (curCls?.streams || ['North', 'South', 'East']).map(st => (
                        <option key={st} value={st}>Stream {st}</option>
                      ));
                    })()}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Curriculum Subject *</label>
                <select
                  required
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-blue-900"
                >
                  <option value="">-- Choose Subject --</option>
                  {db.subjects.map(s => (
                    <option key={s.id} value={s.name}>{s.name} ({s.level} - {s.code})</option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                >
                  Assign Teacher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
