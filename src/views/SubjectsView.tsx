import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  BookOpen,
  Plus,
  Edit,
  Trash2,
  X,
  Sparkles,
  Layers,
  CheckCircle2,
  AlertCircle,
  Info,
  GraduationCap
} from 'lucide-react';
import { Subject, ALevelCombination } from '../types';
import { EmptyState } from '../components/EmptyState';

export const SubjectsView: React.FC = () => {
  const {
    db,
    can,
    addSubject,
    updateSubject,
    deleteSubject,
    seedStandardSubjects,
    addCombination,
    updateCombination,
    deleteCombination,
    seedStandardCombinations,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'subjects' | 'combinations'>('subjects');

  // Subjects state
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [selectedLevelFilter, setSelectedLevelFilter] = useState<'All' | 'O-Level' | 'A-Level'>('All');

  const [subjectFormData, setSubjectFormData] = useState({
    code: '',
    name: '',
    level: 'O-Level' as 'O-Level' | 'A-Level',
    papers: 'Paper 1, Paper 2',
    type: 'General' as Subject['type'],
  });

  // Combinations state
  const [isCombModalOpen, setIsCombModalOpen] = useState(false);
  const [editingComb, setEditingComb] = useState<ALevelCombination | null>(null);
  const [combFormData, setCombFormData] = useState({
    code: '',
    name: '',
    principals: ['', '', ''] as [string, string, string],
    subsidiary: 'Subsidiary ICT' as 'Subsidiary ICT' | 'Subsidiary Mathematics',
    status: 'Active' as ALevelCombination['status'],
  });

  // Filtered subjects
  const filteredSubjects = useMemo(() => {
    if (selectedLevelFilter === 'All') return db.subjects;
    return db.subjects.filter(s => s.level === selectedLevelFilter);
  }, [db.subjects, selectedLevelFilter]);

  // Available A-Level Principal Subjects for Combinations
  const availablePrincipalSubjects = useMemo(() => {
    const list = db.subjects
      .filter(s => s.level === 'A-Level' && s.type !== 'Subsidiary' && !s.name.toLowerCase().includes('general paper'))
      .map(s => s.name);
    // If no A-Level subjects entered yet, provide standard list
    if (list.length === 0) {
      return [
        'Physics',
        'Chemistry',
        'Biology',
        'Mathematics',
        'Economics',
        'Geography',
        'History',
        'Literature in English',
        'Agriculture',
        'Christian Religious Education',
        'Entrepreneurship'
      ];
    }
    return [...new Set(list)];
  }, [db.subjects]);

  // Subject Modal Handlers
  const handleOpenAddSubject = () => {
    setEditingSubject(null);
    setSubjectFormData({
      code: '',
      name: '',
      level: 'O-Level',
      papers: 'Paper 1, Paper 2',
      type: 'General',
    });
    setIsSubjectModalOpen(true);
  };

  const handleOpenEditSubject = (sub: Subject) => {
    setEditingSubject(sub);
    setSubjectFormData({
      code: sub.code,
      name: sub.name,
      level: sub.level,
      papers: sub.papers,
      type: sub.type || 'General',
    });
    setIsSubjectModalOpen(true);
  };

  const handleSubjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSubject) {
      updateSubject(editingSubject.id, subjectFormData);
    } else {
      addSubject(subjectFormData);
    }
    setIsSubjectModalOpen(false);
  };

  const handleDeleteSubject = (id: string, name: string) => {
    if (window.confirm(`Delete subject "${name}"?`)) {
      deleteSubject(id);
    }
  };

  // Combination Modal Handlers
  const handleOpenAddComb = () => {
    setEditingComb(null);
    setCombFormData({
      code: '',
      name: '',
      principals: ['', '', ''],
      subsidiary: 'Subsidiary ICT',
      status: 'Active',
    });
    setIsCombModalOpen(true);
  };

  const handleOpenEditComb = (comb: ALevelCombination) => {
    setEditingComb(comb);
    setCombFormData({
      code: comb.code,
      name: comb.name || '',
      principals: [comb.principals[0] || '', comb.principals[1] || '', comb.principals[2] || ''],
      subsidiary: comb.subsidiary,
      status: comb.status,
    });
    setIsCombModalOpen(true);
  };

  const handlePrincipalChange = (index: number, val: string) => {
    const updated = [...combFormData.principals] as [string, string, string];
    updated[index] = val;

    // Auto-generate code if code is empty or looks auto-generated
    let autoCode = combFormData.code;
    const p1 = updated[0]?.charAt(0).toUpperCase() || '';
    const p2 = updated[1]?.charAt(0).toUpperCase() || '';
    const p3 = updated[2]?.charAt(0).toUpperCase() || '';
    const subAbbr = combFormData.subsidiary === 'Subsidiary ICT' ? 'ICT' : 'Sub Maths';

    if (!editingComb || !combFormData.code) {
      autoCode = `${p1}${p2}${p3}/${subAbbr}`;
    }

    setCombFormData(prev => ({
      ...prev,
      principals: updated,
      code: autoCode,
    }));
  };

  const handleSubsidiaryChange = (val: 'Subsidiary ICT' | 'Subsidiary Mathematics') => {
    const subAbbr = val === 'Subsidiary ICT' ? 'ICT' : 'Sub Maths';
    const p1 = combFormData.principals[0]?.charAt(0).toUpperCase() || '';
    const p2 = combFormData.principals[1]?.charAt(0).toUpperCase() || '';
    const p3 = combFormData.principals[2]?.charAt(0).toUpperCase() || '';

    setCombFormData(prev => ({
      ...prev,
      subsidiary: val,
      code: (!editingComb || !prev.code) ? `${p1}${p2}${p3}/${subAbbr}` : prev.code,
    }));
  };

  const handleCombSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate 3 distinct principals
    if (!combFormData.principals[0] || !combFormData.principals[1] || !combFormData.principals[2]) {
      showToast('Please select all 3 principal subjects.', 'error');
      return;
    }

    const uniqueP = new Set(combFormData.principals.map(p => p.toLowerCase()));
    if (uniqueP.size !== 3) {
      showToast('Principal subjects must be 3 different subjects.', 'error');
      return;
    }

    if (!combFormData.code.trim()) {
      showToast('Combination code is required.', 'error');
      return;
    }

    if (editingComb) {
      const ok = updateCombination(editingComb.id, combFormData);
      if (ok) setIsCombModalOpen(false);
    } else {
      const ok = addCombination(combFormData);
      if (ok) setIsCombModalOpen(false);
    }
  };

  const handleDeleteComb = (id: string, code: string) => {
    if (window.confirm(`Delete A-Level combination "${code}"?`)) {
      deleteCombination(id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Curriculum Subjects & Combinations
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Configure learning areas, examination papers, and A-Level subject combinations
          </p>
        </div>

        {can('subjects', 'create') && (
          <div className="flex items-center gap-2">
            {activeTab === 'subjects' && (
              <>
                {db.subjects.length === 0 && (
                  <button
                    type="button"
                    onClick={seedStandardSubjects}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-amber-600" />
                    <span>Quick Setup: Standard Subjects</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleOpenAddSubject}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Subject</span>
                </button>
              </>
            )}

            {activeTab === 'combinations' && (
              <>
                {db.combinations.length === 0 && (
                  <button
                    type="button"
                    onClick={seedStandardCombinations}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    <span>Quick Setup: Standard Combinations</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleOpenAddComb}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-purple-900 hover:bg-purple-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Combination</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('subjects')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'subjects'
              ? 'border-blue-900 text-blue-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Curriculum Subjects ({db.subjects.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('combinations')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'combinations'
              ? 'border-purple-900 text-purple-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>A-Level Combinations ({db.combinations.length})</span>
        </button>
      </div>

      {/* TAB 1: CURRICULUM SUBJECTS */}
      {activeTab === 'subjects' && (
        <div className="space-y-4">
          {/* Level Filter */}
          <div className="flex items-center justify-between gap-3 text-xs bg-white p-3 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-600">Level Filter:</span>
              {(['All', 'O-Level', 'A-Level'] as const).map(lvl => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevelFilter(lvl)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    selectedLevelFilter === lvl
                      ? 'bg-blue-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
            <span className="text-slate-400 text-[11px]">
              Showing {filteredSubjects.length} of {db.subjects.length} subjects
            </span>
          </div>

          {filteredSubjects.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No Subjects Have Been Assigned"
              description="Create your school curriculum subjects or initialize standard subjects with one click."
              actionText={can('subjects', 'create') ? 'Add Curriculum Subject' : undefined}
              onAction={handleOpenAddSubject}
              secondaryActionText={can('subjects', 'create') ? 'Initialize Standard Subjects' : undefined}
              onSecondaryAction={seedStandardSubjects}
            />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden text-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                      <th className="py-3 px-4">Code</th>
                      <th className="py-3 px-4">Subject Name</th>
                      <th className="py-3 px-4">Level</th>
                      <th className="py-3 px-4">Subject Type</th>
                      <th className="py-3 px-4">Exam Papers</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSubjects.map(sub => (
                      <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-slate-700">{sub.code}</td>
                        <td className="py-3 px-4 font-bold text-slate-900">{sub.name}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            sub.level === 'A-Level'
                              ? 'bg-purple-50 text-purple-900 border-purple-200'
                              : 'bg-blue-50 text-blue-900 border-blue-200'
                          }`}>
                            {sub.level}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-medium">{sub.type || 'General'}</td>
                        <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">{sub.papers || 'Paper 1'}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {can('subjects', 'edit') && (
                              <button
                                type="button"
                                onClick={() => handleOpenEditSubject(sub)}
                                className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                                title="Edit Subject"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                            )}
                            {can('subjects', 'delete') && (
                              <button
                                type="button"
                                onClick={() => handleDeleteSubject(sub.id, sub.name)}
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                                title="Delete Subject"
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
        </div>
      )}

      {/* TAB 2: A-LEVEL COMBINATIONS */}
      {activeTab === 'combinations' && (
        <div className="space-y-4">
          {/* Combinations Info Banner */}
          <div className="p-4 bg-purple-50 border border-purple-200 rounded-2xl flex items-start gap-3 text-xs text-purple-900">
            <Info className="w-5 h-5 text-purple-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-extrabold text-sm">A-Level Combination Structure & Regulations</h4>
              <p className="text-purple-800">
                Every A-Level learner is assigned a combination of exactly <strong>3 Principal Subjects</strong> + <strong>1 Optional Subsidiary</strong> (either <em>Subsidiary ICT</em> OR <em>Subsidiary Mathematics</em>).
              </p>
              <p className="text-purple-800">
                <strong>General Paper (GP)</strong> is compulsory for all A-Level candidates and is automatically attached by the system (making 5 total subjects per learner). GP is not written in the combination code.
              </p>
            </div>
          </div>

          {db.combinations.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No A-Level Combinations Configured"
              description="Define subject combinations for S.5 and S.6 (e.g. PCM/ICT, BCM/ICT, HEG/Sub Maths) or seed standard Ugandan curriculum combinations with one click."
              actionText={can('subjects', 'create') ? 'Add A-Level Combination' : undefined}
              onAction={handleOpenAddComb}
              secondaryActionText={can('subjects', 'create') ? 'Seed Standard Combinations' : undefined}
              onSecondaryAction={seedStandardCombinations}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {db.combinations.map(comb => {
                const assignedLearners = db.students.filter(
                  s => s.combinationId === comb.id || s.combinationCode === comb.code
                );

                return (
                  <div
                    key={comb.id}
                    className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs hover:shadow-sm transition-shadow space-y-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-base text-purple-950 px-2.5 py-0.5 bg-purple-100 border border-purple-300 rounded-lg">
                            {comb.code}
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-100 text-emerald-800">
                            {comb.status}
                          </span>
                        </div>
                        {comb.name && (
                          <h3 className="font-bold text-slate-800 text-xs mt-1.5">{comb.name}</h3>
                        )}
                      </div>

                      {can('subjects', 'edit') && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditComb(comb)}
                            className="p-1.5 text-slate-400 hover:text-blue-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                            title="Edit Combination"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteComb(comb.id, comb.code)}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                            title="Delete Combination"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Resolved 5 Subjects Display */}
                    <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                      <span className="text-[10px] uppercase font-bold text-slate-500 block">
                        Resolved 5 Subjects:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {comb.principals.map((p, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-900 border border-blue-200"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                            <span>{p} (Principal)</span>
                          </span>
                        ))}
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                          <span>{comb.subsidiary} (Subsidiary)</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-900 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>General Paper (Compulsory GP)</span>
                        </span>
                      </div>
                    </div>

                    {/* Enrolled Learners Count */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span className="flex items-center gap-1.5 font-medium">
                        <GraduationCap className="w-4 h-4 text-purple-600" />
                        <span>Enrolled Candidates:</span>
                      </span>
                      <span className="font-extrabold text-slate-900 font-mono">
                        {assignedLearners.length} Learners
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Subject Add/Edit Modal */}
      {isSubjectModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-400" />
                <span>{editingSubject ? 'Edit Subject' : 'Add Curriculum Subject'}</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsSubjectModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubjectSubmit} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 840, P510, S101"
                    value={subjectFormData.code}
                    onChange={(e) => setSubjectFormData({ ...subjectFormData, code: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Academic Level</label>
                  <select
                    value={subjectFormData.level}
                    onChange={(e) => setSubjectFormData({ ...subjectFormData, level: e.target.value as 'O-Level' | 'A-Level' })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="O-Level">O-Level</option>
                    <option value="A-Level">A-Level</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mathematics, Physics, Chemistry"
                  value={subjectFormData.name}
                  onChange={(e) => setSubjectFormData({ ...subjectFormData, name: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subject Classification</label>
                  <select
                    value={subjectFormData.type}
                    onChange={(e) => setSubjectFormData({ ...subjectFormData, type: e.target.value as Subject['type'] })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="General">General</option>
                    <option value="Principal">Principal (A-Level)</option>
                    <option value="Subsidiary">Subsidiary (A-Level)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Papers Breakdown</label>
                  <input
                    type="text"
                    placeholder="e.g. Paper 1, Paper 2"
                    value={subjectFormData.papers}
                    onChange={(e) => setSubjectFormData({ ...subjectFormData, papers: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSubjectModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                >
                  {editingSubject ? 'Save Changes' : 'Add Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Combination Add/Edit Modal */}
      {isCombModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-purple-950 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-400" />
                <span>{editingComb ? 'Edit A-Level Combination' : 'Create A-Level Combination'}</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsCombModalOpen(false)}
                className="p-1 rounded text-purple-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCombSubmit} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Combination Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. PCM/ICT, HEG/Sub Maths"
                    value={combFormData.code}
                    onChange={(e) => setCombFormData({ ...combFormData, code: e.target.value.toUpperCase() })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-black text-purple-950"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">GP is compulsory and not written in code.</p>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={combFormData.status}
                    onChange={(e) => setCombFormData({ ...combFormData, status: e.target.value as 'Active' | 'Inactive' })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Descriptive Title</label>
                <input
                  type="text"
                  placeholder="e.g. Physics, Chemistry, Mathematics with Sub ICT"
                  value={combFormData.name}
                  onChange={(e) => setCombFormData({ ...combFormData, name: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                />
              </div>

              {/* Exactly 3 Principal Subjects */}
              <div className="space-y-2 p-3 bg-blue-50/50 border border-blue-200 rounded-xl">
                <div className="flex items-center justify-between">
                  <label className="font-extrabold text-blue-950 text-xs">
                    3 Principal Subjects (Compulsory) *
                  </label>
                  <span className="text-[10px] font-bold text-blue-700 uppercase">Exactly 3 Subjects</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Principal 1 *</label>
                    <select
                      value={combFormData.principals[0]}
                      onChange={(e) => handlePrincipalChange(0, e.target.value)}
                      required
                      className="w-full p-2 bg-white border border-blue-200 rounded-lg text-xs font-bold text-slate-900"
                    >
                      <option value="">-- Select --</option>
                      {availablePrincipalSubjects.map(sub => (
                        <option key={sub} value={sub}>{sub}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Principal 2 *</label>
                    <select
                      value={combFormData.principals[1]}
                      onChange={(e) => handlePrincipalChange(1, e.target.value)}
                      required
                      className="w-full p-2 bg-white border border-blue-200 rounded-lg text-xs font-bold text-slate-900"
                    >
                      <option value="">-- Select --</option>
                      {availablePrincipalSubjects.map(sub => (
                        <option key={sub} value={sub}>{sub}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Principal 3 *</label>
                    <select
                      value={combFormData.principals[2]}
                      onChange={(e) => handlePrincipalChange(2, e.target.value)}
                      required
                      className="w-full p-2 bg-white border border-blue-200 rounded-lg text-xs font-bold text-slate-900"
                    >
                      <option value="">-- Select --</option>
                      {availablePrincipalSubjects.map(sub => (
                        <option key={sub} value={sub}>{sub}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 1 Optional Subsidiary Subject (Strictly ICT or Sub Maths) */}
              <div className="space-y-2 p-3 bg-amber-50/50 border border-amber-200 rounded-xl">
                <div className="flex items-center justify-between">
                  <label className="font-extrabold text-amber-950 text-xs">
                    1 Optional Subsidiary Subject *
                  </label>
                  <span className="text-[10px] font-bold text-amber-800 uppercase">Sub ICT OR Sub Maths</span>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                    combFormData.subsidiary === 'Subsidiary ICT'
                      ? 'bg-amber-100 border-amber-400 font-bold text-amber-950'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}>
                    <input
                      type="radio"
                      name="subsidiary"
                      checked={combFormData.subsidiary === 'Subsidiary ICT'}
                      onChange={() => handleSubsidiaryChange('Subsidiary ICT')}
                      className="text-amber-600 focus:ring-amber-500"
                    />
                    <span>Subsidiary ICT</span>
                  </label>

                  <label className={`flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                    combFormData.subsidiary === 'Subsidiary Mathematics'
                      ? 'bg-amber-100 border-amber-400 font-bold text-amber-950'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}>
                    <input
                      type="radio"
                      name="subsidiary"
                      checked={combFormData.subsidiary === 'Subsidiary Mathematics'}
                      onChange={() => handleSubsidiaryChange('Subsidiary Mathematics')}
                      className="text-amber-600 focus:ring-amber-500"
                    />
                    <span>Subsidiary Mathematics</span>
                  </label>
                </div>
                <p className="text-[10.5px] text-amber-800 italic">
                  Note: A learner must take either Subsidiary ICT or Subsidiary Mathematics, never both.
                </p>
              </div>

              {/* Compulsory General Paper Notice */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-xs text-emerald-950">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold">
                  <strong>General Paper (GP)</strong> is compulsory and automatically attached to this combination, yielding 5 total subjects.
                </span>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCombModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-900 hover:bg-purple-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                >
                  {editingComb ? 'Save Combination' : 'Create Combination'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
