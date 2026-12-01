import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  MessageSquare,
  Settings,
  Star,
  Users,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchHomework, fetchLessons, isMensaSupported } from '../services/untisApi';
import { AppRoute, Homework, Lesson } from '../types/untis';
import { getSubjectColor, hexToRgba } from '../utils/colors';
import { formatGermanDate, todayIso } from '../utils/dates';

interface FeatureCard {
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  color: string;
  route: AppRoute;
}

const BASE_CARDS: FeatureCard[] = [
  {
    title: 'Stundenplan',
    subtitle: 'Woche & Monat',
    icon: CalendarDays,
    color: '#1565C0',
    route: 'timetable',
  },
  {
    title: 'Aufgaben',
    subtitle: 'Hausaufgaben',
    icon: ClipboardList,
    color: '#2E7D32',
    route: 'homework',
  },
  {
    title: 'Noten',
    subtitle: 'Beurteilungen',
    icon: Star,
    color: '#E65100',
    route: 'grades',
  },
  {
    title: 'Prüfungen',
    subtitle: 'Alle Tests & SAs',
    icon: GraduationCap,
    color: '#6A1B9A',
    route: 'exams',
  },
  {
    title: 'Klassenbuch',
    subtitle: 'Einträge',
    icon: BookOpen,
    color: '#AD1457',
    route: 'classreg',
  },
];

const MENSA_CARD: FeatureCard = {
  title: 'Mensa',
  subtitle: 'Speiseplan',
  icon: Utensils,
  color: '#00796B',
  route: 'mensa',
};

const BOARD_CARD: FeatureCard = {
  title: 'Schwarzes Brett',
  subtitle: 'Klasse teilen',
  icon: MessageSquare,
  color: '#6A1B9A',
  route: 'board',
};

const SETTINGS_CARD: FeatureCard = {
  title: 'Einstellungen',
  subtitle: 'Dark Mode, Farben',
  icon: Settings,
  color: '#37474F',
  route: 'settings',
};

