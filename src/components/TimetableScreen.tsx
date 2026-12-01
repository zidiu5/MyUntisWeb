import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  GraduationCap,
  MapPin,
  RefreshCw,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchLessonDetail, fetchLessons } from '../services/untisApi';
import { Lesson, LessonDetail } from '../types/untis';
import { getSubjectColor, hexToRgba } from '../utils/colors';
import {
  addDays,
  formatGermanDate,
  getIsoWeek,
  isWeekend,
  mondayOf,
  parseIsoDate,
  timeToMinutes,
  toIsoDate,
  todayIso,
} from '../utils/dates';

type ViewMode = 'day' | 'week' | 'month';

interface PositionedLesson {
  lesson: Lesson;
  col: number;
  totalCols: number;
}

function groupSideBySide(dayLessons: Lesson[]): PositionedLesson[] {
  const sorted = [...dayLessons].sort((a, b) => {
    const d = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
    return d !== 0 ? d : timeToMinutes(a.endTime) - timeToMinutes(b.endTime);
  });
  if (sorted.length === 0) return [];

  const clusters: Lesson[][] = [];
  let currentCluster: Lesson[] = [];
  let clusterEnd = -1;

  for (const l of sorted) {
    const start = timeToMinutes(l.startTime);
    const end = timeToMinutes(l.endTime);
    if (currentCluster.length === 0 || start < clusterEnd) {
      currentCluster.push(l);
      clusterEnd = Math.max(clusterEnd, end);
    } else {
      clusters.push(currentCluster);
      currentCluster = [l];
      clusterEnd = end;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  const positioned: PositionedLesson[] = [];
  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const assignments: { lesson: Lesson; col: number }[] = [];
    for (const l of cluster) {
      const start = timeToMinutes(l.startTime);
      const end = timeToMinutes(l.endTime);
      let col = colEnds.findIndex((cEnd) => cEnd <= start);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(end);
      } else {
        colEnds[col] = end;
      }
      assignments.push({ lesson: l, col });
    }
    const totalCols = Math.max(1, colEnds.length);
    for (const a of assignments) {
      positioned.push({ lesson: a.lesson, col: a.col, totalCols });
    }
  }
  return positioned;
}

function statusOuterColor(lesson: Lesson): string | null {
  if (lesson.code === 'CANCELLED') return '#FF4444';
  if (lesson.lessonType === 'EXAM') return '#FFD600';
  if (lesson.code === 'IRREGULAR' || lesson.code === 'ADDITIONAL') return '#44FF88';
  return null;
}

function statusLabel(lesson: Lesson): { text: string; color: string } | null {
  if (lesson.code === 'CANCELLED') return { text: 'Entfällt', color: '#FF4444' };
  if (lesson.lessonType === 'EXAM') return { text: 'Prüfung', color: '#D4A000' };
  if (lesson.code === 'ADDITIONAL') return { text: 'Zusatzstunde', color: '#1B9E5A' };
  if (lesson.code === 'IRREGULAR') return { text: 'Vertretung / Geändert', color: '#1B9E5A' };
  return null;
}

