import React from 'react';
import { CalendarDays, ClipboardList, Home, Settings, Star } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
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
import { MainTab } from './types/untis';

const NAV_ITEMS: {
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
  const { session, route, setRoute, toast } = useApp();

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

  return (
    <div className="h-screen w-full bg-[var(--bg)] flex justify-center">
      <div className="w-full max-w-xl h-full flex flex-col bg-[var(--bg)] sm:border-x sm:border-[var(--outline-variant)]/40 relative overflow-hidden">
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

        {isMainTab && (
          <nav className="shrink-0 bg-[var(--surface)] border-t border-[var(--outline-variant)]/50 px-1 py-1.5 grid grid-cols-5">
            {NAV_ITEMS.map((item) => {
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
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[var(--on-surface)] text-[var(--surface)] text-xs font-semibold shadow-lg">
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
