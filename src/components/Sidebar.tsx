import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserProfileModal } from './UserProfileModal';
import { PWAInstallButton } from './PWAInstallButton';
import {
  LayoutDashboard,
  GraduationCap,
  School,
  BookOpen,
  BookMarked,
  PenLine,
  Calculator,
  Award,
  UserCheck,
  Users,
  KeyRound,
  History,
  Settings,
  X,
} from 'lucide-react';

interface SidebarProps {
  currentPage: string;
  onSelectPage: (page: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  resource: string;
  badge?: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({ currentPage, onSelectPage, isOpen, onClose }) => {
  const { db, currentUser, can } = useApp();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const sections: NavSection[] = React.useMemo(() => {
    const role = currentUser?.role;

    if (role === 'Teacher') {
      return [
        {
          title: 'TEACHING DESK',
          items: [
            { id: 'dashboard', label: 'My Teaching Desk', icon: LayoutDashboard, resource: 'dashboard' },
            { id: 'marks', label: 'Enter Marks (CA & Exam)', icon: PenLine, resource: 'marks', badge: 'Active' },
            { id: 'results', label: 'My Subject Results', icon: Calculator, resource: 'results' },
            { id: 'students', label: 'My Students Roll', icon: GraduationCap, resource: 'students' },
          ],
        },
      ];
    }

    if (role === 'DOS') {
      return [
        {
          title: 'ACADEMIC OVERSIGHT',
          items: [
            { id: 'dashboard', label: 'Academic Desk (DOS)', icon: LayoutDashboard, resource: 'dashboard' },
            { id: 'students', label: 'Students & Admissions', icon: GraduationCap, resource: 'students' },
            { id: 'assignments', label: 'Teacher Allocations', icon: BookMarked, resource: 'assignments' },
            { id: 'classes', label: 'Classes & Streams', icon: School, resource: 'classes' },
            { id: 'subjects', label: 'Curriculum Subjects', icon: BookOpen, resource: 'subjects' },
          ],
        },
        {
          title: 'ASSESSMENT & RESULTS',
          items: [
            { id: 'marks', label: 'Marks Verification', icon: PenLine, resource: 'marks' },
            { id: 'results', label: 'Results & Broadsheets', icon: Calculator, resource: 'results' },
            { id: 'reportcards', label: 'Issue Report Cards', icon: Award, resource: 'reportcards' },
            { id: 'promotion', label: 'Student Promotion & Transfer', icon: UserCheck, resource: 'promotion' },
            { id: 'teachers', label: 'Teaching Faculty', icon: Users, resource: 'teachers' },
          ],
        },
      ];
    }

    if (role === 'Head Teacher') {
      return [
        {
          title: 'EXECUTIVE DESK',
          items: [
            { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard, resource: 'dashboard' },
          ],
        },
        {
          title: 'ACADEMIC REPORTS',
          items: [
            { id: 'results', label: 'Class Broadsheets & Ranks', icon: Calculator, resource: 'results' },
            { id: 'reportcards', label: 'Executive Report Cards', icon: Award, resource: 'reportcards', badge: 'Sign-off' },
            { id: 'promotion', label: 'Student Promotion Review', icon: UserCheck, resource: 'promotion' },
          ],
        },
        {
          title: 'INSTITUTIONAL RECORDS',
          items: [
            { id: 'students', label: 'Student Enrollment Roll', icon: GraduationCap, resource: 'students' },
            { id: 'teachers', label: 'Teaching Staff', icon: Users, resource: 'teachers' },
            { id: 'classes', label: 'Classes & Streams', icon: School, resource: 'classes' },
            { id: 'settings', label: 'School Settings', icon: Settings, resource: 'settings' },
            { id: 'audit', label: 'System Audit Logs', icon: History, resource: 'audit' },
          ],
        },
      ];
    }

    if (role === 'Examination Officer') {
      return [
        {
          title: 'ASSESSMENT HUB',
          items: [
            { id: 'dashboard', label: 'Assessment Dashboard', icon: LayoutDashboard, resource: 'dashboard' },
            { id: 'marks', label: 'Marks Collection (CA & Exam)', icon: PenLine, resource: 'marks' },
            { id: 'results', label: 'Class Broadsheets', icon: Calculator, resource: 'results' },
          ],
        },
        {
          title: 'CURRICULUM ROSTER',
          items: [
            { id: 'students', label: 'Registered Candidates', icon: GraduationCap, resource: 'students' },
            { id: 'classes', label: 'Class Lists', icon: School, resource: 'classes' },
            { id: 'subjects', label: 'Subjects List', icon: BookOpen, resource: 'subjects' },
          ],
        },
      ];
    }

    // Default / Administrator
    return [
      {
        title: 'CORE WORKFLOW',
        items: [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, resource: 'dashboard' },
          { id: 'marks', label: 'Marks Entry (CA & Exam)', icon: PenLine, resource: 'marks' },
          { id: 'results', label: 'Results & Broadsheets', icon: Calculator, resource: 'results' },
          { id: 'reportcards', label: 'Report Cards', icon: Award, resource: 'reportcards' },
          { id: 'promotion', label: 'Promotion & Transfer', icon: UserCheck, resource: 'promotion' },
        ],
      },
      {
        title: 'ACADEMIC CONFIGURATION',
        items: [
          { id: 'students', label: 'Students & Admissions', icon: GraduationCap, resource: 'students' },
          { id: 'classes', label: 'Classes & Streams', icon: School, resource: 'classes' },
          { id: 'subjects', label: 'Curriculum Subjects', icon: BookOpen, resource: 'subjects' },
          { id: 'assignments', label: 'Teacher Allocations', icon: BookMarked, resource: 'assignments' },
        ],
      },
      {
        title: 'MANAGEMENT & SECURITY',
        items: [
          { id: 'teachers', label: 'Teachers', icon: Users, resource: 'teachers' },
          { id: 'users', label: 'User Accounts & Roles', icon: KeyRound, resource: 'users' },
          { id: 'settings', label: 'School & Academic Settings', icon: Settings, resource: 'settings' },
          { id: 'audit', label: 'Audit Trail', icon: History, resource: 'audit' },
        ],
      },
    ];
  }, [currentUser?.role]);

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/60 z-30 lg:hidden backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-64 bg-slate-950 text-slate-100 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static border-r border-slate-800 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {db.school.logo ? (
              <img
                src={db.school.logo}
                alt="School Logo"
                className="w-9 h-9 object-contain rounded-lg bg-white p-0.5 shadow-xs"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-blue-900 text-amber-400 font-extrabold flex items-center justify-center text-sm shadow-xs border border-blue-700">
                <School className="w-5 h-5 text-white" />
              </div>
            )}
            <div className="leading-tight">
              <span className="font-extrabold text-sm tracking-wide text-white block truncate max-w-[150px]">
                {db.school.name || 'Masaba Secondary School'}
              </span>
              <span className="text-[11px] text-amber-400 font-medium tracking-tight">
                Academic Management
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Card with Photo & Password Change */}
        <div className="px-4 py-3 bg-slate-900/70 border-b border-slate-800 text-xs">
          <div className="flex items-center gap-2.5">
            {currentUser?.photo ? (
              <img
                src={currentUser.photo}
                alt={currentUser.name}
                className="w-8 h-8 rounded-full object-cover border-2 border-amber-400 shrink-0 shadow-xs"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-blue-900 text-white font-bold flex items-center justify-center text-xs shrink-0 border border-slate-700 shadow-xs">
                {currentUser?.name?.[0] || 'U'}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-slate-200 text-xs truncate">
                {currentUser?.name || 'User'}
              </p>
              <span className="text-[10px] font-bold text-amber-400 block truncate">
                {currentUser?.role}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              className="p-1.5 text-slate-400 hover:text-amber-300 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              title="My Profile & Change Password"
            >
              <KeyRound className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {sections.map(section => {
            const accessibleItems = section.items.filter(item => {
              if (item.id === 'dashboard') return true;
              return can(item.resource, 'view');
            });

            if (accessibleItems.length === 0) return null;

            return (
              <div key={section.title} className="space-y-1">
                <div className="px-3 py-1 text-[10px] font-black text-slate-400 uppercase tracking-wider">
                  {section.title}
                </div>
                {accessibleItems.map(item => {
                  const Icon = item.icon;
                  const isActive = currentPage === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        onSelectPage(item.id);
                        onClose();
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-blue-600 text-white shadow-xs font-bold'
                          : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-300' : 'text-slate-400'}`} />
                        <span className="truncate">{item.label}</span>
                      </div>
                      {item.badge && (
                        <span
                          className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                            isActive
                              ? 'bg-blue-800 text-amber-200'
                              : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* PWA App Install Button */}
        <div className="px-3 py-2 border-t border-slate-800">
          <PWAInstallButton variant="sidebar" />
        </div>

        {/* Footer with Active Academic Year & Term */}
        <div className="p-3 border-t border-slate-800 text-center">
          <p className="text-[11px] font-bold text-amber-400">
            {db.academicConfig.activeYear} • {db.academicConfig.activeTerm}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">
            CA (20%) + Exam (80%) = 100%
          </p>
        </div>
      </aside>

      {/* User Profile & Password Modal */}
      <UserProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
    </>
  );
};
