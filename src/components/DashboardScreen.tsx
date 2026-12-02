import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  ClipboardList,
  GraduationCap,
  MessageSquare,
  Star,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  fetchExams,
  fetchGradesAndYears,
  fetchHomework,
  fetchLessons,
  fetchMensa,
  isMensaSupported,
  localPrefs,
} from '../services/untisApi';
import { AppRoute, Exam, Homework, Lesson, MensaData } from '../types/untis';
import { getSubjectColor, gradeColor, hexToRgba } from '../utils/colors';
import { computeSubjectStats } from '../utils/grades';
import { daysBetween, formatGermanDate, parseIsoDate, todayIso } from '../utils/dates';
import { filterPlansForCurrentSeason, getCurrentMensaWeekIndex } from '../utils/mensa';

export function DashboardScreen() {
  const { session, setRoute, darkMode, subjectColors, registerKnownSubjects } = useApp();
  const [todayLessons, setTodayLessons] = useState<Lesson[]>([]);
  const [homeworkList, setHomeworkList] = useState<Homework[]>([]);
  const [upcomingExams, setUpcomingExams] = useState<Exam[]>([]);
  const [gradeAvg, setGradeAvg] = useState<number>(0);
  const [gradeSubjectsCount, setGradeSubjectsCount] = useState<number>(0);
  const [mensaData, setMensaData] = useState<MensaData | null>(null);
  const [loading, setLoading] = useState(true);

  const mensaAvailable =
    session?.isDemo ||
    (session ? isMensaSupported(session.school, session.schoolName) : false);
  const boardAvailable = session?.personType === 5;

  useEffect(() => {
    if (!session) return;
    const todayStr = todayIso();
    let cancelled = false;
    setLoading(true);

    Promise.allSettled([
      fetchLessons(session, todayStr, todayStr),
      fetchHomework(session),
      fetchExams(session),
      fetchGradesAndYears(session, null),
      mensaAvailable ? fetchMensa(session) : Promise.resolve(null),
    ]).then(([lessonsRes, hwRes, examsRes, gradesRes, mensaRes]) => {
      if (cancelled) return;

      if (lessonsRes.status === 'fulfilled') {
        setTodayLessons(lessonsRes.value);
        registerKnownSubjects(lessonsRes.value.map((l) => l.subject.shortName));
      }
      if (hwRes.status === 'fulfilled') {
        setHomeworkList(hwRes.value);
        registerKnownSubjects(hwRes.value.map((h) => h.subjectShortName));
      }
      if (examsRes.status === 'fulfilled') {
        setUpcomingExams(examsRes.value.filter((e) => !e.isPast));
      }
      if (gradesRes.status === 'fulfilled') {
        const computed = computeSubjectStats(gradesRes.value.subjects, {});
        setGradeAvg(computed.overallReal);
        setGradeSubjectsCount(gradesRes.value.subjects.length);
      }
      if (mensaRes.status === 'fulfilled' && mensaRes.value) {
        setMensaData(mensaRes.value);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [session, mensaAvailable, registerKnownSubjects]);

  const toggleHomeworkDone = (id: number) => {
    setHomeworkList((prev) => {
      const next = prev.map((h) => (h.id === id ? { ...h, isCompleted: !h.isCompleted } : h));
      localPrefs.setCompletedHomeworkIds(next.filter((h) => h.isCompleted).map((h) => h.id));
      return next;
    });
  };

  const today = todayIso();
  const hour = new Date().getHours();
  const greeting =
    hour <= 11 ? 'Guten Morgen' : hour <= 17 ? 'Guten Nachmittag' : 'Guten Abend';

  const todayFormatted = formatGermanDate(today, {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const activeLessonsCount = useMemo(
    () => todayLessons.filter((l) => l.code !== 'CANCELLED').length,
    [todayLessons],
  );
  const cancelledLessonsCount = useMemo(
    () => todayLessons.filter((l) => l.code === 'CANCELLED').length,
    [todayLessons],
  );
  const openHomework = useMemo(
    () => homeworkList.filter((h) => !h.isCompleted),
    [homeworkList],
  );
  const overdueHomeworkCount = useMemo(
    () => openHomework.filter((h) => h.dueDate < today).length,
    [openHomework, today],
  );
  const nextExam = upcomingExams[0] || null;

  const todayMensaMenus = useMemo(() => {
    if (!mensaData?.plans.length) return [];
    const seasonalPlans = filterPlansForCurrentSeason(mensaData.plans, today);
    const day = parseIsoDate(today).getDay();
    const weekdayNames: Record<number, string> = {
      1: 'Montag',
      2: 'Dienstag',
      3: 'Mittwoch',
      4: 'Donnerstag',
      5: 'Freitag',
    };
    const targetName = weekdayNames[day] || 'Montag';
    return seasonalPlans
      .map((plan) => {
        const weekIdx = getCurrentMensaWeekIndex(plan.weeks.length, today);
        const week = plan.weeks[weekIdx] || plan.weeks[0];
        const d = week?.days.find((x) => x.name === targetName) || week?.days[0];
        return d?.dish ? { planTitle: plan.title, dayName: d.name, dish: d.dish } : null;
      })
      .filter((x): x is { planTitle: string; dayName: string; dish: string } => Boolean(x));
  }, [mensaData, today]);

  const mobileSubRoutes: {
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

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-5 md:py-6 space-y-5">
      {/* Page Title & Primary CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[var(--on-surface-variant)]">
            {greeting} · {todayFormatted}
          </p>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[var(--on-surface)] mt-0.5">
            {session?.fullName || session?.className || 'Willkommen'}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setRoute('timetable')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold hover:opacity-95 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarDays className="w-4 h-4" />
            Stundenplan öffnen
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4-Column Desktop KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          onClick={() => setRoute('timetable')}
          className="bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl p-4 text-left hover:border-[var(--primary)]/50 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--on-surface-variant)]">
            <span>Stunden heute</span>
            <CalendarDays className="w-4 h-4 text-[var(--primary)]" />
          </div>
          <div className="text-2xl font-bold text-[var(--on-surface)] mt-2 tabular-nums">
            {loading ? '–' : activeLessonsCount}
          </div>
          <div className="text-[11px] text-[var(--on-surface-variant)] mt-1">
            {cancelledLessonsCount > 0
              ? `${cancelledLessonsCount} Entfall`
              : activeLessonsCount > 0
                ? `${todayLessons[0]?.startTime} – ${todayLessons[todayLessons.length - 1]?.endTime} Uhr`
                : 'Kein Unterricht'}
          </div>
        </button>

        <button
          onClick={() => setRoute('homework')}
          className="bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl p-4 text-left hover:border-[var(--primary)]/50 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--on-surface-variant)]">
            <span>Offene Aufgaben</span>
            <ClipboardList className="w-4 h-4 text-[#16A34A]" />
          </div>
          <div className="text-2xl font-bold text-[var(--on-surface)] mt-2 tabular-nums">
            {loading ? '–' : openHomework.length}
          </div>
          <div className="text-[11px] mt-1">
            {overdueHomeworkCount > 0 ? (
              <span className="text-[var(--error)] font-semibold">
                {overdueHomeworkCount} überfällig
              </span>
            ) : (
              <span className="text-[var(--on-surface-variant)]">Alles im Zeitplan</span>
            )}
          </div>
        </button>

        <button
          onClick={() => setRoute('grades')}
          className="bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl p-4 text-left hover:border-[var(--primary)]/50 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--on-surface-variant)]">
            <span>Noten-Realwert</span>
            <Star className="w-4 h-4 text-[#D97706]" />
          </div>
          <div
            className="text-2xl font-bold mt-2 tabular-nums"
            style={{
              color: gradeAvg > 0 ? gradeColor(gradeAvg, darkMode) : 'var(--on-surface)',
            }}
          >
            {loading ? '–' : gradeAvg > 0 ? gradeAvg.toFixed(2) : '–'}
          </div>
          <div className="text-[11px] text-[var(--on-surface-variant)] mt-1">
            {gradeSubjectsCount > 0 ? `Über ${gradeSubjectsCount} Fächer` : 'Keine Bewertungen'}
          </div>
        </button>

        <button
          onClick={() => setRoute('exams')}
          className="bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl p-4 text-left hover:border-[var(--primary)]/50 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--on-surface-variant)]">
            <span>Nächste Prüfung</span>
            <GraduationCap className="w-4 h-4 text-[var(--secondary)]" />
          </div>
          <div className="text-2xl font-bold text-[var(--on-surface)] mt-2 tabular-nums truncate">
            {loading
              ? '–'
              : nextExam
                ? formatGermanDate(nextExam.date, { day: '2-digit', month: '2-digit' })
                : 'Keine'}
          </div>
          <div className="text-[11px] text-[var(--on-surface-variant)] mt-1 truncate">
            {nextExam ? `${nextExam.subject} · ${nextExam.name}` : 'Aktuell keine Termine'}
          </div>
        </button>
      </div>

      {/* Main Desktop Cockpit Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (7 cols): Today's Schedule + Upcoming Exams */}
        <div className="lg:col-span-7 space-y-5">
          {/* Today's Schedule Table */}
          <section className="bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--outline-variant)] flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--on-surface)]">Heutiger Stundenplan</h2>
              <button
                onClick={() => setRoute('timetable')}
                className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                Wochenplan
              </button>
            </div>

            {todayLessons.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--on-surface-variant)]">
                {loading ? 'Lade Stundenplan…' : 'Heute stehen keine Stunden im Plan.'}
              </div>
            ) : (
              <div className="divide-y divide-[var(--outline-variant)]">
                {todayLessons.map((l, idx) => {
                  const col = getSubjectColor(l.subject.shortName, subjectColors);
                  const cancelled = l.code === 'CANCELLED';
                  const statusText =
                    cancelled
                      ? 'Entfällt'
                      : l.lessonType === 'EXAM'
                        ? 'Prüfung'
                        : l.code === 'IRREGULAR'
                          ? 'Vertretung'
                          : l.code === 'ADDITIONAL'
                            ? 'Zusatzstunde'
                            : null;

                  return (
                    <button
                      key={`${l.id}-${l.startTime}-${idx}`}
                      onClick={() => setRoute('timetable')}
                      className="w-full px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 sm:gap-3 hover:bg-[var(--surface-variant)]/40 transition text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                        <span className="font-mono-tabular text-[11px] sm:text-xs text-[var(--on-surface-variant)] w-[4.75rem] sm:w-24 shrink-0">
                          {l.startTime}–{l.endTime}
                        </span>
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded-md min-w-11 sm:min-w-14 max-w-24 sm:max-w-28 truncate text-center shrink-0"
                          style={{
                            backgroundColor: hexToRgba(col, darkMode ? 0.25 : 0.14),
                            color: darkMode ? '#FFFFFF' : col,
                          }}
                        >
                          {l.subject.shortName}
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`text-xs sm:text-sm font-semibold text-[var(--on-surface)] truncate ${
                              cancelled ? 'line-through opacity-60' : ''
                            }`}
                          >
                            {l.subject.longName}
                          </div>
                          {l.teachers.length > 0 && (
                            <div className="text-[11px] text-[var(--on-surface-variant)] truncate">
                              {l.teachers.join(', ')}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 sm:gap-3 shrink-0 text-right">
                        {statusText && (
                          <span
                            className={`text-[10px] sm:text-[11px] font-semibold ${
                              cancelled
                                ? 'text-[var(--error)]'
                                : l.lessonType === 'EXAM'
                                  ? 'text-[#D97706]'
                                  : 'text-[#16A34A]'
                            }`}
                          >
                            {statusText}
                          </span>
                        )}
                        <span className="text-[11px] sm:text-xs font-medium text-[var(--on-surface-variant)] tabular-nums min-w-[2.75rem] sm:min-w-[3.5rem]">
                          {l.rooms.length ? l.rooms.join(', ') : '–'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Upcoming Exams */}
          <section className="bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--outline-variant)] flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--on-surface)]">Anstehende Prüfungen</h2>
              <button
                onClick={() => setRoute('exams')}
                className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                Alle Prüfungen ({upcomingExams.length})
              </button>
            </div>

            {upcomingExams.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--on-surface-variant)]">
                Keine anstehenden Prüfungen eingetragen.
              </div>
            ) : (
              <div className="divide-y divide-[var(--outline-variant)]">
                {upcomingExams.slice(0, 4).map((exam, idx) => {
                  const diff = daysBetween(today, exam.date);
                  const subjCol = getSubjectColor(exam.subject || exam.name, subjectColors);
                  return (
                    <button
                      key={`${exam.id}-${exam.date}-${idx}`}
                      onClick={() => setRoute('exams')}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--surface-variant)]/40 transition text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded-md min-w-14 max-w-28 truncate text-center shrink-0"
                          style={{
                            backgroundColor: hexToRgba(subjCol, darkMode ? 0.25 : 0.14),
                            color: darkMode ? '#FFFFFF' : subjCol,
                          }}
                        >
                          {exam.subject || 'PRÜF'}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--on-surface)] truncate">
                            {exam.name}
                          </div>
                          <div className="text-[11px] text-[var(--on-surface-variant)] tabular-nums">
                            {formatGermanDate(exam.date, {
                              weekday: 'short',
                              day: '2-digit',
                              month: '2-digit',
                            })}{' '}
                            · {exam.startTime}–{exam.endTime}
                            {exam.rooms.length ? ` · Raum ${exam.rooms.join(', ')}` : ''}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold tabular-nums shrink-0 ${
                          diff <= 3 ? 'text-[#D97706]' : 'text-[var(--on-surface-variant)]'
                        }`}
                      >
                        {diff === 0 ? 'Heute' : diff === 1 ? 'Morgen' : `in ${diff} T.`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column (5 cols): Interactive Open Homework + Today's Mensa */}
        <div className="lg:col-span-5 space-y-5">
          {/* Interactive Open Homework */}
          <section className="bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--outline-variant)] flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--on-surface)]">
                Offene Aufgaben ({openHomework.length})
              </h2>
              <button
                onClick={() => setRoute('homework')}
                className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                Alle Aufgaben
              </button>
            </div>

            {openHomework.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--on-surface-variant)]">
                Keine offenen Hausaufgaben vorhanden.
              </div>
            ) : (
              <div className="divide-y divide-[var(--outline-variant)]">
                {openHomework.slice(0, 6).map((hw, idx) => {
                  const col = getSubjectColor(hw.subjectShortName, subjectColors);
                  const overdue = hw.dueDate < today;
                  return (
                    <div
                      key={`${hw.id}-${hw.dueDate}-${idx}`}
                      className="px-4 py-2.5 flex items-start gap-3 hover:bg-[var(--surface-variant)]/35 transition"
                    >
                      <button
                        type="button"
                        onClick={() => toggleHomeworkDone(hw.id)}
                        aria-label={`${hw.subjectShortName} Aufgabe als erledigt markieren`}
                        className="mt-0.5 shrink-0 text-[var(--on-surface-variant)] hover:text-[#16A34A] cursor-pointer"
                      >
                        {hw.isCompleted ? (
                          <CheckCircle2 className="w-4.5 h-4.5 text-[#16A34A]" />
                        ) : (
                          <Circle className="w-4.5 h-4.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setRoute('homework')}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[11px] font-bold"
                            style={{ color: darkMode ? '#FFFFFF' : col }}
                          >
                            {hw.subjectShortName} · {hw.subjectName}
                          </span>
                          <span
                            className={`text-[11px] font-medium tabular-nums shrink-0 ${
                              overdue
                                ? 'text-[var(--error)] font-semibold'
                                : 'text-[var(--on-surface-variant)]'
                            }`}
                          >
                            {formatGermanDate(hw.dueDate, { day: '2-digit', month: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--on-surface)] mt-0.5 leading-snug line-clamp-2">
                          {hw.text}
                        </p>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Today's Mensa Card */}
          {mensaAvailable && (
            <section className="bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--outline-variant)] flex items-center justify-between">
                <h2 className="text-sm font-bold text-[var(--on-surface)]">Mensa heute</h2>
                <button
                  onClick={() => setRoute('mensa')}
                  className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  Speiseplan
                </button>
              </div>
              {todayMensaMenus.length === 0 ? (
                <div className="p-5 text-xs text-[var(--on-surface-variant)]">
                  Für heute kein Mensamenü verfügbar.
                </div>
              ) : (
                <div className="divide-y divide-[var(--outline-variant)]">
                  {todayMensaMenus.map((m, idx) => (
                    <div key={`${m.planTitle}-${idx}`} className="px-4 py-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--tertiary)]">
                        {m.planTitle} · {m.dayName}
                      </div>
                      <p className="text-xs text-[var(--on-surface)] mt-1 leading-relaxed">
                        {m.dish}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Mobile-only quick access to secondary routes (not shown on desktop since sidebar handles them) */}
      <div className="md:hidden pt-1 pb-4">
        <div className="text-xs font-semibold text-[var(--on-surface-variant)] mb-2">
          Weitere Bereiche
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {mobileSubRoutes.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setRoute(item.id)}
                className="bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl px-3.5 py-3 flex items-center gap-2.5 text-left text-xs font-semibold text-[var(--on-surface)] cursor-pointer"
              >
                <Icon className="w-4 h-4 text-[var(--primary)] shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