export function DashboardScreen() {
  const { session, setRoute, darkMode, subjectColors } = useApp();
  const [todayLessons, setTodayLessons] = useState<Lesson[]>([]);
  const [openHomework, setOpenHomework] = useState<Homework[]>([]);

  useEffect(() => {
    if (!session) return;
    const todayStr = todayIso();
    let cancelled = false;
    fetchLessons(session, todayStr, todayStr)
      .then((list) => {
        if (!cancelled) setTodayLessons(list);
      })
      .catch(() => {});
    fetchHomework(session)
      .then((list) => {
        if (!cancelled) setOpenHomework(list.filter((h) => !h.isCompleted).slice(0, 4));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session]);

  const hour = new Date().getHours();
  const greeting =
    hour <= 11 ? 'Guten Morgen' : hour <= 17 ? 'Guten Nachmittag' : 'Guten Abend';

  const today = formatGermanDate(todayIso(), {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const mensaAvailable =
    session?.isDemo ||
    (session ? isMensaSupported(session.school, session.schoolName) : false);
  const boardAvailable = session?.personType === 5;

  const cards: FeatureCard[] = [
    ...BASE_CARDS,
    ...(mensaAvailable ? [MENSA_CARD] : []),
    ...(boardAvailable ? [BOARD_CARD] : []),
    SETTINGS_CARD,
  ];

  return (
    <div className="flex flex-col min-h-full max-w-6xl mx-auto md:px-6 md:py-6 gap-5">
      {/* Hero Header */}
      <div
        className="w-full px-5 py-6 md:px-7 md:py-7 md:rounded-3xl text-white shadow-md flex flex-col md:flex-row md:items-center md:justify-between gap-4"
        style={{
          background: 'linear-gradient(135deg, #1A237E 0%, #1565C0 100%)',
        }}
      >
        <div>
          <p className="text-sm text-white/85 font-medium">{greeting}</p>
          <h1 className="text-2xl md:text-3xl font-bold mt-0.5">
            {session?.fullName || session?.className || 'Willkommen'}
          </h1>

          <div className="flex flex-wrap items-center gap-2 mt-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-medium">
              <Calendar className="w-3.5 h-3.5" />
              {today}
            </span>
            {session?.className && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-medium">
                <Users className="w-3.5 h-3.5" />
                {session.className}
              </span>
            )}
          </div>
        </div>

        <button
          onClick={() => setRoute('timetable')}
          className="self-start md:self-center inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 transition text-xs font-bold cursor-pointer"
        >
          Stundenplan öffnen
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Live Summary Widgets (Today's Timetable + Open Homework) */}
      <div className="px-4 md:px-0 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[var(--surface)] rounded-2xl p-4 border border-[var(--outline-variant)]/50 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[var(--on-surface)]">Heute im Stundenplan</h2>
            <button
              onClick={() => setRoute('timetable')}
              className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
            >
              Alle anzeigen
            </button>
          </div>
          {todayLessons.length === 0 ? (
            <p className="text-xs text-[var(--on-surface-variant)] py-3">
              Heute stehen keine Stunden im Plan.
            </p>
          ) : (
            <div className="space-y-2">
              {todayLessons.slice(0, 5).map((l) => {
                const col = getSubjectColor(l.subject.shortName, subjectColors);
                return (
                  <div
                    key={l.id}
                    onClick={() => setRoute('timetable')}
                    className="flex items-center justify-between gap-3 py-1.5 px-2.5 rounded-xl bg-[var(--surface-variant)]/30 hover:bg-[var(--surface-variant)]/55 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xs font-semibold text-[var(--on-surface-variant)] w-24 shrink-0">
                        {l.startTime} – {l.endTime}
                      </span>
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-lg shrink-0"
                        style={{
                          backgroundColor: hexToRgba(col, darkMode ? 0.28 : 0.14),
                          color: darkMode ? '#FFFFFF' : col,
                        }}
                      >
                        {l.subject.shortName}
                      </span>
                      <span
                        className={`text-xs font-semibold text-[var(--on-surface)] truncate ${
                          l.code === 'CANCELLED' ? 'line-through opacity-60' : ''
                        }`}
                      >
                        {l.subject.longName}
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--on-surface-variant)] shrink-0">
                      {l.rooms.join(', ')}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[var(--surface)] rounded-2xl p-4 border border-[var(--outline-variant)]/50 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[var(--on-surface)]">Offene Aufgaben</h2>
            <button
              onClick={() => setRoute('homework')}
              className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
            >
              Alle Aufgaben
            </button>
          </div>
          {openHomework.length === 0 ? (
            <p className="text-xs text-[var(--on-surface-variant)] py-3">
              Keine offenen Hausaufgaben.
            </p>
          ) : (
            <div className="space-y-2">
              {openHomework.map((hw) => {
                const col = getSubjectColor(hw.subjectShortName, subjectColors);
                return (
                  <div
                    key={hw.id}
                    onClick={() => setRoute('homework')}
                    className="flex items-center justify-between gap-3 py-1.5 px-2.5 rounded-xl bg-[var(--surface-variant)]/30 hover:bg-[var(--surface-variant)]/55 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-lg shrink-0"
                        style={{
                          backgroundColor: hexToRgba(col, darkMode ? 0.28 : 0.14),
                          color: darkMode ? '#FFFFFF' : col,
                        }}
                      >
                        {hw.subjectShortName}
                      </span>
                      <span className="text-xs text-[var(--on-surface)] truncate">{hw.text}</span>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--on-surface-variant)] shrink-0">
                      {formatGermanDate(hw.dueDate, { day: '2-digit', month: '2-digit' })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Module Grid */}
      <div className="px-4 md:px-0 pb-6">
        <h2 className="text-sm font-semibold text-[var(--on-surface-variant)] mb-3">
          Bereiche
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.route}
                onClick={() => setRoute(card.route)}
                className="bg-[var(--surface)] rounded-2xl p-4 shadow-xs hover:shadow-md transition text-left flex flex-col justify-between min-h-[116px] border border-[var(--outline-variant)]/50 cursor-pointer"
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: `${card.color}20` }}
                >
                  <Icon className="w-6 h-6" style={{ color: card.color }} />
                </div>
                <div className="mt-3">
                  <div className="text-sm font-bold text-[var(--on-surface)]">{card.title}</div>
                  <div className="text-xs text-[var(--on-surface-variant)]">{card.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
