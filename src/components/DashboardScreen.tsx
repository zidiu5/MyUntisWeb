import React from 'react';
import {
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
import { isMensaSupported } from '../services/untisApi';
import { AppRoute } from '../types/untis';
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
  const { session, setRoute } = useApp();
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
    <div className="flex flex-col min-h-full">
      {/* Gradient header */}
      <div
        className="w-full px-5 py-6 text-white shadow-md"
        style={{
          background: 'linear-gradient(180deg, #1A237E 0%, #1565C0 100%)',
        }}
      >
        <p className="text-sm text-white/85 font-medium">{greeting}</p>
        <h1 className="text-2xl font-bold mt-0.5">
          {session?.fullName || session?.className || 'Willkommen'}
        </h1>

        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-medium">
            <Calendar className="w-3.5 h-3.5" />
            {today}
          </span>
          {session?.className && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-medium">
              <Users className="w-3.5 h-3.5" />
              {session.className}
            </span>
          )}
        </div>
      </div>

      {/* Feature grid */}
      <div className="px-4 py-3">
        <h2 className="text-sm font-semibold text-[var(--on-surface-variant)] mb-3">
          Übersicht
        </h2>
        <div className="grid grid-cols-2 gap-3 pb-6">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.route}
                onClick={() => setRoute(card.route)}
                className="bg-[var(--surface)] rounded-2xl p-4 shadow-sm hover:shadow-md transition text-left flex flex-col justify-between aspect-[1.35/1] border border-[var(--outline-variant)]/40 cursor-pointer"
              >
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: `${card.color}20` }}
                >
                  <Icon className="w-6 h-6" style={{ color: card.color }} />
                </div>
                <div>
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
