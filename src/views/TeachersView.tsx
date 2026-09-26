import React, { useState, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { Teacher } from '../types';
import {
  Users,
  Plus,
  Edit,
  Trash2,
  FileSpreadsheet,
  Download,
  Upload,
  Camera,
  X,
  BookOpen,
  School,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  downloadTeacherExcelTemplate,
  exportTeachersToExcel,
  parseTeachersExcel,
} from '../utils/excelUtils';
import { compressImage } from '../utils/imageCompressor';
import { EmptyState } from '../components/EmptyState';

export const TeachersView: React.FC = () => {
  const {
    db,
    can,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    bulkAddTeachers,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    initials: '',
    subjectsInput: '',
    status: 'Active' as 'Active' | 'Inactive',
    photo: '',
  });

  const [excelPreview, setExcelPreview] = useState<Array<Omit<Teacher, 'id'>>>([]);
  const [excelErrors, setExcelErrors] = useState<string[]>([]);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const handleOpenAdd = () => {
    setEditingTeacher(null);
    setFormData({
      name: '',
      email: '',
      phone: '',
      initials: '',
      subjectsInput: '',
      status: 'Active',
      photo: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (t: Teacher) => {
    setEditingTeacher(t);
    setFormData({
      name: t.name,
      email: t.email,
      phone: t.phone || '',
      initials: t.initials || '',
      subjectsInput: t.subjects?.join(', ') || '',
      status: t.status || 'Active',
      photo: t.photo || '',
    });
    setIsModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast('Photo must be less than 10MB.', 'warning');
      return;
    }
    try {
      const compressed = await compressImage(file, { maxWidth: 320, maxHeight: 320, quality: 0.8 });
      setFormData(prev => ({ ...prev, photo: compressed }));
    } catch (err) {
      console.warn('Failed to compress teacher photo:', err);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subjects = formData.subjectsInput
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    if (editingTeacher) {
      updateTeacher(editingTeacher.id, {
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        initials: formData.initials.trim().toUpperCase(),
        subjects,
        status: formData.status,
        photo: formData.photo,
      });
    } else {
      addTeacher({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        initials: formData.initials.trim().toUpperCase(),
        subjects,
        status: formData.status,
        photo: formData.photo,
        userId: null,
      });
    }
    setIsModalOpen(false);
  };

  const handleDelete = (id: string, name: string) => {
    if (window.confirm(`Delete teacher "${name}"?`)) {
      deleteTeacher(id);
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setExcelErrors([]);
    setExcelPreview([]);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const existingEmails = new Set(db.teachers.map(t => t.email.toLowerCase().trim()));
      const res = await parseTeachersExcel(file, existingEmails);
      setExcelErrors(res.errors);
      setExcelPreview(res.valid);
    } catch (err: any) {
      setExcelErrors([err?.message || 'Failed to parse Excel file.']);
    }
  };

  const handleCommitExcel = () => {
    if (excelPreview.length === 0) return;
    bulkAddTeachers(excelPreview);
    setExcelPreview([]);
    setIsExcelModalOpen(false);
  };

  const filteredTeachers = db.teachers.filter(t => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      t.name.toLowerCase().includes(q) ||
      t.email.toLowerCase().includes(q) ||
      (t.initials && t.initials.toLowerCase().includes(q)) ||
      (t.subjects && t.subjects.some(s => s.toLowerCase().includes(q)))
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Teaching Staff Directory
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Manage academic instructors, specializations, and staff credentials
          </p>
        </div>

        {can('teachers', 'create') && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setExcelPreview([]);
                setExcelErrors([]);
                setIsExcelModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              <span>Import Excel (.xlsx)</span>
            </button>

            {db.teachers.length > 0 && (
              <button
                type="button"
                onClick={() => exportTeachersToExcel(db.teachers, 'Teaching_Staff_Roster')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-blue-700" />
                <span>Export Excel</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Register New Teacher</span>
            </button>
          </div>
        )}
      </div>

      {/* Teachers Directory or Empty State */}
      {db.teachers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Teachers Have Been Registered"
          description="Register academic teaching staff individually or import faculty records using Microsoft Excel (.xlsx)."
          actionText={can('teachers', 'create') ? 'Register Teacher' : undefined}
          onAction={handleOpenAdd}
          secondaryActionText={can('teachers', 'create') ? 'Download Excel Template' : undefined}
          onSecondaryAction={downloadTeacherExcelTemplate}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTeachers.map(teacher => {
            const activeAssignments = db.assignments.filter(
              a =>
                a.teacherId === teacher.id &&
                a.academicYear === db.academicConfig.activeYear &&
                a.term === db.academicConfig.activeTerm &&
                a.status === 'Active'
            );

            return (
              <div
                key={teacher.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start gap-3">
                    {teacher.photo ? (
                      <img
                        src={teacher.photo}
                        alt={teacher.name}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-blue-900 text-amber-300 font-extrabold flex items-center justify-center text-sm shrink-0">
                        {teacher.initials || teacher.name.substring(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="font-extrabold text-sm text-slate-900 truncate">{teacher.name}</h3>
                      <p className="text-[11px] text-slate-500 truncate font-mono">{teacher.email}</p>
                      {teacher.phone && <p className="text-[11px] text-slate-400">{teacher.phone}</p>}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Specialization:</span>
                      <p className="font-medium text-slate-700 truncate">
                        {teacher.subjects?.join(', ') || 'General Teaching'}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Active Workload:</span>
                      <p className="font-bold text-blue-900">
                        {activeAssignments.length} allocation(s) for {db.academicConfig.activeTerm}
                      </p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {activeAssignments.slice(0, 3).map(a => (
                          <span key={a.id} className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-700 font-mono">
                            {a.className} {a.subject}
                          </span>
                        ))}
                        {activeAssignments.length > 3 && (
                          <span className="text-[10px] text-slate-400">+{activeAssignments.length - 3} more</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    (teacher.status || 'Active') === 'Active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {teacher.status || 'Active'}
                  </span>

                  <div className="flex items-center gap-1">
                    {can('teachers', 'edit') && (
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(teacher)}
                        className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                        title="Edit Teacher Details"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                    )}
                    {can('teachers', 'delete') && (
                      <button
                        type="button"
                        onClick={() => handleDelete(teacher.id, teacher.name)}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                        title="Delete Teacher"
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

      {/* Add / Edit Teacher Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400" />
                <span>{editingTeacher ? 'Edit Teacher Information' : 'Register New Instructor'}</span>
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
              {/* Photo Upload */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl bg-white border border-slate-300 overflow-hidden flex items-center justify-center shrink-0">
                  {formData.photo ? (
                    <img src={formData.photo} alt="Teacher" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-5 h-5 text-slate-300" />
                  )}
                </div>
                <div className="space-y-1">
                  <span className="font-bold text-slate-800 text-[11px] block">Profile Photo</span>
                  <input
                    type="file"
                    ref={photoInputRef}
                    onChange={handlePhotoUpload}
                    accept="image/*"
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="px-2.5 py-1 bg-blue-900 hover:bg-blue-800 text-white rounded text-[11px] font-semibold cursor-pointer"
                  >
                    {formData.photo ? 'Change Photo' : 'Upload Photo'}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Teacher Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Okello David"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="teacher@school.ac.ug"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Initials (for Reports) *</label>
                  <input
                    type="text"
                    required
                    maxLength={4}
                    placeholder="e.g. OD"
                    value={formData.initials}
                    onChange={(e) => setFormData({ ...formData, initials: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono uppercase font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="text"
                    placeholder="+256 700 000000"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as 'Active' | 'Inactive' })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Subjects Specialization (Comma-separated)</label>
                <input
                  type="text"
                  placeholder="e.g. Mathematics, Physics"
                  value={formData.subjectsInput}
                  onChange={(e) => setFormData({ ...formData, subjectsInput: e.target.value })}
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
                  {editingTeacher ? 'Save Changes' : 'Register Teacher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Excel Upload Modal */}
      {isExcelModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Import Teachers from Microsoft Excel (.xlsx)</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsExcelModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between p-3 bg-blue-50 border border-blue-200 rounded-xl">
                <div>
                  <span className="font-bold text-blue-950 block">Excel Template</span>
                  <p className="text-[11px] text-blue-800">
                    Columns: <code>Full Name, Email, Phone, Initials, Subjects</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={downloadTeacherExcelTemplate}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-blue-300 rounded-lg text-xs font-semibold text-blue-900 cursor-pointer shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .xlsx</span>
                </button>
              </div>

              <div className="p-4 border-2 border-dashed border-slate-300 rounded-xl text-center space-y-2 bg-slate-50">
                <FileSpreadsheet className="w-8 h-8 text-emerald-700 mx-auto" />
                <input
                  type="file"
                  ref={excelInputRef}
                  onChange={handleExcelUpload}
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => excelInputRef.current?.click()}
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold cursor-pointer"
                >
                  Select .xlsx File
                </button>
              </div>

              {excelErrors.length > 0 && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 space-y-1">
                  <span className="font-bold block">Validation Errors:</span>
                  <ul className="list-disc list-inside text-[11px]">
                    {excelErrors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {excelPreview.length > 0 && (
                <div className="space-y-1">
                  <span className="font-bold text-emerald-800 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{excelPreview.length} teacher(s) validated successfully</span>
                  </span>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsExcelModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={excelPreview.length === 0}
                  onClick={handleCommitExcel}
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white rounded-xl font-bold cursor-pointer"
                >
                  Import {excelPreview.length} Teachers
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
