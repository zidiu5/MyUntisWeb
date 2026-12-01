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
  if (lesson.code === 'CANCELLED') return '#DC2626';
  if (lesson.lessonType === 'EXAM') return '#D97706';
  if (lesson.code === 'IRREGULAR' || lesson.code === 'ADDITIONAL') return '#16A34A';
  return null;
}

function statusLabel(lesson: Lesson): { text: string; color: string } | null {
  if (lesson.code === 'CANCELLED') return { text: 'Entfällt', color: '#DC2626' };
  if (lesson.lessonType === 'EXAM') return { text: 'Prüfung', color: '#D97706' };
  if (lesson.code === 'ADDITIONAL') return { text: 'Zusatzstunde', color: '#16A34A' };
  if (lesson.code === 'IRREGULAR') return { text: 'Vertretung / Geändert', color: '#16A34A' };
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
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 md:py-6 space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">Stundenplan</h1>
          <div className="flex items-center gap-1.5 md:hidden">
            {selectedDate !== today && (
              <button
                onClick={() => setSelectedDate(today)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[var(--primary-container)] text-[var(--on-primary-container)] cursor-pointer"
              >
                Heute
              </button>
            )}
            <button
              onClick={loadTimetable}
              disabled={loading}
              aria-label="Aktualisieren"
              className="p-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-[var(--on-surface-variant)] cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 md:gap-3">
          {/* View switcher */}
          <div className="grid grid-cols-3 bg-[var(--surface-variant)]/70 p-0.5 rounded-lg border border-[var(--outline-variant)] md:w-52">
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
                className={`py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                  viewMode === tab.id
                    ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs'
                    : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Date stepper */}
          <div className="inline-flex items-center justify-between gap-1 bg-[var(--surface)] border border-[var(--outline-variant)] rounded-lg px-1.5 py-1">
            <button
              onClick={() => stepDate(-1)}
              aria-label="Zurück"
              className="p-1 rounded hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface)] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold text-[var(--on-surface)] min-w-[148px] text-center tabular-nums">
              {headerTitle}
            </span>
            <button
              onClick={() => stepDate(1)}
              aria-label="Vorwärts"
              className="p-1 rounded hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface)] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2">
            {selectedDate !== today && (
              <button
                onClick={() => setSelectedDate(today)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--primary-container)] text-[var(--on-primary-container)] cursor-pointer"
              >
                Heute
              </button>
            )}
            <button
              onClick={loadTimetable}
              disabled={loading}
              aria-label="Aktualisieren"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] hover:bg-[var(--surface-variant)]/40 text-xs font-semibold text-[var(--on-surface)] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Aktualisieren
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-[var(--error-container)] text-[var(--on-error-container)] rounded-xl p-3 text-xs flex items-center justify-between">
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

      {/* Lesson Detail Modal */}
      {detailLesson && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setDetailLesson(null)}
        >
          <div
            className="bg-[var(--surface)] w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 shadow-2xl max-h-[85vh] overflow-y-auto border border-[var(--outline-variant)]"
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
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="min-w-11 max-w-32 h-11 px-2.5 rounded-xl flex items-center justify-center text-white font-bold text-xs shrink-0"
                        style={{ backgroundColor: subjCol }}
                      >
                        <span className="truncate">{detailLesson.subject.shortName}</span>
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-[var(--on-surface)] truncate">
                          {detailData?.subjectLongName || detailLesson.subject.longName}
                        </h2>
                        <p className="text-xs text-[var(--on-surface-variant)] tabular-nums">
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
                      className="p-1.5 rounded-lg hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {badge && (
                    <div className="mt-3">
                      <span
                        className="inline-block text-xs font-semibold px-2.5 py-1 rounded-md"
                        style={{
                          backgroundColor: hexToRgba(badge.color, 0.14),
                          color: badge.color,
                        }}
                      >
                        {badge.text}
                      </span>
                    </div>
                  )}

                  <div className="mt-4 space-y-2 text-sm">
                    <div className="flex items-center gap-2.5 text-[var(--on-surface)]">
                      <User className="w-4 h-4 text-[var(--on-surface-variant)] shrink-0" />
                      <span>{teachers.length ? teachers.join(', ') : 'Keine Lehrperson'}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-[var(--on-surface)]">
                      <MapPin className="w-4 h-4 text-[var(--on-surface-variant)] shrink-0" />
                      <span>{rooms.length ? `Raum ${rooms.join(', ')}` : 'Kein Raum'}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-[var(--on-surface)] tabular-nums">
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
                        <div className="rounded-lg p-3 bg-[#16A34A]/10 border border-[#16A34A]/35 text-xs">
                          <div className="font-bold text-[var(--on-surface)] mb-0.5">
                            Vertretungshinweis
                          </div>
                          <div className="text-[var(--on-surface-variant)]">
                            {detailData.substText}
                          </div>
                        </div>
                      )}
                      {detailData.examName && (
                        <div className="rounded-lg p-3 bg-[#D97706]/10 border border-[#D97706]/35 text-xs">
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
                        <div className="rounded-lg p-3 bg-[var(--bg)] border border-[var(--outline-variant)] text-xs">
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
                        <div className="rounded-lg p-3 bg-[var(--primary-container)]/35 border border-[var(--primary)]/25 text-xs">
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
                        <div className="rounded-lg p-3 bg-[var(--bg)] border border-[var(--outline-variant)] text-xs">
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

  const pxPerMin = 1.25;
  const totalHeight = Math.max(520, (maxMin - minMin) * pxPerMin + 16);

  const hourMarks = useMemo(() => {
    const startH = Math.ceil(minMin / 60);
    const endH = Math.floor(maxMin / 60);
    const marks: number[] = [];
    for (let h = startH; h <= endH; h++) marks.push(h * 60);
    return marks;
  }, [minMin, maxMin]);

  return (
    <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] overflow-hidden">
      <div className="flex border-b border-[var(--outline-variant)] bg-[var(--bg)]/70">
        <div className="w-12 md:w-14 shrink-0" />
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
                className={`py-2.5 text-center border-l border-[var(--outline-variant)] cursor-pointer hover:bg-[var(--surface-variant)]/40 transition ${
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
                  className={`text-[11px] tabular-nums ${
                    isToday ? 'text-[var(--primary)] font-semibold' : 'text-[var(--on-surface-variant)]'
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
        <div className="w-12 md:w-14 shrink-0 relative border-r border-[var(--outline-variant)] select-none">
          {hourMarks.map((m) => (
            <div
              key={m}
              className="absolute left-0 right-2 text-right font-mono-tabular text-[10px] md:text-[11px] text-[var(--on-surface-variant)] -translate-y-1/2"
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
              className="absolute left-0 right-0 border-t border-[var(--outline-variant)]/60 pointer-events-none"
              style={{ top: `${(m - minMin) * pxPerMin + 8}px` }}
            />
          ))}

          {days.map((d) => {
            const dayLessons = groupSideBySide(lessons.filter((l) => l.date === d));
            const isToday = d === today;
            return (
              <div
                key={d}
                className={`relative border-l border-[var(--outline-variant)]/70 ${
                  isToday ? 'bg-[var(--primary)]/[0.03]' : ''
                }`}
              >
                {dayLessons.map(({ lesson, col, totalCols }, idx) => {
                  const startM = timeToMinutes(lesson.startTime);
                  const endM = timeToMinutes(lesson.endTime);
                  const top = (startM - minMin) * pxPerMin + 8;
                  const height = Math.max(28, (endM - startM) * pxPerMin - 2);
                  const subjCol = getSubjectColor(lesson.subject.shortName, subjectColors);
                  const outerCol = statusOuterColor(lesson);
                  const widthPct = 100 / totalCols;
                  const leftPct = col * widthPct;
                  const cancelled = lesson.code === 'CANCELLED';

                  return (
                    <button
                      key={`${lesson.id}-${lesson.date}-${lesson.startTime}-${idx}`}
                      onClick={() => onSelectLesson(lesson)}
                      className="absolute rounded-md px-1.5 md:px-2 py-1 text-left overflow-hidden flex flex-col justify-between transition hover:brightness-95 cursor-pointer"
                      style={{
                        top: `${top}px`,
                        height: `${height}px`,
                        left: `calc(${leftPct}% + 2px)`,
                        width: `calc(${widthPct}% - 4px)`,
                        backgroundColor: hexToRgba(subjCol, darkMode ? 0.24 : 0.13),
                        border: outerCol ? `1.5px solid ${outerCol}` : `1px solid ${subjCol}`,
                        opacity: cancelled ? 0.65 : 1,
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
                        <span className="hidden md:inline font-mono-tabular text-[10px] text-[var(--on-surface-variant)] shrink-0">
                          {lesson.startTime}
                        </span>
                      </div>
                      {height >= 36 && (
                        <div className="text-[10px] md:text-[11px] leading-tight truncate text-[var(--on-surface-variant)]">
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
      <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] p-10 text-center">
        <CalendarIcon className="w-9 h-9 mx-auto text-[var(--primary)]/70 mb-2" />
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
    <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] overflow-hidden divide-y divide-[var(--outline-variant)]">
      {lessons.map((lesson, idx) => {
        const subjCol = getSubjectColor(lesson.subject.shortName, subjectColors);
        const badge = statusLabel(lesson);
        const cancelled = lesson.code === 'CANCELLED';

        return (
          <button
            key={`${lesson.id}-${lesson.date}-${lesson.startTime}-${idx}`}
            onClick={() => onSelectLesson(lesson)}
            className="w-full text-left px-4 py-3 flex items-center justify-between gap-4 hover:bg-[var(--surface-variant)]/35 transition cursor-pointer"
            style={{ opacity: cancelled ? 0.68 : 1 }}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-24 shrink-0 font-mono-tabular text-xs text-[var(--on-surface-variant)]">
                {lesson.startTime}–{lesson.endTime}
              </div>
              <span
                className="text-xs font-bold px-2 py-0.5 rounded-md min-w-14 max-w-28 truncate text-center shrink-0"
                style={{
                  backgroundColor: hexToRgba(subjCol, darkMode ? 0.25 : 0.14),
                  color: darkMode ? '#FFFFFF' : subjCol,
                }}
              >
                {lesson.subject.shortName}
              </span>
              <div className="min-w-0">
                <div
                  className={`text-sm font-semibold text-[var(--on-surface)] truncate ${
                    cancelled ? 'line-through' : ''
                  }`}
                >
                  {lesson.subject.longName}
                </div>
                {lesson.teachers.length > 0 && (
                  <div className="text-xs text-[var(--on-surface-variant)] truncate">
                    {lesson.teachers.join(', ')}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0 text-right">
              {badge && (
                <span className="text-xs font-semibold" style={{ color: badge.color }}>
                  {badge.text}
                </span>
              )}
              <span className="text-xs text-[var(--on-surface-variant)] min-w-[4rem]">
                {lesson.rooms.length ? `Raum ${lesson.rooms.join(', ')}` : '–'}
              </span>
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
    <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] p-3 md:p-4">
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
              className={`min-h-[54px] md:min-h-[86px] rounded-lg p-1.5 flex flex-col items-center md:items-start justify-between transition cursor-pointer ${
                isSelected
                  ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                  : isToday
                    ? 'ring-1 ring-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]'
                    : inMonth
                      ? 'hover:bg-[var(--surface-variant)]/50 text-[var(--on-surface)] border border-[var(--outline-variant)]/60'
                      : 'text-[var(--on-surface-variant)]/40'
              }`}
            >
              <span className="text-xs font-bold tabular-nums">{cellDate.getDate()}</span>

              <div className="flex md:hidden flex-wrap justify-center gap-0.5 max-w-full">
                {subjects.slice(0, 4).map((s) => (
                  <span
                    key={s}
                    className="w-1.5 h-1.5 rounded-full"
                    style={{
                      backgroundColor: isSelected ? '#FFFFFF' : getSubjectColor(s, subjectColors),
                    }}
                  />
                ))}
              </div>

              <div className="hidden md:flex flex-wrap gap-1 w-full">
                {subjects.slice(0, 4).map((s) => {
                  const col = getSubjectColor(s, subjectColors);
                  return (
                    <span
                      key={s}
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded"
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
                  <span className="text-[10px] opacity-75">+{subjects.length - 4}</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
