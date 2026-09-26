import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Menu, LogOut, School, KeyRound, Shield, Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { UserProfileModal } from './UserProfileModal';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  onToggleSidebar: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar }) => {
  const { db, currentUser, logout, switchUser, cloudSyncStatus, syncWithCloud } = useApp();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  return (
    <>
      <header className="h-16 sticky top-0 z-20 bg-white border-b border-slate-200 shadow-2xs flex items-center justify-between px-4 sm:px-6">
        {/* Brand & Active Period */}
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleSidebar}
            className="lg:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
            aria-label="Toggle Navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          {db.school.logo ? (
            <img
              src={db.school.logo}
              alt="School Crest"
              className="w-10 h-10 object-contain rounded-lg border border-slate-200 p-0.5 shrink-0 hidden sm:block shadow-2xs bg-white"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-blue-900 text-amber-400 font-extrabold flex items-center justify-center shrink-0 hidden sm:flex text-sm shadow-2xs">
              <School className="w-5 h-5 text-white" />
            </div>
          )}

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-slate-900 text-sm sm:text-base tracking-tight truncate max-w-[200px] sm:max-w-md">
                {db.school.name || 'Masaba Secondary School'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-blue-900">
                {db.academicConfig.activeYear} • {db.academicConfig.activeTerm}
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-[11px] text-slate-500">
                CA (20%) + Exam (80%)
              </span>
            </div>
          </div>
        </div>

        {/* Right Controls: Role Switcher & User Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* In-App PWA Install Prompt */}
          <PWAInstallButton variant="header" />

          {/* Cloud Database Sync Status */}
          <button
            type="button"
            onClick={() => syncWithCloud()}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              cloudSyncStatus.state === 'synced'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                : cloudSyncStatus.state === 'syncing'
                ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
            }`}
            title={`Firebase Cloud Database: ${
              cloudSyncStatus.state === 'synced'
                ? 'Connected and synchronized in real-time. Click to sync now.'
                : cloudSyncStatus.state === 'syncing'
                ? 'Syncing changes to Firebase Cloud Database...'
                : 'Offline mode (Data safely saved locally). Click to retry connection.'
            }`}
          >
            {cloudSyncStatus.state === 'synced' ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-[11px] font-bold hidden sm:inline">Firebase Cloud Synced</span>
                <span className="text-[11px] font-bold sm:hidden">Synced</span>
              </>
            ) : cloudSyncStatus.state === 'syncing' ? (
              <>
                <RefreshCw className="w-3 h-3 text-amber-600 animate-spin" />
                <span className="text-[11px] font-bold">Syncing...</span>
              </>
            ) : (
              <>
                <CloudOff className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-[11px] font-bold hidden sm:inline">Offline / Local</span>
                <span className="text-[11px] font-bold sm:hidden">Offline</span>
              </>
            )}
          </button>

          {/* Quick Role Switcher for system demonstration / multi-role testing */}
          {db.users.length > 1 && (
            <div className="hidden md:flex items-center gap-1.5 text-xs">
              <span className="text-[11px] text-slate-400 font-semibold">Switch Account:</span>
              <select
                value={currentUser?.id || ''}
                onChange={(e) => switchUser(e.target.value)}
                className="py-1 px-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer focus:outline-hidden focus:ring-1 focus:ring-blue-600"
              >
                {db.users.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* User Card with clickable Profile & Change Password */}
          <button
            type="button"
            onClick={() => setIsProfileModalOpen(true)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50/70 hover:border-blue-200 transition-colors text-xs text-slate-700 cursor-pointer group"
            title="My Profile & Change Password"
          >
            {currentUser?.photo ? (
              <img
                src={currentUser.photo}
                alt={currentUser.name}
                className="w-7 h-7 rounded-full object-cover border-2 border-blue-600 shrink-0 group-hover:scale-105 transition-transform"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-blue-900 text-white font-bold flex items-center justify-center text-xs shrink-0 group-hover:bg-blue-800 transition-colors">
                {currentUser?.name?.[0] || 'U'}
              </div>
            )}
            <div className="text-left hidden sm:block leading-tight">
              <p className="font-bold text-slate-800 text-xs truncate max-w-[120px] group-hover:text-blue-900">
                {currentUser?.name}
              </p>
              <span className="text-[10px] font-semibold text-blue-800 inline-block">
                {currentUser?.role}
              </span>
            </div>
            <KeyRound className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-700 ml-0.5 shrink-0 hidden sm:block" />
          </button>

          {/* Logout */}
          <button
            onClick={logout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-slate-600 hover:text-red-700 hover:bg-red-50 text-xs font-semibold transition-colors cursor-pointer"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* User Profile & Password Modal */}
      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </>
  );
};
