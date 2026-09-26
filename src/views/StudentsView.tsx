import React, { useState, useMemo, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { Student } from '../types';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  FileSpreadsheet,
  Download,
  Upload,
  Camera,
  X,
  GraduationCap,
  ArrowRightLeft,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  downloadStudentExcelTemplate,
  exportStudentsToExcel,
  parseStudentsExcel
} from '../utils/excelUtils';
import { compressImage } from '../utils/imageCompressor';
import { EmptyState } from '../components/EmptyState';
import { isClassALevel } from '../data/initialData';

interface StudentsViewProps {
  initialOpenAdd?: boolean;
}

export const StudentsView: React.FC<StudentsViewProps> = ({ initialOpenAdd = false }) => {
  const {
    db,
    currentUser,
    currentTeacher,
    can,
    addStudent,
    updateStudent,
    deleteStudent,
    bulkAddStudents,
    promoteOrTransferStudent,
    showToast,
  } = useApp();

  const isTeacher = currentUser?.role === 'Teacher';

  // Teacher allocation filtering: teacher can only see learners in assigned classes & streams
  const teacherAssignments = useMemo(() => {
    if (!isTeacher || !currentTeacher) return null;
    return db.assignments.filter(
      a =>
        a.teacherId === currentTeacher.id &&
        a.academicYear === db.academicConfig.activeYear &&
        a.term === db.academicConfig.activeTerm &&
        a.status === 'Active'
    );
  }, [isTeacher, currentTeacher, db.assignments, db.academicConfig]);

  const [search, setSearch] = useState('');
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [selectedStream, setSelectedStream] = useState<string>('');
  const [selectedGender, setSelectedGender] = useState<string>('');

  // Modals
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(initialOpenAdd);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
  const [transferModalStudent, setTransferModalStudent] = useState<Student | null>(null);

  // Transfer Form State
  const [transferClass, setTransferClass] = useState('');
  const [transferStream, setTransferStream] = useState('');
  const [transferAction, setTransferAction] = useState<'Stream Transfer' | 'Transfer'>('Stream Transfer');

  // Student Form
  const [formData, setFormData] = useState({
    admission: '',
    name: '',
    className: db.classes[0]?.name || 'S.1',
    stream: 'North',
    gender: 'Male' as 'Male' | 'Female',
    status: 'Active' as Student['status'],
    dob: '',
    guardianPhone: '',
    photo: '',
    combinationId: '',
    combinationCode: '',
  });

  // Excel Import States
  const [excelPreview, setExcelPreview] = useState<Array<Omit<Student, 'id'>>>([]);
  const [excelErrors, setExcelErrors] = useState<string[]>([]);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Available classes for filtering
  const availableClasses = useMemo(() => {
    if (teacherAssignments) {
      const clsNames = [...new Set(teacherAssignments.map(a => a.className))];
      return db.classes.filter(c => clsNames.includes(c.name));
    }
    return db.classes;
  }, [teacherAssignments, db.classes]);

  // Filtered Students
  const filteredStudents = useMemo(() => {
    return db.students.filter(student => {
      // If teacher, strictly enforce allocated classes and streams
      if (teacherAssignments) {
        const hasAssignment = teacherAssignments.some(
          a => a.className === student.className && (a.stream === 'All' || a.stream === student.stream)
        );
        if (!hasAssignment) return false;
      }

      if (selectedClass && student.className !== selectedClass) return false;
      if (selectedStream && student.stream !== selectedStream) return false;
      if (selectedGender && student.gender !== selectedGender) return false;

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchesName = student.name.toLowerCase().includes(q);
        const matchesAdm = student.admission.toLowerCase().includes(q);
        const matchesClass = student.className.toLowerCase().includes(q);
        const matchesStream = student.stream.toLowerCase().includes(q);
        const matchesPhone = (student.guardianPhone || '').toLowerCase().includes(q);
        if (!matchesName && !matchesAdm && !matchesClass && !matchesStream && !matchesPhone) {
          return false;
        }
      }
      return true;
    });
  }, [db.students, teacherAssignments, selectedClass, selectedStream, selectedGender, search]);

  const handleOpenAddModal = () => {
    setEditingStudent(null);
    setFormData({
      admission: '',
      name: '',
      className: availableClasses[0]?.name || 'S.1',
      stream: availableClasses[0]?.streams[0] || 'North',
      gender: 'Male',
      status: 'Active',
      dob: '',
      guardianPhone: '',
      photo: '',
      combinationId: '',
      combinationCode: '',
    });
    setIsAddEditModalOpen(true);
  };

  const handleOpenEditModal = (student: Student) => {
    setEditingStudent(student);
    setFormData({
      admission: student.admission,
      name: student.name,
      className: student.className,
      stream: student.stream,
      gender: student.gender,
      status: student.status,
      dob: student.dob || '',
      guardianPhone: student.guardianPhone || '',
      photo: student.photo || '',
      combinationId: student.combinationId || '',
      combinationCode: student.combinationCode || '',
    });
    setIsAddEditModalOpen(true);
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
      console.warn('Failed to compress student photo:', err);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingStudent) {
      updateStudent(editingStudent.id, formData);
    } else {
      const created = addStudent(formData);
      if (!created) return;
    }
    setIsAddEditModalOpen(false);
  };

  const handleDeleteStudent = (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete student "${name}"?`)) {
      deleteStudent(id);
    }
  };

  // Open Transfer / Stream Change Modal
  const handleOpenTransferModal = (student: Student) => {
    setTransferModalStudent(student);
    setTransferClass(student.className);
    setTransferStream(student.stream);
    setTransferAction('Stream Transfer');
  };

  const handleConfirmTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferModalStudent) return;
    if (transferClass === transferModalStudent.className && transferStream === transferModalStudent.stream) {
      showToast('Destination class and stream are identical to current placement.', 'info');
      return;
    }

    promoteOrTransferStudent(
      transferModalStudent.id,
      transferClass,
      transferStream,
      transferClass !== transferModalStudent.className ? 'Transfer' : 'Stream Transfer'
    );
    setTransferModalStudent(null);
  };

  // Excel file upload handler
  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setExcelErrors([]);
    setExcelPreview([]);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const existingAdmissions = new Set(db.students.map(s => s.admission.toLowerCase().trim()));
      const res = await parseStudentsExcel(file, existingAdmissions);
      setExcelErrors(res.errors);
      setExcelPreview(res.valid);
    } catch (err: any) {
      setExcelErrors([err?.message || 'Failed to parse Excel file.']);
    }
  };

  const handleCommitExcelImport = () => {
    if (excelPreview.length === 0) return;
    bulkAddStudents(excelPreview);
    setExcelPreview([]);
    setIsExcelModalOpen(false);
    if (excelInputRef.current) excelInputRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Student Admissions & Directory
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {filteredStudents.length} learner(s) displayed • Academic Year {db.academicConfig.activeYear} {db.academicConfig.activeTerm}
          </p>
        </div>

        {can('students', 'create') && (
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

            {db.students.length > 0 && (
              <button
                type="button"
                onClick={() => exportStudentsToExcel(db.students, `Students_Roll_${db.academicConfig.activeYear}`)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-blue-700" />
                <span>Export Excel</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Register New Student</span>
            </button>
          </div>
        )}
      </div>

      {/* Teacher Role Notice */}
      {isTeacher && (
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-center justify-between">
          <span>
            <strong>Assigned Class Roll:</strong> Showing learners in your assigned classes ({availableClasses.map(c => c.name).join(', ') || 'None assigned'}). Student registration and stream placement are managed by the Administration.
          </span>
          <span className="font-bold shrink-0 ml-2">{filteredStudents.length} Students</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name, admission number, phone..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:bg-white"
          />
        </div>

        <div>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-semibold"
          >
            <option value="">All Classes ({availableClasses.length})</option>
            {availableClasses.map(c => (
              <option key={c.id} value={c.name}>{c.name} ({c.level})</option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={selectedGender}
            onChange={(e) => setSelectedGender(e.target.value)}
            className="w-full py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800"
          >
            <option value="">All Genders</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
        </div>
      </div>

      {/* Students Table or Empty State */}
      {db.students.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No Students Have Been Registered"
          description="Register learners individually or import entire class rosters using Microsoft Excel (.xlsx)."
          actionText={can('students', 'create') ? 'Register First Learner' : undefined}
          onAction={handleOpenAddModal}
          secondaryActionText={can('students', 'create') ? 'Download Excel Template' : undefined}
          onSecondaryAction={() => downloadStudentExcelTemplate(db.classes.map(c => c.name))}
        />
      ) : filteredStudents.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          No learners match the specified search or filter criteria.
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden text-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Admission</th>
                  <th className="py-3 px-4">Learner Name</th>
                  <th className="py-3 px-4">Class & Stream</th>
                  <th className="py-3 px-4">Gender</th>
                  <th className="py-3 px-4">Guardian Contact</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map(student => (
                  <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-slate-800">
                      {student.admission}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {student.photo ? (
                          <img
                            src={student.photo}
                            alt={student.name}
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-900 font-bold flex items-center justify-center text-xs shrink-0">
                            {student.name[0]}
                          </div>
                        )}
                        <div>
                          <span className="font-semibold text-slate-900 block">{student.name}</span>
                          {student.dob && <span className="text-[10px] text-slate-400">DOB: {student.dob}</span>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900">{student.className}</span>
                          <span className="text-slate-500">• Stream {student.stream}</span>
                        </div>
                        {(isClassALevel(student.className) || db.classes.find(c => c.name === student.className)?.level === 'A-Level') && (
                          <div>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-purple-50 text-purple-800 border border-purple-200">
                              {student.combinationCode || 'No Comb.'}
                            </span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{student.gender}</td>
                    <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">
                      {student.guardianPhone || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        {student.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {can('students', 'edit') && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenTransferModal(student)}
                              className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                              title="Transfer Class or Stream"
                            >
                              <ArrowRightLeft className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(student)}
                              className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                              title="Edit Learner Details"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {can('students', 'delete') && (
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(student.id, student.name)}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                            title="Delete Student"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Student Modal */}
      {isAddEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 my-8">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-amber-400" />
                <span>{editingStudent ? 'Edit Student Details' : 'Register New Learner'}</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsAddEditModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-5 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              {/* Photo Upload */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-4">
                <div className="relative w-16 h-16 rounded-xl bg-white border border-slate-300 overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
                  {formData.photo ? (
                    <img src={formData.photo} alt="Student" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-6 h-6 text-slate-300" />
                  )}
                </div>
                <div className="flex-1 space-y-1.5">
                  <span className="font-bold text-slate-800 block text-[11px]">
                    Passport Photo (Stored Persistently)
                  </span>
                  <div className="flex items-center gap-2">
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
                      className="px-2.5 py-1 bg-blue-900 hover:bg-blue-800 text-white rounded-md text-[11px] font-semibold cursor-pointer"
                    >
                      {formData.photo ? 'Change Photo' : 'Upload Photo'}
                    </button>
                    {formData.photo && (
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, photo: '' }))}
                        className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-md text-[11px]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Admission Number *</label>
                  <input
                    type="text"
                    required
                    value={formData.admission}
                    onChange={(e) => setFormData({ ...formData, admission: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-bold"
                    placeholder="e.g. ADM001"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Learner Full Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                    placeholder="e.g. Ivan Mukasa"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class Form *</label>
                  <select
                    value={formData.className}
                    onChange={(e) => {
                      const selected = db.classes.find(c => c.name === e.target.value);
                      setFormData({
                        ...formData,
                        className: e.target.value,
                        stream: selected?.streams[0] || 'North',
                      });
                    }}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                  >
                    {db.classes.map(c => (
                      <option key={c.id} value={c.name}>{c.name} ({c.level})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Stream *</label>
                  <input
                    type="text"
                    required
                    value={formData.stream}
                    onChange={(e) => setFormData({ ...formData, stream: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                    placeholder="e.g. North, South, A, etc."
                  />
                </div>
              </div>

              {/* A-Level Combination Field (Compulsory for A-Level learners) */}
              {(isClassALevel(formData.className) || db.classes.find(c => c.name === formData.className)?.level === 'A-Level') && (
                <div className="p-3 bg-purple-50/70 border border-purple-200 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-purple-950 text-xs">
                      A-Level Subject Combination *
                    </label>
                    <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider bg-purple-100 px-2 py-0.5 rounded-full">
                      Compulsory for A-Level
                    </span>
                  </div>
                  <select
                    value={formData.combinationId}
                    onChange={(e) => {
                      const comb = db.combinations.find(c => c.id === e.target.value);
                      setFormData({
                        ...formData,
                        combinationId: e.target.value,
                        combinationCode: comb?.code || '',
                      });
                    }}
                    className="w-full p-2 bg-white border border-purple-300 rounded-lg text-xs font-bold text-purple-900"
                    required
                  >
                    <option value="">-- Select Combination (3 Principals + 1 Sub) --</option>
                    {db.combinations.map(comb => (
                      <option key={comb.id} value={comb.id}>
                        {comb.code} ({comb.principals.join(', ')} + {comb.subsidiary})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10.5px] text-purple-700 italic">
                    General Paper (GP) is compulsory for all A-Level learners and is automatically attached by the system.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Gender *</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value as 'Male' | 'Female' })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as Student['status'] })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Transferred">Transferred</option>
                    <option value="Graduated">Graduated</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={formData.dob}
                    onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Parent / Guardian Phone</label>
                  <input
                    type="text"
                    value={formData.guardianPhone}
                    onChange={(e) => setFormData({ ...formData, guardianPhone: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                    placeholder="+256 700 000000"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddEditModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                >
                  {editingStudent ? 'Save Changes' : 'Register Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Class / Stream Transfer Modal */}
      {transferModalStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-amber-400" />
                <span>Learner Class / Stream Transfer</span>
              </h2>
              <button
                type="button"
                onClick={() => setTransferModalStudent(null)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmTransfer} className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <p className="font-bold text-slate-900 text-sm">{transferModalStudent.name}</p>
                <p className="text-slate-500 font-mono">Admission: {transferModalStudent.admission}</p>
                <p className="text-blue-900 font-semibold mt-1">
                  Current Placement: {transferModalStudent.className} • Stream {transferModalStudent.stream}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Destination Class</label>
                  <select
                    value={transferClass}
                    onChange={(e) => setTransferClass(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                  >
                    {db.classes.map(c => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Destination Stream</label>
                  <input
                    type="text"
                    required
                    value={transferStream}
                    onChange={(e) => setTransferStream(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold"
                    placeholder="e.g. West, South, A"
                  />
                </div>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 leading-relaxed">
                <strong>Historical Integrity Notice:</strong> Updating the learner's current class/stream will update all active lists and mark sheets immediately. All historical marks and assessments in past academic terms will remain safely preserved under their original academic containers.
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setTransferModalStudent(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                >
                  Confirm Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Excel (.xlsx) Import Modal */}
      {isExcelModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Bulk Import Students from Microsoft Excel (.xlsx)</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsExcelModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 text-xs space-y-4">
              <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl flex items-center justify-between gap-4">
                <div>
                  <span className="font-bold text-blue-950 block">Excel Import Template:</span>
                  <p className="text-blue-800 text-[11px] mt-0.5">
                    Columns: <code>Admission Number, Full Name, Class, Stream, Gender, Date of Birth, Guardian Phone</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadStudentExcelTemplate(db.classes.map(c => c.name))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-blue-300 hover:bg-blue-100 text-blue-950 rounded-lg text-xs font-semibold shrink-0 cursor-pointer shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5 text-blue-700" />
                  <span>Download .xlsx Template</span>
                </button>
              </div>

              {/* Upload Dropzone */}
              <div className="p-5 border-2 border-dashed border-slate-300 rounded-xl text-center space-y-2 bg-slate-50">
                <FileSpreadsheet className="w-10 h-10 text-emerald-700 mx-auto" />
                <p className="font-bold text-slate-800 text-sm">Select Microsoft Excel File (.xlsx)</p>
                <p className="text-[11px] text-slate-500">
                  Upload an Excel spreadsheet with student admissions. Validations will be executed before any data is saved.
                </p>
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold cursor-pointer text-xs shadow-2xs"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Browse .xlsx File</span>
                </button>
              </div>

              {/* Errors Display */}
              {excelErrors.length > 0 && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-1 max-h-36 overflow-y-auto">
                  <div className="flex items-center gap-1.5 font-bold text-rose-900 text-xs">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>File Validation Errors ({excelErrors.length})</span>
                  </div>
                  <ul className="list-disc list-inside text-[11px] text-rose-800 space-y-0.5 pl-1">
                    {excelErrors.slice(0, 8).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                    {excelErrors.length > 8 && (
                      <li className="font-semibold italic">...and {excelErrors.length - 8} more errors.</li>
                    )}
                  </ul>
                </div>
              )}

              {/* Parsed Preview Table */}
              {excelPreview.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-800 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Validated {excelPreview.length} learner records ready to register:</span>
                  </div>
                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold sticky top-0">
                          <th className="p-2">Admission</th>
                          <th className="p-2">Name</th>
                          <th className="p-2">Class</th>
                          <th className="p-2">Stream</th>
                          <th className="p-2">Gender</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {excelPreview.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="p-1.5 font-mono font-bold text-slate-800">{row.admission}</td>
                            <td className="p-1.5 font-semibold text-slate-900">{row.name}</td>
                            <td className="p-1.5 text-slate-700">{row.className}</td>
                            <td className="p-1.5 text-slate-700">{row.stream}</td>
                            <td className="p-1.5 text-slate-700">{row.gender}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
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
                  onClick={handleCommitExcelImport}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Register {excelPreview.length} Students</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
