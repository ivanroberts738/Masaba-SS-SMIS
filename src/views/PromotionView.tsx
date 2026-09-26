import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  UserCheck,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  History,
  Users,
  ArrowRightLeft,
  X,
  Search,
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState';

export const PromotionView: React.FC = () => {
  const {
    db,
    can,
    promoteOrTransferStudent,
    bulkPromoteClass,
    showToast,
  } = useApp();

  // Active filter for bulk promotion source class
  const [sourceClass, setSourceClass] = useState<string>(db.classes[0]?.name || 'S.1');
  const [sourceStream, setSourceStream] = useState<string>('All');

  // Destination Class & Stream
  const [destinationClass, setDestinationClass] = useState<string>('S.2');
  const [destinationStream, setDestinationStream] = useState<string>('Same Stream');

  // Multi-select for learners to promote / repeat
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');

  // Individual Stream Transfer Modal
  const [streamTransferModalStudent, setStreamTransferModalStudent] = useState<any>(null);
  const [newStreamTarget, setNewStreamTarget] = useState('');

  // Source learners
  const sourceLearners = useMemo(() => {
    return db.students.filter(
      s =>
        s.className === sourceClass &&
        (sourceStream === 'All' || s.stream === sourceStream) &&
        s.status === 'Active'
    );
  }, [db.students, sourceClass, sourceStream]);

  // Filtered by search
  const filteredLearners = useMemo(() => {
    if (!search.trim()) return sourceLearners;
    const q = search.trim().toLowerCase();
    return sourceLearners.filter(
      s => s.name.toLowerCase().includes(q) || s.admission.toLowerCase().includes(q)
    );
  }, [sourceLearners, search]);

  // Select all or deselect all
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedStudentIds(filteredLearners.map(s => s.id));
    } else {
      setSelectedStudentIds([]);
    }
  };

  const toggleStudentSelection = (id: string) => {
    setSelectedStudentIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  // Perform Bulk Promotion
  const handleExecuteBulkPromotion = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedStudentIds.length === 0) {
      showToast('Please select at least one learner to promote.', 'warning');
      return;
    }
    if (sourceClass === destinationClass) {
      showToast('Destination class must be different for academic promotion.', 'error');
      return;
    }

    if (
      !window.confirm(
        `Are you sure you want to promote ${selectedStudentIds.length} learners from ${sourceClass} to ${destinationClass}? Current active class lists will be updated immediately while historical results are preserved.`
      )
    ) {
      return;
    }

    bulkPromoteClass(
      selectedStudentIds,
      destinationClass,
      destinationStream === 'Same Stream' ? undefined : destinationStream
    );
    setSelectedStudentIds([]);
  };

  // Single Learner Repeat Class
  const handleRepeatClass = (studentId: string, name: string) => {
    if (
      window.confirm(
        `Mark learner "${name}" as repeating ${sourceClass}? They will remain in their current class while other learners move forward.`
      )
    ) {
      promoteOrTransferStudent(studentId, sourceClass, undefined, 'Retention');
    }
  };

  // Single Stream Transfer
  const handleExecuteStreamTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!streamTransferModalStudent || !newStreamTarget) return;

    promoteOrTransferStudent(
      streamTransferModalStudent.id,
      streamTransferModalStudent.className,
      newStreamTarget,
      'Stream Transfer'
    );
    setStreamTransferModalStudent(null);
  };

  // Promotion Audit Log
  const promotionLogs = useMemo(() => {
    const allLogs = db.audit || db.auditLogs || [];
    return allLogs.filter(
      l =>
        l.action.toUpperCase().includes('PROMOTION') ||
        l.action.toUpperCase().includes('TRANSFER') ||
        l.action.toUpperCase().includes('RETENTION') ||
        l.action.toUpperCase().includes('REPETITION')
    );
  }, [db.audit, db.auditLogs]);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Learner Promotion & Stream Transfer
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Batch promote learners to the next academic form, manage class retentions, and reassign streams
          </p>
        </div>
      </div>

      {/* Institutional Integrity Directive */}
      <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-950 flex items-start gap-3">
        <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-sm block">System-Wide Real-Time Placement:</span>
          <p className="text-emerald-900 mt-0.5 leading-relaxed">
            When learners are promoted or transferred, the database immediately updates their current class and stream across <strong>class lists, teacher learner lists, mark entry sheets, report cards, and dashboards</strong>. All historical assessments and broadsheets from past terms remain completely intact.
          </p>
        </div>
      </div>

      {/* Promotion Workflow Box */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-blue-900" />
            <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
              Batch Promotion Configuration
            </h2>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            {selectedStudentIds.length} of {sourceLearners.length} selected for promotion
          </span>
        </div>

        {/* Source and Destination Pickers */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
          {/* Source Class */}
          <div className="space-y-3">
            <span className="font-bold text-slate-700 uppercase tracking-wider block text-[11px]">
              Current Academic Form (Source)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Class</label>
                <select
                  value={sourceClass}
                  onChange={(e) => {
                    setSourceClass(e.target.value);
                    setSelectedStudentIds([]);
                  }}
                  className="w-full p-2 bg-white border border-slate-300 rounded-lg font-bold text-slate-900 text-xs"
                >
                  {db.classes.map(c => (
                    <option key={c.id} value={c.name}>{c.name} ({c.level})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Stream</label>
                <select
                  value={sourceStream}
                  onChange={(e) => {
                    setSourceStream(e.target.value);
                    setSelectedStudentIds([]);
                  }}
                  className="w-full p-2 bg-white border border-slate-300 rounded-lg text-slate-800 text-xs font-semibold"
                >
                  <option value="All">All Streams</option>
                  {(() => {
                    const clsObj = db.classes.find(c => c.name === sourceClass);
                    return (clsObj?.streams || ['North', 'South']).map(st => (
                      <option key={st} value={st}>Stream {st}</option>
                    ));
                  })()}
                </select>
              </div>
            </div>
          </div>

          {/* Destination Class */}
          <div className="space-y-3 border-t md:border-t-0 md:border-l border-slate-200 pt-3 md:pt-0 md:pl-5">
            <span className="font-bold text-slate-700 uppercase tracking-wider block text-[11px]">
              Target Academic Form (Destination)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">New Class</label>
                <select
                  value={destinationClass}
                  onChange={(e) => setDestinationClass(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-300 rounded-lg font-bold text-blue-900 text-xs"
                >
                  {db.classes.map(c => (
                    <option key={c.id} value={c.name}>{c.name} ({c.level})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Target Stream</label>
                <select
                  value={destinationStream}
                  onChange={(e) => setDestinationStream(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-300 rounded-lg text-slate-800 text-xs font-semibold"
                >
                  <option value="Same Stream">Maintain Same Stream</option>
                  {(() => {
                    const destCls = db.classes.find(c => c.name === destinationClass);
                    return (destCls?.streams || ['North', 'South']).map(st => (
                      <option key={st} value={st}>Move to Stream {st}</option>
                    ));
                  })()}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Learner Roster for Selection */}
        <div className="space-y-3 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search learners by name or admission..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExecuteBulkPromotion}
                disabled={selectedStudentIds.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 hover:bg-blue-800 disabled:opacity-40 text-white rounded-xl font-bold shadow-xs cursor-pointer text-xs"
              >
                <UserCheck className="w-4 h-4" />
                <span>Promote Selected ({selectedStudentIds.length}) to {destinationClass}</span>
              </button>
            </div>
          </div>

          {sourceLearners.length === 0 ? (
            <EmptyState
              icon={Users}
              title={`No Active Learners in ${sourceClass}`}
              description="There are currently no active students registered in this class form."
            />
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 text-[10px] font-bold uppercase tracking-wider">
                      <th className="py-2.5 px-3 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={
                            filteredLearners.length > 0 &&
                            selectedStudentIds.length === filteredLearners.length
                          }
                          onChange={handleSelectAll}
                          className="rounded text-blue-900 cursor-pointer"
                        />
                      </th>
                      <th className="py-2.5 px-3">Admission</th>
                      <th className="py-2.5 px-3">Learner Name</th>
                      <th className="py-2.5 px-3">Current Placement</th>
                      <th className="py-2.5 px-3">Gender</th>
                      <th className="py-2.5 px-3 text-right">Individual Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredLearners.map(st => {
                      const isSelected = selectedStudentIds.includes(st.id);
                      return (
                        <tr
                          key={st.id}
                          className={`hover:bg-slate-50 transition-colors ${
                            isSelected ? 'bg-blue-50/40' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleStudentSelection(st.id)}
                              className="rounded text-blue-900 cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-800">
                            {st.admission}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {st.name}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {st.className} • Stream {st.stream}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500">{st.gender}</td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setStreamTransferModalStudent(st);
                                  setNewStreamTarget(st.stream);
                                }}
                                className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] cursor-pointer"
                                title="Transfer Stream"
                              >
                                Change Stream
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRepeatClass(st.id, st.name)}
                                className="px-2.5 py-1 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[11px] cursor-pointer"
                                title="Retain in current class"
                              >
                                Repeat Class
                              </button>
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
        </div>
      </div>

      {/* Stream Transfer Modal */}
      {streamTransferModalStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-amber-400" />
                <span>Change Learner Stream</span>
              </h2>
              <button
                type="button"
                onClick={() => setStreamTransferModalStudent(null)}
                className="p-1 rounded text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExecuteStreamTransfer} className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <p className="font-bold text-slate-900">{streamTransferModalStudent.name}</p>
                <p className="text-slate-500 font-mono text-[11px]">
                  Class: {streamTransferModalStudent.className} • Current Stream: {streamTransferModalStudent.stream}
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">New Stream Placement *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. West, South, Stream B"
                  value={newStreamTarget}
                  onChange={(e) => setNewStreamTarget(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStreamTransferModalStudent(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-xl font-bold shadow-xs cursor-pointer"
                >
                  Save Stream Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Promotion & Transfer History / Audit Log */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <History className="w-4 h-4 text-slate-600" />
          <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
            Promotion & Transfer Audit Trail
          </h2>
        </div>

        {promotionLogs.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-3 text-center">
            No promotions or class transfers recorded yet in this system.
          </p>
        ) : (
          <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
            {promotionLogs.slice(0, 15).map(log => (
              <div key={log.id} className="p-3 flex items-start justify-between gap-3 hover:bg-slate-50">
                <div>
                  <span className="font-bold text-slate-900 block">{log.action}</span>
                  <p className="text-slate-600 text-[11px] mt-0.5">{log.details || log.action}</p>
                </div>
                <div className="text-right text-[10px] text-slate-400 shrink-0">
                  <span className="block font-medium">{log.userName || log.user || 'Staff'}</span>
                  <span>{log.time || (log.timestamp ? new Date(log.timestamp).toLocaleString() : '')}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
