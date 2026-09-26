/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { OfflineIndicator } from './components/OfflineIndicator';

// Views
import { LoginView } from './views/LoginView';
import { DashboardView } from './views/DashboardView';
import { StudentsView } from './views/StudentsView';
import { ClassesView } from './views/ClassesView';
import { SubjectsView } from './views/SubjectsView';
import { AssignmentsView } from './views/AssignmentsView';
import { MarksEntryView } from './views/MarksEntryView';
import { ResultsView } from './views/ResultsView';
import { ReportCardsView } from './views/ReportCardsView';
import { PromotionView } from './views/PromotionView';
import { TeachersView } from './views/TeachersView';
import { UsersView } from './views/UsersView';
import { AuditLogsView } from './views/AuditLogsView';
import { SettingsView } from './views/SettingsView';

const MainLayout: React.FC = () => {
  const { currentUser, can } = useApp();
  const [currentPage, setCurrentPage] = useState<string>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Filters passed during page transitions
  const [marksFilter, setMarksFilter] = useState<{
    className?: string;
    stream?: string;
    subject?: string;
  } | null>(null);

  const [resultsFilter, setResultsFilter] = useState<{
    className?: string;
    stream?: string;
  } | null>(null);

  const [reportStudentId, setReportStudentId] = useState<string | null>(null);

  // If not logged in, render the login view
  if (!currentUser) {
    return (
      <>
        <LoginView />
        <ToastContainer />
      </>
    );
  }

  // Cross-page navigation helper
  const handleNavigate = (page: string, filter?: Record<string, any>) => {
    if (page === 'marks' && filter) {
      setMarksFilter({
        className: filter.className,
        stream: filter.stream,
        subject: filter.subject,
      });
    }
    if (page === 'results' && filter) {
      setResultsFilter({
        className: filter.className,
        stream: filter.stream,
      });
    }
    if (page === 'reportcards' && filter?.studentId) {
      setReportStudentId(filter.studentId);
    }
    setCurrentPage(page);
  };

  const renderCurrentView = () => {
    // Role-based protection check
    if (currentPage !== 'dashboard' && !can(currentPage, 'view')) {
      return (
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
          <h2 className="text-base font-bold text-slate-800">Access Restricted</h2>
          <p className="text-xs text-slate-500 mt-1">
            Your user account ({currentUser.role}) does not have permission to access the requested module.
          </p>
          <button
            type="button"
            onClick={() => setCurrentPage('dashboard')}
            className="mt-4 px-4 py-2 bg-blue-900 text-white rounded-xl text-xs font-semibold cursor-pointer"
          >
            Return to Dashboard
          </button>
        </div>
      );
    }

    switch (currentPage) {
      case 'dashboard':
        return <DashboardView onNavigate={handleNavigate} />;
      case 'students':
        return <StudentsView />;
      case 'classes':
        return <ClassesView />;
      case 'subjects':
        return <SubjectsView />;
      case 'assignments':
        return <AssignmentsView />;
      case 'marks':
        return <MarksEntryView initialFilter={marksFilter} />;
      case 'results':
        return (
          <ResultsView
            initialFilter={resultsFilter}
            onNavigateToReport={
              can('reportcards', 'view')
                ? (studentId) => {
                    setReportStudentId(studentId);
                    setCurrentPage('reportcards');
                  }
                : undefined
            }
          />
        );
      case 'reportcards':
        return <ReportCardsView initialStudentId={reportStudentId} />;
      case 'promotion':
        return <PromotionView />;
      case 'teachers':
        return <TeachersView />;
      case 'users':
        return <UsersView />;
      case 'audit':
        return <AuditLogsView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView onNavigate={handleNavigate} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      <Header onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          currentPage={currentPage}
          onSelectPage={setCurrentPage}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            {renderCurrentView()}
          </div>
        </main>
      </div>

      <ToastContainer />
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}
