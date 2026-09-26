import React, { useState, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { School, Plus, Layers, Users, X, Edit, Trash2, Sparkles, Download, Upload } from 'lucide-react';
import { SchoolClass } from '../types';
import { EmptyState } from '../components/EmptyState';
import {
  downloadClassExcelTemplate,
  exportClassesToExcel,
  parseClassesExcel,
} from '../utils/excelUtils';

export const ClassesView: React.FC = () => {
  const { db, can, addClass, updateClass, deleteClass, bulkAddClasses, seedStandardClasses, showToast } = useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
  const [selectedClassForRoster, setSelectedClassForRoster] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    name: '',
    level: 'O-Level' as 'O-Level' | 'A-Level',
    streamsInput: 'North, South, East',
  });

  const handleOpenAdd = () => {
    setEditingClass(null);
    setFormData({
      name: '',
      level: 'O-Level',
      streamsInput: 'North, South, East',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (cls: SchoolClass) => {
    setEditingClass(cls);
    setFormData({
      name: cls.name,
      level: cls.level,
      streamsInput: cls.streams.join(', '),
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const streams = formData.streamsInput
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    if (editingClass) {
      updateClass(editingClass.id, {
        name: formData.name.trim(),
        level: formData.level,
        streams: streams.length ? streams : ['General'],
      });
    } else {
      addClass({
        name: formData.name.trim(),
        level: formData.level,
        streams: streams.length ? streams : ['General'],
      });
    }
    setIsModalOpen(false);
  };

  const handleDelete = (id: string, name: string) => {
    if (window.confirm(`Delete class "${name}"? This will not delete historical student marks.`)) {
      deleteClass(id);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const existingNames = new Set(db.classes.map(c => c.name.toLowerCase()));
      const result = await parseClassesExcel(file, existingNames);

      if (result.errors.length > 0 && result.valid.length === 0) {
        alert('Excel Import Failed:\n\n• ' + result.errors.slice(0, 10).join('\n• '));
        return;
      }

      if (result.valid.length > 0) {
        bulkAddClasses(result.valid);
        if (result.errors.length > 0) {
          alert(`Imported ${result.valid.length} classes with ${result.errors.length} skipped row(s):\n\n• ` + result.errors.slice(0, 5).join('\n• '));
        }
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to parse Excel file', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Class Forms & Stream Organization
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Configure academic grade levels, streams, and class roster memberships
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".xlsx,.xls"
            className="hidden"
          />

          {db.classes.length > 0 && (
            <button
              type="button"
              onClick={() => exportClassesToExcel(db.classes)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>Export (.xlsx)</span>
            </button>
          )}

          {can('classes', 'create') && (
            <>
              <button
                type="button"
                onClick={downloadClassExcelTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                <span>Excel Template</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-600" />
                <span>Import Excel</span>
              </button>

              {db.classes.length === 0 && (
                <button
                  type="button"
                  onClick={seedStandardClasses}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  <span>Quick Setup: Standard S.1 - S.6</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleOpenAdd}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Configure Class</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Grid of Class Cards or Empty State */}
      {db.classes.length === 0 ? (
        <EmptyState
          icon={School}
          title="No Classes Have Been Configured"
          description="Create your school classes (e.g. S.1, S.2, S.3, S.4, S.5, S.6) and their streams (e.g. North, South, East, Stream A, etc.)."
          actionText={can('classes', 'create') ? 'Configure First Class' : undefined}
          onAction={handleOpenAdd}
          secondaryActionText={can('classes', 'create') ? 'Initialize Standard Classes (S.1 - S.6)' : undefined}
          onSecondaryAction={seedStandardClasses}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {db.classes.map(cls => {
            const studentsInClass = db.students.filter(s => s.className === cls.name && s.status === 'Active');

            return (
              <div
                key={cls.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-2xl font-black text-slate-900 tracking-tight">{cls.name}</span>
                      <span className="ml-2 text-xs px-2 py-0.5 rounded-full font-bold bg-blue-100 text-blue-900">
                        {cls.level}
                      </span>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
                      <School className="w-5 h-5 text-slate-700" />
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>Streams: <strong className="text-slate-800">{cls.streams.join(', ')}</strong></span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>Enrolled Learners: <strong className="text-slate-800">{studentsInClass.length}</strong></span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setSelectedClassForRoster(cls.name)}
                    className="text-xs font-bold text-blue-900 hover:underline cursor-pointer"
                  >
                    View Roster ({studentsInClass.length}) &rarr;
                  </button>

                  <div className="flex items-center gap-1">
                    {can('classes', 'edit') && (
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(cls)}
                        className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                        title="Edit Class"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                    )}
                    {can('classes', 'delete') && (
                      <button
                        type="button"
                        onClick={() => handleDelete(cls.id, cls.name)}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                        title="Delete Class"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Class Roster Modal */}
      {selectedClassForRoster && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold">Class Enrollment Roll: {selectedClassForRoster}</h2>
                <p className="text-[11px] text-blue-200">
                  {db.students.filter(s => s.className === selectedClassForRoster && s.status === 'Active').length} active learner(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedClassForRoster(null)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 text-xs">
              {(() => {
                const roster = db.students.filter(s => s.className === selectedClassForRoster && s.status === 'Active');
                if (roster.length === 0) {
                  return (
                    <div className="py-8 text-center text-slate-500 italic">
                      «No learners are registered in this class.»
                    </div>
                  );
                }
                return (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600 font-bold bg-slate-50 text-[11px]">
                        <th className="py-2.5 px-3">Admission</th>
                        <th className="py-2.5 px-3">Learner Name</th>
                        <th className="py-2.5 px-3">Stream</th>
                        <th className="py-2.5 px-3">Gender</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {roster.map(st => (
                        <tr key={st.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono font-bold text-slate-800">{st.admission}</td>
                          <td className="py-2 px-3 font-semibold text-slate-900">{st.name}</td>
                          <td className="py-2 px-3 text-slate-600">{st.stream}</td>
                          <td className="py-2 px-3 text-slate-600">{st.gender}</td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              {st.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
              })()}
            </div>

            <div className="p-3 border-t border-slate-100 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedClassForRoster(null)}
                className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <School className="w-4 h-4 text-amber-400" />
                <span>{editingClass ? 'Edit Class Configuration' : 'Configure Class Form'}</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Class Form Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. S.1, S.2, Year 7"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Academic Level *</label>
                <select
                  value={formData.level}
                  onChange={(e) => setFormData({ ...formData, level: e.target.value as 'O-Level' | 'A-Level' })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                >
                  <option value="O-Level">O-Level (Lower Secondary)</option>
                  <option value="A-Level">A-Level (Upper Secondary)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Streams (Comma-separated) *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. North, South, East or Stream A, Stream B"
                  value={formData.streamsInput}
                  onChange={(e) => setFormData({ ...formData, streamsInput: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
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
                  {editingClass ? 'Save Changes' : 'Create Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
