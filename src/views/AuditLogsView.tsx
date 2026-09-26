import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { History, Search, ShieldCheck } from 'lucide-react';

export const AuditLogsView: React.FC = () => {
  const { db } = useApp();
  const [search, setSearch] = useState('');
  const [filterAction, setFilterAction] = useState('');

  const allLogs = db.audit || db.auditLogs || [];

  const filteredLogs = allLogs.filter(log => {
    if (filterAction && !log.action.includes(filterAction)) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const userName = log.userName || log.user || '';
      const details = log.details || log.action || '';
      return (
        log.action.toLowerCase().includes(q) ||
        details.toLowerCase().includes(q) ||
        userName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            System Audit Trail & Security Logs
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Immutable log of all administrative actions, promotions, marks modifications, and settings changes
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by details, user, or action..."
            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
          />
        </div>

        <div>
          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
          >
            <option value="">All Activity Types ({allLogs.length})</option>
            <option value="MARKS">Marks Entry & Assessments</option>
            <option value="PROMOTION">Promotions & Transfers</option>
            <option value="STUDENT">Student Records</option>
            <option value="CONFIG">Academic Configuration</option>
            <option value="SCHOOL">School Branding</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden text-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Event Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.map(log => (
                <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap text-[11px]">
                    {log.time || (log.timestamp ? new Date(log.timestamp).toLocaleString() : '—')}
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-800">
                    {log.userName || log.user || 'System'}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-700">
                    {log.details || log.action}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