export function TimetableScreen() {
  const { session, darkMode, subjectColors, registerKnownSubjects } = useApp();
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [selectedDate, setSelectedDate] = useState<string>(() => todayIso());
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [detailLesson, setDetailLesson] = useState<Lesson | null>(null);
  const [detailData, setDetailData] = useState<LessonDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const range = useMemo(() => {
    if (viewMode === 'day') {
      return { start: selectedDate, end: selectedDate };
    }
    if (viewMode === 'week') {
      const mon = mondayOf(selectedDate);
      return { start: mon, end: addDays(mon, 5) };
    }
    const d = parseIsoDate(selectedDate);
    const first = new Date(d.getFullYear(), d.getMonth(), 1);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return { start: toIsoDate(first), end: toIsoDate(last) };
  }, [viewMode, selectedDate]);

  const loadTimetable = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLessons(session, range.start, range.end);
      setLessons(data);
      registerKnownSubjects(data.map((l) => l.subject.shortName));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Fehler beim Laden');
    } finally {
      setLoading(false);
    }
  }, [session, range.start, range.end, registerKnownSubjects]);

  useEffect(() => {
    loadTimetable();
  }, [loadTimetable]);

  const openLessonDetail = async (lesson: Lesson) => {
    setDetailLesson(lesson);
    setDetailData(null);
    setDetailError(null);
    if (!session) return;
    setDetailLoading(true);
    try {
      const d = await fetchLessonDetail(session, lesson);
      setDetailData(d);
    } catch (e: unknown) {
      setDetailError(e instanceof Error ? e.message : 'Details nicht verfügbar');
    } finally {
      setDetailLoading(false);
    }
  };

  const stepDate = (dir: -1 | 1) => {
    if (viewMode === 'day') {
      setSelectedDate((d) => addDays(d, dir));
    } else if (viewMode === 'week') {
      setSelectedDate((d) => addDays(d, dir * 7));
    } else {
      const d = parseIsoDate(selectedDate);
      d.setMonth(d.getMonth() + dir);
      setSelectedDate(toIsoDate(d));
    }
  };

  const headerTitle = useMemo(() => {
    if (viewMode === 'day') {
      return formatGermanDate(selectedDate, {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    }
    if (viewMode === 'week') {
      const mon = mondayOf(selectedDate);
      const fri = addDays(mon, 4);
      const kw = getIsoWeek(mon);
      const fMon = formatGermanDate(mon, { day: '2-digit', month: '2-digit' });
      const fFri = formatGermanDate(fri, { day: '2-digit', month: '2-digit' });
      return `KW ${kw} · ${fMon} – ${fFri}`;
    }
    return formatGermanDate(selectedDate, { month: 'long', year: 'numeric' });
  }, [viewMode, selectedDate]);

  const today = todayIso();

  return (
    <div className="flex flex-col h-full">
      {/* Top header & controls */}
      <div className="bg-[var(--surface)] border-b border-[var(--outline-variant)]/50 px-4 md:px-6 pt-3 pb-2.5 md:py-3 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">Stundenplan</h1>
            <div className="flex items-center gap-1.5 md:hidden">
              {selectedDate !== today && (
                <button
                  onClick={() => setSelectedDate(today)}
                  className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--primary-container)] text-[var(--on-primary-container)] cursor-pointer"
                >
                  Heute
                </button>
              )}
              <button
                onClick={loadTimetable}
                disabled={loading}
                aria-label="Aktualisieren"
                className="p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 md:gap-4">
            {/* View switcher */}
            <div className="grid grid-cols-3 bg-[var(--surface-variant)]/60 p-1 rounded-xl md:w-56">
              {(
                [
                  { id: 'day', label: 'Tag' },
                  { id: 'week', label: 'Woche' },
                  { id: 'month', label: 'Monat' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setViewMode(tab.id)}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    viewMode === tab.id
                      ? 'bg-[var(--surface)] text-[var(--primary)] shadow-sm'
                      : 'text-[var(--on-surface-variant)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Date stepper */}
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => stepDate(-1)}
                aria-label="Zurück"
                className="p-1.5 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface)] cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-sm font-semibold text-[var(--on-surface)] min-w-[155px] text-center">
                {headerTitle}
              </span>
              <button
                onClick={() => stepDate(1)}
                aria-label="Vorwärts"
                className="p-1.5 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface)] cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="hidden md:flex items-center gap-1.5">
              {selectedDate !== today && (
                <button
                  onClick={() => setSelectedDate(today)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--primary-container)] text-[var(--on-primary-container)] cursor-pointer"
                >
                  Heute
                </button>
              )}
              <button
                onClick={loadTimetable}
                disabled={loading}
                aria-label="Aktualisieren"
                className="p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-3 md:px-6 py-4">
        <div className="max-w-6xl mx-auto">
          {error && (
            <div className="bg-[var(--error-container)] text-[var(--on-error-container)] rounded-2xl p-3 text-xs mb-3 flex items-center justify-between">
              <span>{error}</span>
              <button onClick={loadTimetable} className="font-bold underline ml-2 cursor-pointer">
                Erneut
              </button>
            </div>
          )}

          {viewMode === 'week' && (
            <WeekGridView
              mondayIso={mondayOf(selectedDate)}
              lessons={lessons}
              darkMode={darkMode}
              subjectColors={subjectColors}
              today={today}
              onSelectLesson={openLessonDetail}
              onSelectDay={(d) => {
                setSelectedDate(d);
                setViewMode('day');
              }}
            />
          )}

          {viewMode === 'day' && (
            <DayView
              date={selectedDate}
              lessons={lessons.filter((l) => l.date === selectedDate)}
              darkMode={darkMode}
              subjectColors={subjectColors}
              loading={loading}
              onSelectLesson={openLessonDetail}
            />
          )}

          {viewMode === 'month' && (
            <MonthView
              selectedDate={selectedDate}
              today={today}
              lessons={lessons}
              darkMode={darkMode}
              subjectColors={subjectColors}
              onSelectDay={(d) => {
                setSelectedDate(d);
                setViewMode('day');
              }}
            />
          )}
        </div>
      </div>

      {/* Lesson Detail Modal */}
      {detailLesson && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setDetailLesson(null)}
        >
          <div
            className="bg-[var(--surface)] w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl max-h-[85vh] overflow-y-auto border border-[var(--outline-variant)]/50"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const subjCol = getSubjectColor(detailLesson.subject.shortName, subjectColors);
              const badge = statusLabel(detailLesson);
              const teachers = detailData?.teachers?.length
                ? detailData.teachers
                : detailLesson.teachers;
              const rooms = detailData?.rooms?.length ? detailData.rooms : detailLesson.rooms;
              return (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-sm shrink-0"
                        style={{ backgroundColor: subjCol }}
                      >
                        {detailLesson.subject.shortName}
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-[var(--on-surface)]">
                          {detailData?.subjectLongName || detailLesson.subject.longName}
                        </h2>
                        <p className="text-xs text-[var(--on-surface-variant)]">
                          {formatGermanDate(detailLesson.date, {
                            weekday: 'long',
                            day: '2-digit',
                            month: 'long',
                          })}{' '}
                          · {detailLesson.startTime} – {detailLesson.endTime}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setDetailLesson(null)}
                      aria-label="Schließen"
                      className="p-1.5 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {badge && (
                    <div className="mt-3">
                      <span
                        className="inline-block text-xs font-semibold px-2.5 py-1 rounded-lg"
                        style={{
                          backgroundColor: hexToRgba(badge.color, 0.16),
                          color: badge.color,
                        }}
                      >
                        {badge.text}
                      </span>
                    </div>
                  )}

                  <div className="mt-4 space-y-2.5 text-sm">
                    <div className="flex items-center gap-2.5 text-[var(--on-surface)]">
                      <User className="w-4 h-4 text-[var(--on-surface-variant)] shrink-0" />
                      <span>{teachers.length ? teachers.join(', ') : 'Keine Lehrperson'}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-[var(--on-surface)]">
                      <MapPin className="w-4 h-4 text-[var(--on-surface-variant)] shrink-0" />
                      <span>{rooms.length ? `Raum ${rooms.join(', ')}` : 'Kein Raum'}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-[var(--on-surface)]">
                      <Clock className="w-4 h-4 text-[var(--on-surface-variant)] shrink-0" />
                      <span>
                        {detailLesson.startTime} – {detailLesson.endTime} Uhr
                      </span>
                    </div>
                  </div>

                  {detailLoading && (
                    <p className="text-xs text-[var(--on-surface-variant)] mt-4">Lade Details…</p>
                  )}

                  {detailError && !detailLoading && (
                    <p className="text-xs text-[var(--on-surface-variant)] mt-4">{detailError}</p>
                  )}

                  {detailData && (
                    <div className="mt-4 space-y-2.5">
                      {detailData.substText && (
                        <div className="rounded-xl p-3 bg-[#44FF88]/15 border border-[#44FF88]/40 text-xs">
                          <div className="font-bold text-[var(--on-surface)] mb-0.5">
                            Vertretungshinweis
                          </div>
                          <div className="text-[var(--on-surface-variant)]">
                            {detailData.substText}
                          </div>
                        </div>
                      )}
                      {detailData.examName && (
                        <div className="rounded-xl p-3 bg-[#FFD600]/15 border border-[#FFD600]/50 text-xs">
                          <div className="font-bold text-[var(--on-surface)] flex items-center gap-1.5 mb-0.5">
                            <GraduationCap className="w-3.5 h-3.5" />
                            {detailData.examName}
                          </div>
                          {detailData.examDescription && (
                            <div className="text-[var(--on-surface-variant)]">
                              {detailData.examDescription}
                            </div>
                          )}
                        </div>
                      )}
                      {detailData.teachingContent && (
                        <div className="rounded-xl p-3 bg-[var(--surface-variant)]/45 text-xs">
                          <div className="font-bold text-[var(--on-surface)] flex items-center gap-1.5 mb-0.5">
                            <BookOpen className="w-3.5 h-3.5" />
                            Lehrstoff
                          </div>
                          <div className="text-[var(--on-surface-variant)]">
                            {detailData.teachingContent}
                          </div>
                        </div>
                      )}
                      {detailData.homeworkText && (
                        <div className="rounded-xl p-3 bg-[var(--primary-container)]/40 text-xs">
                          <div className="font-bold text-[var(--on-surface)] flex items-center gap-1.5 mb-0.5">
                            <FileText className="w-3.5 h-3.5" />
                            Hausaufgabe
                          </div>
                          <div className="text-[var(--on-surface-variant)]">
                            {detailData.homeworkText}
                          </div>
                        </div>
                      )}
                      {detailData.lessonText && (
                        <div className="rounded-xl p-3 bg-[var(--surface-variant)]/35 text-xs">
                          <div className="font-bold text-[var(--on-surface)] mb-0.5">Info</div>
                          <div className="text-[var(--on-surface-variant)]">
                            {detailData.lessonText}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

function WeekGridView({
  mondayIso: mon,
  lessons,
  darkMode,
  subjectColors,
  today,
  onSelectLesson,
  onSelectDay,
}: {
  mondayIso: string;
  lessons: Lesson[];
  darkMode: boolean;
  subjectColors: Record<string, string>;
  today: string;
  onSelectLesson: (l: Lesson) => void;
  onSelectDay: (iso: string) => void;
}) {
  const satIso = addDays(mon, 5);
  const hasSat = lessons.some((l) => l.date === satIso);
  const dayCount = hasSat ? 6 : 5;
  const days = Array.from({ length: dayCount }, (_, i) => addDays(mon, i));
  const dayLabels = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const dayShort = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

  const { minMin, maxMin } = useMemo(() => {
    if (lessons.length === 0) return { minMin: 7 * 60 + 30, maxMin: 15 * 60 + 30 };
    let lo = 24 * 60;
    let hi = 0;
    for (const l of lessons) {
      lo = Math.min(lo, timeToMinutes(l.startTime));
      hi = Math.max(hi, timeToMinutes(l.endTime));
    }
    return {
      minMin: Math.min(lo, 7 * 60 + 45),
      maxMin: Math.max(hi, 13 * 60 + 30),
    };
  }, [lessons]);

  const pxPerMin = 1.2;
  const totalHeight = Math.max(480, (maxMin - minMin) * pxPerMin + 16);

  const hourMarks = useMemo(() => {
    const startH = Math.ceil(minMin / 60);
    const endH = Math.floor(maxMin / 60);
    const marks: number[] = [];
    for (let h = startH; h <= endH; h++) marks.push(h * 60);
    return marks;
  }, [minMin, maxMin]);

  return (
    <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 overflow-hidden shadow-xs">
      <div className="flex border-b border-[var(--outline-variant)]/50 bg-[var(--surface)]">
        <div className="w-11 md:w-14 shrink-0" />
        <div
          className="flex-1 grid"
          style={{ gridTemplateColumns: `repeat(${dayCount}, minmax(0, 1fr))` }}
        >
          {days.map((d, idx) => {
            const isToday = d === today;
            return (
              <button
                key={d}
                onClick={() => onSelectDay(d)}
                className={`py-2.5 text-center border-l border-[var(--outline-variant)]/35 cursor-pointer hover:bg-[var(--surface-variant)]/30 ${
                  isToday ? 'bg-[var(--primary)]/10' : ''
                }`}
              >
                <div
                  className={`text-xs font-bold ${
                    isToday ? 'text-[var(--primary)]' : 'text-[var(--on-surface)]'
                  }`}
                >
                  <span className="md:hidden">{dayShort[idx]}</span>
                  <span className="hidden md:inline">{dayLabels[idx]}</span>
                </div>
                <div
                  className={`text-[11px] ${
                    isToday
                      ? 'text-[var(--primary)] font-bold'
                      : 'text-[var(--on-surface-variant)]/80'
                  }`}
                >
                  {d.slice(8, 10)}.{d.slice(5, 7)}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex relative" style={{ height: `${totalHeight}px` }}>
        <div className="w-11 md:w-14 shrink-0 relative border-r border-[var(--outline-variant)]/35 select-none">
          {hourMarks.map((m) => (
            <div
              key={m}
              className="absolute left-0 right-1.5 text-right text-[10px] md:text-[11px] text-[var(--on-surface-variant)]/80 -translate-y-1/2"
              style={{ top: `${(m - minMin) * pxPerMin + 8}px` }}
            >
              {String(Math.floor(m / 60)).padStart(2, '0')}:00
            </div>
          ))}
        </div>

        <div
          className="flex-1 grid relative"
          style={{ gridTemplateColumns: `repeat(${dayCount}, minmax(0, 1fr))` }}
        >
          {hourMarks.map((m) => (
            <div
              key={`line-${m}`}
              className="absolute left-0 right-0 border-t border-[var(--outline-variant)]/30 pointer-events-none"
              style={{ top: `${(m - minMin) * pxPerMin + 8}px` }}
            />
          ))}

          {days.map((d) => {
            const dayLessons = groupSideBySide(lessons.filter((l) => l.date === d));
            const isToday = d === today;
            return (
              <div
                key={d}
                className={`relative border-l border-[var(--outline-variant)]/30 ${
                  isToday ? 'bg-[var(--primary)]/[0.03]' : ''
                }`}
              >
                {dayLessons.map(({ lesson, col, totalCols }) => {
                  const startM = timeToMinutes(lesson.startTime);
                  const endM = timeToMinutes(lesson.endTime);
                  const top = (startM - minMin) * pxPerMin + 8;
                  const height = Math.max(26, (endM - startM) * pxPerMin - 2);
                  const subjCol = getSubjectColor(lesson.subject.shortName, subjectColors);
                  const outerCol = statusOuterColor(lesson);
                  const widthPct = 100 / totalCols;
                  const leftPct = col * widthPct;
                  const cancelled = lesson.code === 'CANCELLED';

                  return (
                    <button
                      key={lesson.id}
                      onClick={() => onSelectLesson(lesson)}
                      className="absolute rounded-lg px-1.5 md:px-2 py-1 text-left overflow-hidden flex flex-col justify-between transition hover:brightness-95 cursor-pointer"
                      style={{
                        top: `${top}px`,
                        height: `${height}px`,
                        left: `calc(${leftPct}% + 2px)`,
                        width: `calc(${widthPct}% - 4px)`,
                        backgroundColor: hexToRgba(subjCol, darkMode ? 0.25 : 0.14),
                        border: outerCol
                          ? `2px solid ${outerCol}`
                          : `1.5px solid ${subjCol}`,
                        opacity: cancelled ? 0.68 : 1,
                      }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-[11px] md:text-xs font-bold leading-tight truncate ${
                            cancelled ? 'line-through' : ''
                          }`}
                          style={{ color: darkMode ? '#FFFFFF' : subjCol }}
                        >
                          {lesson.subject.shortName}
                        </span>
                        <span className="hidden md:inline text-[10px] text-[var(--on-surface-variant)] shrink-0">
                          {lesson.startTime}
                        </span>
                      </div>
                      {height >= 36 && (
                        <div className="text-[9.5px] md:text-[11px] leading-tight truncate text-[var(--on-surface-variant)]">
                          {lesson.rooms.join(', ')}
                          {lesson.teachers.length > 0 && (
                            <span className="hidden md:inline"> · {lesson.teachers.join(', ')}</span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DayView({
  date,
  lessons,
  darkMode,
  subjectColors,
  loading,
  onSelectLesson,
}: {
  date: string;
  lessons: Lesson[];
  darkMode: boolean;
  subjectColors: Record<string, string>;
  loading: boolean;
  onSelectLesson: (l: Lesson) => void;
}) {
  if (!loading && lessons.length === 0) {
    return (
      <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 p-10 text-center mt-2">
        <CalendarIcon className="w-10 h-10 mx-auto text-[var(--primary)]/70 mb-2" />
        <p className="text-sm font-semibold text-[var(--on-surface)]">
          {isWeekend(date) ? 'Wochenende' : 'Kein Unterricht'}
        </p>
        <p className="text-xs text-[var(--on-surface-variant)] mt-1">
          {isWeekend(date)
            ? 'Genieße deine freien Tage.'
            : 'Für diesen Tag sind keine Stunden eingetragen.'}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-4">
      {lessons.map((lesson) => {
        const subjCol = getSubjectColor(lesson.subject.shortName, subjectColors);
        const outerCol = statusOuterColor(lesson);
        const badge = statusLabel(lesson);
        const cancelled = lesson.code === 'CANCELLED';

        return (
          <button
            key={lesson.id}
            onClick={() => onSelectLesson(lesson)}
            className="w-full text-left bg-[var(--surface)] rounded-2xl p-4 shadow-xs flex items-center gap-3.5 transition hover:shadow-sm cursor-pointer"
            style={{
              border: outerCol
                ? `2px solid ${outerCol}`
                : '1px solid var(--outline-variant)',
              opacity: cancelled ? 0.72 : 1,
            }}
          >
            <div className="w-14 shrink-0 text-center">
              <div className="text-xs font-bold text-[var(--on-surface)]">{lesson.startTime}</div>
              <div className="text-[11px] text-[var(--on-surface-variant)]">{lesson.endTime}</div>
            </div>

            <div
              className="w-1.5 self-stretch rounded-full shrink-0"
              style={{ backgroundColor: subjCol }}
            />

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-sm font-bold text-[var(--on-surface)] ${
                    cancelled ? 'line-through' : ''
                  }`}
                >
                  {lesson.subject.longName}
                </span>
                <span
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-md"
                  style={{
                    backgroundColor: hexToRgba(subjCol, darkMode ? 0.25 : 0.14),
                    color: darkMode ? '#FFFFFF' : subjCol,
                  }}
                >
                  {lesson.subject.shortName}
                </span>
                {badge && (
                  <span
                    className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md"
                    style={{
                      backgroundColor: hexToRgba(badge.color, 0.16),
                      color: badge.color,
                    }}
                  >
                    {badge.text}
                  </span>
                )}
              </div>

              <div className="text-xs text-[var(--on-surface-variant)] mt-1 flex flex-wrap gap-x-3">
                {lesson.teachers.length > 0 && <span>{lesson.teachers.join(', ')}</span>}
                {lesson.rooms.length > 0 && <span>Raum {lesson.rooms.join(', ')}</span>}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function MonthView({
  selectedDate,
  today,
  lessons,
  darkMode,
  subjectColors,
  onSelectDay,
}: {
  selectedDate: string;
  today: string;
  lessons: Lesson[];
  darkMode: boolean;
  subjectColors: Record<string, string>;
  onSelectDay: (iso: string) => void;
}) {
  const d = parseIsoDate(selectedDate);
  const year = d.getFullYear();
  const month = d.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const offset = (firstOfMonth.getDay() + 6) % 7;
  const startCursor = addDays(toIsoDate(firstOfMonth), -offset);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(startCursor, i));

  const byDate = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const l of lessons) {
      const arr = map.get(l.date) || [];
      if (!arr.includes(l.subject.shortName)) arr.push(l.subject.shortName);
      map.set(l.date, arr);
    }
    return map;
  }, [lessons]);

  return (
    <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 p-3 md:p-4 shadow-xs">
      <div className="grid grid-cols-7 text-center text-xs font-bold text-[var(--on-surface-variant)] mb-2">
        {['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 md:gap-2">
        {cells.map((iso) => {
          const cellDate = parseIsoDate(iso);
          const inMonth = cellDate.getMonth() === month;
          const isToday = iso === today;
          const isSelected = iso === selectedDate;
          const subjects = byDate.get(iso) || [];

          return (
            <button
              key={iso}
              onClick={() => onSelectDay(iso)}
              className={`min-h-[52px] md:min-h-[82px] rounded-xl p-1.5 flex flex-col items-center md:items-start justify-between transition cursor-pointer ${
                isSelected
                  ? 'bg-[var(--primary)] text-white'
                  : isToday
                    ? 'ring-2 ring-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]'
                    : inMonth
                      ? 'hover:bg-[var(--surface-variant)]/50 text-[var(--on-surface)] border border-[var(--outline-variant)]/25'
                      : 'text-[var(--on-surface-variant)]/40'
              }`}
            >
              <span className="text-xs font-bold">{cellDate.getDate()}</span>

              {/* Mobile dots */}
              <div className="flex md:hidden flex-wrap justify-center gap-0.5 max-w-full">
                {subjects.slice(0, 4).map((s) => (
                  <span
                    key={s}
                    className="w-1.5 h-1.5 rounded-full"
                    style={{
                      backgroundColor: isSelected
                        ? '#FFFFFF'
                        : getSubjectColor(s, subjectColors),
                    }}
                  />
                ))}
              </div>

              {/* Desktop pills */}
              <div className="hidden md:flex flex-wrap gap-1 w-full">
                {subjects.slice(0, 4).map((s) => {
                  const col = getSubjectColor(s, subjectColors);
                  return (
                    <span
                      key={s}
                      className="text-[9.5px] font-bold px-1.5 py-0.5 rounded"
                      style={{
                        backgroundColor: isSelected
                          ? 'rgba(255,255,255,0.22)'
                          : hexToRgba(col, darkMode ? 0.28 : 0.14),
                        color: isSelected ? '#FFFFFF' : darkMode ? '#FFFFFF' : col,
                      }}
                    >
                      {s}
                    </span>
                  );
                })}
                {subjects.length > 4 && (
                  <span className="text-[9px] opacity-75">+{subjects.length - 4}</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
