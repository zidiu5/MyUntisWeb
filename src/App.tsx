import React from 'react';
import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  Home,
  MessageSquare,
  Moon,
  Settings,
  Star,
  Sun,
  Users,
  Utensils,
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { isMensaSupported } from './services/untisApi';
import { BoardScreen } from './components/BoardScreen';
import { ClassRegScreen } from './components/ClassRegScreen';
import { DashboardScreen } from './components/DashboardScreen';
import { ExamsScreen } from './components/ExamsScreen';
import { GradesScreen } from './components/GradesScreen';
import { HomeworkScreen } from './components/HomeworkScreen';
import { LoginScreen } from './components/LoginScreen';
import { MensaScreen } from './components/MensaScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { TimetableScreen } from './components/TimetableScreen';
import { AppRoute, MainTab } from './types/untis';

const MOBILE_NAV_ITEMS: {
  id: MainTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Start', icon: Home },
  { id: 'timetable', label: 'Stundenplan', icon: CalendarDays },
  { id: 'homework', label: 'Aufgaben', icon: ClipboardList },
  { id: 'grades', label: 'Noten', icon: Star },
  { id: 'settings', label: 'Einstellungen', icon: Settings },
];

function MainShell() {
  const {
    session,
    route,
    setRoute,
    darkMode,
    toggleDarkMode,
    openAccountPicker,
    toast,
  } = useApp();

  if (!session) {
    return (
      <div className="min-h-screen w-full bg-[var(--bg)]">
        <LoginScreen />
        {toast && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[var(--on-surface)] text-[var(--surface)] text-xs font-semibold shadow-lg">
            {toast}
          </div>
        )}
      </div>
    );
  }

  const isMainTab =
    route === 'dashboard' ||
    route === 'timetable' ||
    route === 'homework' ||
    route === 'grades' ||
    route === 'settings';

  const mensaAvailable =
    session.isDemo || isMensaSupported(session.school, session.schoolName);
  const boardAvailable = session.personType === 5;

  const primarySidebarItems: {
    id: AppRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: 'Start', icon: Home },
    { id: 'timetable', label: 'Stundenplan', icon: CalendarDays },
    { id: 'homework', label: 'Aufgaben', icon: ClipboardList },
    { id: 'grades', label: 'Noten & Fehlstunden', icon: Star },
  ];

  const secondarySidebarItems: {
    id: AppRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'exams', label: 'Prüfungen', icon: GraduationCap },
    { id: 'classreg', label: 'Klassenbuch', icon: BookOpen },
    ...(mensaAvailable ? [{ id: 'mensa' as AppRoute, label: 'Mensa', icon: Utensils }] : []),
    ...(boardAvailable
      ? [{ id: 'board' as AppRoute, label: 'Schwarzes Brett', icon: MessageSquare }]
      : []),
  ];

  const renderSidebarBtn = (item: {
    id: AppRoute;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }) => {
    const Icon = item.icon;
    const active = route === item.id;
    return (
      <button
        key={item.id}
        onClick={() => setRoute(item.id)}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition cursor-pointer ${
          active
            ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)] font-bold'
            : 'text-[var(--on-surface-variant)] hover:bg-[var(--surface-variant)]/50 hover:text-[var(--on-surface)] font-medium'
        }`}
      >
        <Icon className="w-4.5 h-4.5 shrink-0" />
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  return (
    <div className="h-screen w-full bg-[var(--bg)] flex overflow-hidden">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col bg-[var(--surface)] border-r border-[var(--outline-variant)]/50">
        {/* Brand */}
        <div className="px-4 py-4 border-b border-[var(--outline-variant)]/40 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1565C0] text-white flex items-center justify-center shrink-0 shadow-xs">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-extrabold text-[var(--on-surface)] leading-tight">
              MyUntis
            </div>
            <div className="text-[11px] text-[var(--on-surface-variant)] truncate">
              {session.schoolName}
            </div>
          </div>
        </div>

        {/* Nav Groups */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div className="space-y-1">
            <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-[var(--on-surface-variant)]/80 mb-1.5">
              Alltag
            </div>
            {primarySidebarItems.map(renderSidebarBtn)}
          </div>

          <div className="space-y-1">
            <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-[var(--on-surface-variant)]/80 mb-1.5">
              Schule & Klasse
            </div>
            {secondarySidebarItems.map(renderSidebarBtn)}
          </div>

          <div className="space-y-1">
            <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-[var(--on-surface-variant)]/80 mb-1.5">
              System
            </div>
            {renderSidebarBtn({ id: 'settings', label: 'Einstellungen', icon: Settings })}
          </div>
        </div>

        {/* Footer: Dark Mode + User Profile */}
        <div className="p-3 border-t border-[var(--outline-variant)]/40 space-y-2">
          <button
            onClick={toggleDarkMode}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-[var(--on-surface-variant)] hover:bg-[var(--surface-variant)]/50 cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {darkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              {darkMode ? 'Dark Mode' : 'Light Mode'}
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-variant)] text-[var(--on-surface)]">
              {darkMode ? 'An' : 'Aus'}
            </span>
          </button>

          <button
            onClick={openAccountPicker}
            title="Konto wechseln"
            className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--surface-variant)]/40 hover:bg-[var(--surface-variant)]/70 transition text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-[var(--primary)] text-[var(--on-primary)] flex items-center justify-center font-bold text-sm shrink-0">
              {session.fullName.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-[var(--on-surface)] truncate flex items-center gap-1">
                {session.fullName}
                {session.isDemo && (
                  <span className="text-[9px] px-1 py-0.2 rounded bg-[var(--primary-container)] text-[var(--on-primary-container)]">
                    DEMO
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[var(--on-surface-variant)] truncate">
                {session.className || session.username}
              </div>
            </div>
            <Users className="w-3.5 h-3.5 text-[var(--on-surface-variant)] shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 h-full flex flex-col relative overflow-hidden">
        <main className="flex-1 overflow-y-auto">
          {route === 'dashboard' && <DashboardScreen />}
          {route === 'timetable' && <TimetableScreen />}
          {route === 'homework' && <HomeworkScreen />}
          {route === 'grades' && <GradesScreen />}
          {route === 'settings' && <SettingsScreen />}
          {route === 'exams' && <ExamsScreen />}
          {route === 'classreg' && <ClassRegScreen />}
          {route === 'mensa' && <MensaScreen />}
          {route === 'board' && <BoardScreen />}
        </main>

        {/* Mobile Bottom Navigation */}
        {isMainTab && (
          <nav className="md:hidden shrink-0 bg-[var(--surface)] border-t border-[var(--outline-variant)]/50 px-1 py-1.5 grid grid-cols-5">
            {MOBILE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setRoute(item.id)}
                  className={`flex flex-col items-center justify-center py-1 rounded-xl transition cursor-pointer ${
                    active
                      ? 'text-[var(--primary)]'
                      : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
                  }`}
                >
                  <div
                    className={`px-3 py-1 rounded-full transition ${
                      active ? 'bg-[var(--primary-container)]' : ''
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span
                    className={`text-[10px] mt-0.5 ${
                      active ? 'font-bold' : 'font-medium'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        {toast && (
          <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 md:left-auto md:right-6 md:translate-x-0 z-50 px-4 py-2 rounded-full bg-[var(--on-surface)] text-[var(--surface)] text-xs font-semibold shadow-lg">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}

export default App;
