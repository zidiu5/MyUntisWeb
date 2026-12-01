import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  RefreshCw,
  RotateCcw,
  Star,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchAbsences, fetchGradesAndYears, fetchLessons } from '../services/untisApi';
import { Absence, SchoolYearOption, SubjectWithGrades } from '../types/untis';
import { getSubjectColor, gradeBucketColors, gradeColor, hexToRgba } from '../utils/colors';
import { addDays, formatGermanDate, mondayOf, todayIso } from '../utils/dates';
import {
  ABSENCE_RULES,
  SimGradeEntry,
  computeSubjectStats,
  estimateWeeklyHours,
  goalFor,
  hoursOfAbsence,
  parseGradeInput,
} from '../utils/grades';

type MainTab = 'register' | 'absences';
type SubTab = 'list' | 'analytics';

function fmt1(v: number): string {
  return v.toFixed(1).replace('.', ',');
}

function fmt2(v: number): string {
  return v.toFixed(2).replace('.', ',');
}

export function GradesScreen() {
  const { session, darkMode, subjectColors, registerKnownSubjects } = useApp();
  const [mainTab, setMainTab] = useState<MainTab>('register');
  const [subTab, setSubTab] = useState<SubTab>('list');

  const [years, setYears] = useState<SchoolYearOption[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<number | null>(null);
  const [subjects, setSubjects] = useState<SubjectWithGrades[]>([]);
  const [absences, setAbsences] = useState<Absence[]>([]);
  const [weeklyHours, setWeeklyHours] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set());
  const [detailLessonId, setDetailLessonId] = useState<number | null>(null);
  const [expandedAbsenceId, setExpandedAbsenceId] = useState<number | null>(null);
  const [simGrades, setSimGrades] = useState<Record<number, SimGradeEntry[]>>({});

  const loadData = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const mon = mondayOf(todayIso());
      const ttStart = addDays(mon, -14);
      const ttEnd = addDays(mon, 13);

      const [gRes, absRes, lessonsRes] = await Promise.allSettled([
        fetchGradesAndYears(session, selectedYearId),
        fetchAbsences(session),
        fetchLessons(session, ttStart, ttEnd),
      ]);

      if (gRes.status === 'fulfilled') {
        setSubjects(gRes.value.subjects);
        setYears(gRes.value.years);
        registerKnownSubjects(gRes.value.subjects.map((s) => s.subjectShort));
      } else {
        throw gRes.reason;
      }

      if (absRes.status === 'fulfilled') {
        setAbsences(absRes.value);
      }
      if (lessonsRes.status === 'fulfilled') {
        setWeeklyHours(estimateWeeklyHours(lessonsRes.value));
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Fehler beim Laden der Noten');
    } finally {
      setLoading(false);
    }
  }, [session, selectedYearId, registerKnownSubjects]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Support browser back gesture & Escape key on the Subject Detail page
  useEffect(() => {
    if (detailLessonId === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailLessonId(null);
    };
    const onPopState = () => setDetailLessonId(null);
    window.history.pushState({ subjectDetail: detailLessonId }, '');
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('popstate', onPopState);
    };
  }, [detailLessonId]);

  const openDetail = (lessonId: number) => {
    setDetailLessonId(lessonId);
  };

  const closeDetail = () => {
    setDetailLessonId(null);
  };

  const toggleExpanded = (lessonId: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(lessonId)) next.delete(lessonId);
      else next.add(lessonId);
      return next;
    });
  };

  const setAllExpanded = (open: boolean) => {
    setExpandedIds(open ? new Set(subjects.map((s) => s.lessonId)) : new Set());
  };

  const addSimGrade = (lessonId: number, raw: string): boolean => {
    const val = parseGradeInput(raw);
    if (val === null) return false;
    setSimGrades((prev) => ({
      ...prev,
      [lessonId]: [...(prev[lessonId] || []), { label: raw.trim(), value: val }],
    }));
    return true;
  };

  const removeSimGrade = (lessonId: number, idx: number) => {
    setSimGrades((prev) => ({
      ...prev,
      [lessonId]: (prev[lessonId] || []).filter((_, i) => i !== idx),
    }));
  };

  const resetAllSim = () => setSimGrades({});

  const stats = useMemo(() => computeSubjectStats(subjects, simGrades), [subjects, simGrades]);
  const hasAnySim = useMemo(
    () => Object.values(simGrades).some((list) => list.length > 0),
    [simGrades],
  );

  const excusedCount = useMemo(() => absences.filter((a) => a.isExcused).length, [absences]);
  const unexcusedCount = absences.length - excusedCount;

  const detailSubject =
    detailLessonId !== null
      ? subjects.find((s) => s.lessonId === detailLessonId) || null
      : null;

  if (detailSubject) {
    return (
      <SubjectDetailScreen
        subject={detailSubject}
        sim={simGrades[detailSubject.lessonId] || []}
        darkMode={darkMode}
        onBack={closeDetail}
        onAddSim={(raw) => addSimGrade(detailSubject.lessonId, raw)}
        onRemoveSim={(idx) => removeSimGrade(detailSubject.lessonId, idx)}
      />
    );
  }

  const allOpen = subjects.length > 0 && subjects.every((s) => expandedIds.has(s.lessonId));

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 md:py-6 space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">
                Noten & Fehlstunden
              </h1>
              {hasAnySim && (
                <button
                  onClick={resetAllSim}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                  title="Alle Testnoten zurücksetzen"
                >
                  ★ Simulation aktiv · Zurücksetzen
                </button>
              )}
            </div>
            <p className="text-xs text-[var(--on-surface-variant)] tabular-nums">
              {subjects.length} Fächer · {stats.totalCount} Bewertungen · {absences.length}{' '}
              Fehlstunden
            </p>
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            aria-label="Aktualisieren"
            className="md:hidden p-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-[var(--on-surface-variant)] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex bg-[var(--surface-variant)]/70 p-0.5 rounded-lg border border-[var(--outline-variant)]">
            <button
              onClick={() => setMainTab('register')}
              className={`px-3.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                mainTab === 'register'
                  ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs'
                  : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
              }`}
            >
              Notenregister
            </button>
            <button
              onClick={() => setMainTab('absences')}
              className={`px-3.5 py-1 rounded-md text-xs font-semibold transition tabular-nums cursor-pointer ${
                mainTab === 'absences'
                  ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs'
                  : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
              }`}
            >
              Fehlstunden ({absences.length})
            </button>
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            aria-label="Aktualisieren"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] hover:bg-[var(--surface-variant)]/40 text-xs font-semibold text-[var(--on-surface)] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Aktualisieren
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-[var(--error-container)] text-[var(--on-error-container)] rounded-xl p-3 text-xs flex items-center justify-between">
          <span>{error}</span>
          <button onClick={loadData} className="font-bold underline ml-2 cursor-pointer">
            Erneut versuchen
          </button>
        </div>
      )}

      {mainTab === 'register' ? (
        <>
          {/* Year filter & Register/Analytics switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            {years.length > 0 ? (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {years.map((y, idx) => {
                  const active = selectedYearId === y.id || (selectedYearId === null && idx === 0);
                  return (
                    <button
                      key={y.id}
                      onClick={() => {
                        setSelectedYearId(y.id);
                        setDetailLessonId(null);
                        setExpandedIds(new Set());
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap border transition cursor-pointer ${
                        active
                          ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--on-primary)]'
                          : 'bg-[var(--surface)] border-[var(--outline-variant)] text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
                      }`}
                    >
                      {y.name}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div />
            )}

            <div className="inline-flex bg-[var(--surface-variant)]/70 p-0.5 rounded-lg border border-[var(--outline-variant)] self-start sm:self-auto">
              <button
                onClick={() => setSubTab('list')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                  subTab === 'list'
                    ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs'
                    : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
                }`}
              >
                Fächerliste
              </button>
              <button
                onClick={() => setSubTab('analytics')}
                className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  subTab === 'analytics'
                    ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs'
                    : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                Analyse
              </button>
            </div>
          </div>

          {/* 4-column KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-[var(--surface)] rounded-xl p-4 border border-[var(--outline-variant)]">
              <div className="text-xs font-medium text-[var(--on-surface-variant)]">Realwert Ø</div>
              <div
                className="text-2xl font-bold mt-1 tabular-nums"
                style={{
                  color:
                    stats.overallReal > 0
                      ? gradeColor(stats.overallReal, darkMode)
                      : 'var(--on-surface)',
                }}
              >
                {stats.overallReal > 0 ? fmt2(stats.overallReal) : '–'}
              </div>
            </div>

            <div className="bg-[var(--surface)] rounded-xl p-4 border border-[var(--outline-variant)]">
              <div className="text-xs font-medium text-[var(--on-surface-variant)]">Zeugnis Ø</div>
              <div
                className="text-2xl font-bold mt-1 tabular-nums"
                style={{
                  color:
                    stats.overallReport > 0
                      ? gradeColor(stats.overallReport, darkMode)
                      : 'var(--on-surface)',
                }}
              >
                {stats.overallReport > 0 ? fmt2(stats.overallReport) : '–'}
              </div>
            </div>

            <div className="bg-[var(--surface)] rounded-xl p-4 border border-[var(--outline-variant)]">
              <div className="text-xs font-medium text-[var(--on-surface-variant)]">Bewertungen</div>
              <div className="text-2xl font-bold mt-1 text-[var(--on-surface)] tabular-nums">
                {stats.totalCount}
              </div>
            </div>

            <div className="bg-[var(--surface)] rounded-xl p-4 border border-[var(--outline-variant)]">
              <div className="text-xs font-medium text-[var(--on-surface-variant)]">Fächer</div>
              <div className="text-2xl font-bold mt-1 text-[var(--on-surface)] tabular-nums">
                {subjects.length}
              </div>
            </div>
          </div>

          {!loading && stats.subjectStats.length === 0 ? (
            <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] p-10 text-center">
              <Star className="w-9 h-9 mx-auto text-[#D97706]/70 mb-2" />
              <p className="text-sm font-semibold text-[var(--on-surface)]">Keine Noten gefunden</p>
              <p className="text-xs text-[var(--on-surface-variant)] mt-1">
                Für das ausgewählte Schuljahr liegen aktuell keine Bewertungen vor.
              </p>
            </div>
          ) : subTab === 'list' ? (
            <div className="space-y-2.5">
              {/* Expand/Collapse All Toolbar */}
              <div className="flex items-center justify-between px-0.5">
                <span className="text-xs text-[var(--on-surface-variant)]">
                  Klicke auf ein Fach zum Aufklappen oder öffne die Detailanalyse.
                </span>
                <button
                  onClick={() => setAllExpanded(!allOpen)}
                  className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer shrink-0"
                >
                  {allOpen ? 'Alle einklappen' : 'Alle ausklappen'}
                </button>
              </div>

              {/* Single Card Accordion List */}
              <div className="bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl overflow-hidden divide-y divide-[var(--outline-variant)]">
                {stats.subjectStats.map((item) => {
                  const { subject, realAvg } = item;
                  const sims = simGrades[subject.lessonId] || [];
                  const expanded = expandedIds.has(subject.lessonId);
                  const subjCol = getSubjectColor(subject.subjectShort, subjectColors);

                  return (
                    <div key={subject.lessonId}>
                      {/* Accordion Header */}
                      <button
                        type="button"
                        onClick={() => toggleExpanded(subject.lessonId)}
                        aria-expanded={expanded}
                        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-variant)]/35 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="px-2 py-0.5 rounded-md text-[11px] font-bold w-12 text-center shrink-0"
                            style={{
                              backgroundColor: hexToRgba(subjCol, darkMode ? 0.25 : 0.14),
                              color: darkMode ? '#FFFFFF' : subjCol,
                            }}
                          >
                            {subject.subjectShort}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[var(--on-surface)] truncate">
                              {subject.subjectLong}
                            </div>
                            {subject.teachers && (
                              <div className="text-[11px] text-[var(--on-surface-variant)] truncate">
                                {subject.teachers}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className="text-base font-extrabold tabular-nums"
                            style={{
                              color:
                                realAvg > 0
                                  ? gradeColor(realAvg, darkMode)
                                  : 'var(--on-surface)',
                            }}
                          >
                            {realAvg > 0 ? fmt1(realAvg) : subject.finalMarkName || '–'}
                            {sims.length > 0 ? ' ★' : ''}
                          </span>
                          <ChevronDown
                            className={`w-4.5 h-4.5 text-[var(--on-surface-variant)] transition-transform duration-200 ${
                              expanded ? 'rotate-180' : ''
                            }`}
                          />
                        </div>
                      </button>

                      {/* Accordion Body */}
                      {expanded && (
                        <div className="border-t border-[var(--outline-variant)] bg-[var(--bg)]/45">
                          {subject.finalMarkName && (
                            <div className="px-4 py-2 bg-[var(--primary-container)]/35 border-b border-[var(--outline-variant)] flex items-center justify-between text-xs">
                              <span className="font-semibold text-[var(--primary)]">
                                Zeugnisnote
                              </span>
                              <span className="font-bold text-sm text-[var(--primary)] tabular-nums">
                                {subject.finalMarkName}
                              </span>
                            </div>
                          )}

                          <div className="divide-y divide-[var(--outline-variant)]/60">
                            {subject.entries.map((e) => (
                              <div
                                key={e.id}
                                className="px-4 py-2.5 flex items-center justify-between gap-3"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className="font-mono-tabular text-xs text-[var(--on-surface-variant)] w-16 shrink-0">
                                    {formatGermanDate(e.date, {
                                      day: '2-digit',
                                      month: '2-digit',
                                      year: '2-digit',
                                    })}
                                  </span>
                                  <span className="text-xs md:text-sm italic text-[var(--on-surface)] truncate">
                                    {e.description || e.examType || 'Beurteilung'}
                                  </span>
                                </div>
                                <span
                                  className="text-sm font-extrabold tabular-nums shrink-0"
                                  style={{ color: gradeColor(e.markValue, darkMode) }}
                                >
                                  {e.markName}
                                </span>
                              </div>
                            ))}

                            {sims.map((g, idx) => (
                              <div
                                key={`sim-${idx}`}
                                className="px-4 py-2.5 flex items-center justify-between gap-3 bg-[var(--primary-container)]/15"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className="text-xs font-bold text-[var(--primary)] w-16 shrink-0">
                                    ★
                                  </span>
                                  <span className="text-xs md:text-sm font-medium text-[var(--on-surface)] truncate">
                                    Testnote
                                  </span>
                                </div>
                                <span
                                  className="text-sm font-extrabold tabular-nums shrink-0"
                                  style={{ color: gradeColor(g.value, darkMode) }}
                                >
                                  {g.label}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="px-4 py-2.5 border-t border-[var(--outline-variant)]/70 flex justify-end">
                            <button
                              type="button"
                              onClick={() => openDetail(subject.lessonId)}
                              className="px-3.5 py-1.5 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] hover:border-[var(--primary)] hover:text-[var(--primary)] text-xs font-semibold text-[var(--on-surface)] transition cursor-pointer"
                            >
                              Details
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Analytics Tab */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-[var(--surface)] rounded-xl p-5 border border-[var(--outline-variant)]">
                <h2 className="text-sm font-bold text-[var(--on-surface)] mb-4">
                  Notenverteilung
                </h2>
                <DonutChart
                  buckets={stats.buckets}
                  total={stats.totalCount}
                  average={stats.overallReal}
                  darkMode={darkMode}
                />
              </div>

              <div className="bg-[var(--surface)] rounded-xl p-5 border border-[var(--outline-variant)] space-y-3">
                <h2 className="text-sm font-bold text-[var(--on-surface)]">Fach-Übersicht</h2>
                {[...stats.subjectStats]
                  .filter((x) => x.realAvg > 0)
                  .sort((a, b) => b.realAvg - a.realAvg)
                  .map(({ subject, realAvg }) => {
                    const pct = Math.max(0, Math.min(100, (realAvg / 10) * 100));
                    const col = gradeColor(realAvg, darkMode);
                    return (
                      <div key={subject.lessonId} className="space-y-1">
                        <div className="flex justify-between text-xs tabular-nums">
                          <span className="font-semibold text-[var(--on-surface)]">
                            {subject.subjectLong}
                          </span>
                          <span className="font-bold" style={{ color: col }}>
                            {fmt2(realAvg)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--surface-variant)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, backgroundColor: col }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </>
      ) : (
        /* Fehlstunden Tab */
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3.5">
            <div className="bg-[var(--surface)] rounded-xl p-4 border border-[var(--outline-variant)]">
              <div className="text-xs font-medium text-[var(--on-surface-variant)]">Gesamt</div>
              <div className="text-2xl font-bold text-[var(--on-surface)] mt-1 tabular-nums">
                {absences.length}
              </div>
            </div>
            <div className="bg-[var(--surface)] rounded-xl p-4 border border-[var(--outline-variant)]">
              <div className="text-xs font-medium text-[var(--on-surface-variant)]">Entschuldigt</div>
              <div className="text-2xl font-bold text-[#16A34A] mt-1 tabular-nums">
                {excusedCount}
              </div>
            </div>
            <div className="bg-[var(--surface)] rounded-xl p-4 border border-[var(--outline-variant)]">
              <div className="text-xs font-medium text-[var(--on-surface-variant)]">
                Unentschuldigt
              </div>
              <div className="text-2xl font-bold text-[var(--error)] mt-1 tabular-nums">
                {unexcusedCount}
              </div>
            </div>
          </div>

          {/* Fehlzeit in % Card */}
          {weeklyHours > 0 && (
            <AbsencePercentCard
              absences={absences}
              weeklyHours={weeklyHours}
              darkMode={darkMode}
            />
          )}

          {absences.length === 0 && !loading ? (
            <div className="bg-[var(--surface)] rounded-xl p-10 text-center border border-[var(--outline-variant)]">
              <p className="text-sm font-semibold text-[var(--on-surface)]">
                Keine Fehlstunden eingetragen
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--outline-variant)] bg-[var(--bg)]/70 text-[11px] font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">
                      <th className="py-2.5 px-4 w-40">Datum</th>
                      <th className="py-2.5 px-3 w-32">Zeitraum</th>
                      <th className="py-2.5 px-3">Grund / Details</th>
                      <th className="py-2.5 px-4 w-32 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--outline-variant)]">
                    {absences.map((a) => (
                      <tr key={a.id} className="hover:bg-[var(--surface-variant)]/30">
                        <td className="py-3 px-4 text-xs font-semibold text-[var(--on-surface)] tabular-nums">
                          {formatGermanDate(a.date, {
                            weekday: 'short',
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-xs text-[var(--on-surface-variant)]">
                          {a.startTime}–{a.endTime}
                        </td>
                        <td className="py-3 px-3 text-xs text-[var(--on-surface)]">
                          {a.reason || a.detail || '–'}
                          {a.reason && a.detail && (
                            <span className="text-[var(--on-surface-variant)]"> · {a.detail}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right text-xs font-semibold">
                          <span className={a.isExcused ? 'text-[#16A34A]' : 'text-[var(--error)]'}>
                            {a.isExcused ? 'Entschuldigt' : 'Unentschuldigt'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden space-y-2.5">
                {absences.map((a) => {
                  const open = expandedAbsenceId === a.id;
                  return (
                    <div
                      key={a.id}
                      onClick={() => setExpandedAbsenceId(open ? null : a.id)}
                      className="bg-[var(--surface)] rounded-xl p-3.5 border border-[var(--outline-variant)] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-[var(--on-surface)] tabular-nums">
                            {formatGermanDate(a.date, {
                              weekday: 'short',
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })}
                          </div>
                          <div className="text-xs text-[var(--on-surface-variant)] tabular-nums">
                            {a.startTime}–{a.endTime}
                            {a.subjectName ? ` · ${a.subjectName}` : ''}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold ${
                            a.isExcused ? 'text-[#16A34A]' : 'text-[var(--error)]'
                          }`}
                        >
                          {a.isExcused ? 'Entschuldigt' : 'Unentschuldigt'}
                        </span>
                      </div>

                      {open && (a.reason || a.detail) && (
                        <div className="mt-2 pt-2 border-t border-[var(--outline-variant)] text-xs space-y-1 text-[var(--on-surface-variant)]">
                          {a.reason && (
                            <div>
                              <span className="font-semibold text-[var(--on-surface)]">Grund: </span>
                              {a.reason}
                            </div>
                          )}
                          {a.detail && <div>{a.detail}</div>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// =============================================================
// SUBJECT DETAIL PAGE
// =============================================================
function SubjectDetailScreen({
  subject,
  sim,
  darkMode,
  onBack,
  onAddSim,
  onRemoveSim,
}: {
  subject: SubjectWithGrades;
  sim: SimGradeEntry[];
  darkMode: boolean;
  onBack: () => void;
  onAddSim: (raw: string) => boolean;
  onRemoveSim: (idx: number) => void;
}) {
  const [gradeText, setGradeText] = useState('');
  const [invalidGrade, setInvalidGrade] = useState(false);
  const [targetText, setTargetText] = useState('');
  const [countText, setCountText] = useState('1');

  const realSorted = useMemo(
    () => [...subject.entries].sort((a, b) => a.date.localeCompare(b.date)),
    [subject.entries],
  );
  const values = useMemo(
    () => [...realSorted.map((e) => e.markValue), ...sim.map((s) => s.value)],
    [realSorted, sim],
  );

  const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  const avgWithoutSim = realSorted.length
    ? realSorted.reduce((a, b) => a + b.markValue, 0) / realSorted.length
    : 0;
  const positive = values.filter((v) => v >= 6).length;
  const negative = values.length - positive;

  const submitGrade = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!gradeText.trim()) return;
    if (onAddSim(gradeText)) {
      setGradeText('');
      setInvalidGrade(false);
    } else {
      setInvalidGrade(true);
    }
  };

  const parsedTarget = parseGradeInput(targetText);
  const parsedCount = /^\d+$/.test(countText.trim()) ? Number(countText.trim()) : null;
  const validCount = parsedCount !== null && parsedCount >= 1 && parsedCount <= 20 ? parsedCount : null;
  const rescueResult =
    parsedTarget !== null && validCount !== null
      ? goalFor(values, parsedTarget, validCount)
      : null;

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 md:py-6 space-y-4">
      {/* Detail Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Zurück"
            className="p-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] hover:bg-[var(--surface-variant)]/50 text-[var(--on-surface)] transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)] truncate">
              {subject.subjectLong}
            </h1>
            {subject.teachers && (
              <p className="text-xs text-[var(--on-surface-variant)] truncate">
                {subject.teachers}
              </p>
            )}
          </div>
        </div>

        {sim.length > 0 && (
          <button
            type="button"
            onClick={() => {
              for (let i = sim.length - 1; i >= 0; i--) onRemoveSim(i);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-xs font-semibold text-[var(--error)] hover:bg-[var(--error-container)]/40 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Testnoten löschen
          </button>
        )}
      </div>

      {/* 5 Detail Cards in Responsive Desktop Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 1. Durchschnittsnote */}
        <section className="lg:col-span-6 bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl p-5 space-y-2">
          <h2 className="text-sm font-bold text-[var(--on-surface)]">Durchschnittsnote</h2>
          <div
            className="text-4xl font-black tabular-nums"
            style={{
              color: avg > 0 ? gradeColor(avg, darkMode) : 'var(--on-surface)',
            }}
          >
            {avg > 0 ? fmt2(avg) : '–'}
          </div>
          {sim.length > 0 && (
            <p className="text-xs font-semibold text-[var(--primary)] tabular-nums">
              inkl. {sim.length} Testnote{sim.length === 1 ? '' : 'n'} · ohne:{' '}
              {avgWithoutSim > 0 ? fmt2(avgWithoutSim) : '–'}
            </p>
          )}
        </section>

        {/* 2. Notenverhältnis */}
        <section className="lg:col-span-6 bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-[var(--on-surface)]">Notenverhältnis</h2>
          <div className="flex items-center gap-8">
            <div>
              <div
                className="text-3xl font-black tabular-nums"
                style={{ color: gradeColor(8, darkMode) }}
              >
                {positive}
              </div>
              <div className="text-xs text-[var(--on-surface-variant)]">positiv (ab 6)</div>
            </div>
            <div>
              <div
                className="text-3xl font-black tabular-nums"
                style={{ color: gradeColor(5, darkMode) }}
              >
                {negative}
              </div>
              <div className="text-xs text-[var(--on-surface-variant)]">negativ (unter 6)</div>
            </div>
          </div>
          {values.length > 0 && (
            <div className="h-2 rounded-full bg-[var(--surface-variant)] overflow-hidden flex">
              <div
                className="h-full transition-all"
                style={{
                  width: `${(positive / values.length) * 100}%`,
                  backgroundColor: gradeColor(8, darkMode),
                }}
              />
              <div
                className="h-full transition-all"
                style={{
                  width: `${(negative / values.length) * 100}%`,
                  backgroundColor: gradeColor(5, darkMode),
                }}
              />
            </div>
          )}
        </section>

        {/* 3. Mittelwert-Rechner */}
        <section className="lg:col-span-6 bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-[var(--on-surface)]">Mittelwert-Rechner</h2>
            <p className="text-xs text-[var(--on-surface-variant)] mt-0.5">
              Füge Testnoten hinzu und sieh, wie sich dein Schnitt ändert.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {realSorted.map((e) => {
              const c = gradeColor(e.markValue, darkMode);
              return (
                <span
                  key={e.id}
                  className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums border"
                  style={{
                    backgroundColor: hexToRgba(c, 0.12),
                    borderColor: hexToRgba(c, 0.45),
                    color: c,
                  }}
                >
                  {e.markName}
                </span>
              );
            })}
            {sim.map((g, i) => {
              const c = gradeColor(g.value, darkMode);
              return (
                <span
                  key={`sim-chip-${i}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold tabular-nums border border-[var(--primary)]"
                  style={{
                    backgroundColor: hexToRgba(c, 0.14),
                    color: c,
                  }}
                >
                  <span className="text-[10px] text-[var(--primary)]">★</span>
                  {g.label}
                  <button
                    type="button"
                    onClick={() => onRemoveSim(i)}
                    aria-label={`Testnote ${g.label} entfernen`}
                    className="text-[var(--on-surface-variant)] hover:text-[var(--error)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              );
            })}
            {values.length === 0 && (
              <span className="text-xs text-[var(--on-surface-variant)]">
                Noch keine Noten vorhanden.
              </span>
            )}
          </div>

          <form onSubmit={submitGrade} className="space-y-1.5">
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={gradeText}
                onChange={(e) => {
                  setGradeText(e.target.value);
                  setInvalidGrade(false);
                }}
                placeholder="z. B. 8, 8+, 7/8"
                aria-label="Testnote eingeben"
                className={`flex-1 min-w-0 bg-[var(--bg)] border rounded-lg px-3 py-2 text-xs text-[var(--on-surface)] outline-none ${
                  invalidGrade
                    ? 'border-[var(--error)]'
                    : 'border-[var(--outline-variant)] focus:border-[var(--primary)]'
                }`}
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold shrink-0 cursor-pointer hover:opacity-95"
              >
                Hinzufügen
              </button>
            </div>
            {invalidGrade && (
              <p className="text-[11px] text-[var(--error)]">
                Ungültige Note. Erlaubt: 1 bis 10, zum Beispiel 8, 8+, 8- oder 7/8.
              </p>
            )}
          </form>
        </section>

        {/* 4. Rettungsrechner */}
        <section className="lg:col-span-6 bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl p-5 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-[var(--on-surface)]">Rettungsrechner</h2>
            <p className="text-xs text-[var(--on-surface-variant)] mt-0.5">
              Welche Note brauchst du für deinen Wunsch-Ø?
            </p>
          </div>

          <div className="grid grid-cols-12 gap-2.5">
            <div className="col-span-7">
              <label className="block text-[11px] font-medium text-[var(--on-surface-variant)] mb-1">
                Ziel-Ø (z. B. 9)
              </label>
              <input
                type="text"
                maxLength={5}
                value={targetText}
                onChange={(e) => setTargetText(e.target.value)}
                placeholder="z. B. 9"
                aria-label="Ziel-Durchschnitt"
                className="w-full bg-[var(--bg)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-xs text-[var(--on-surface)] outline-none focus:border-[var(--primary)] tabular-nums"
              />
            </div>
            <div className="col-span-5">
              <label className="block text-[11px] font-medium text-[var(--on-surface-variant)] mb-1">
                Noten (Anzahl)
              </label>
              <input
                type="text"
                maxLength={2}
                value={countText}
                onChange={(e) => {
                  const v = e.target.value;
                  if (/^\d*$/.test(v)) setCountText(v);
                }}
                aria-label="Anzahl der Noten"
                className="w-full bg-[var(--bg)] border border-[var(--outline-variant)] rounded-lg px-3 py-2 text-xs text-[var(--on-surface)] outline-none focus:border-[var(--primary)] tabular-nums"
              />
            </div>
          </div>

          <p className="text-[11px] text-[var(--on-surface-variant)] tabular-nums">
            Aktuell: Ø {values.length ? fmt2(avg) : '–'} mit {values.length} Noten
          </p>

          {targetText.trim() !== '' && (
            <>
              {parsedTarget === null ? (
                <p className="text-xs font-medium text-[var(--error)]">
                  Ungültiges Ziel. Erlaubt: 1 bis 10, zum Beispiel 9 oder 8,5.
                </p>
              ) : validCount === null ? (
                <p className="text-xs font-medium text-[var(--error)]">
                  Anzahl der Noten: 1 bis 20.
                </p>
              ) : rescueResult ? (
                <div
                  className={`rounded-lg px-3 py-2 text-xs font-semibold border tabular-nums ${
                    rescueResult.status === 'reached' || rescueResult.status === 'safe'
                      ? 'bg-[#16A34A]/10 border-[#16A34A]/30 text-[#16A34A]'
                      : rescueResult.status === 'impossible'
                        ? 'bg-[var(--error-container)]/60 border-[var(--error)]/40 text-[var(--error)]'
                        : 'bg-[var(--primary-container)]/40 border-[var(--primary)]/35 text-[var(--primary)]'
                  }`}
                >
                  {rescueResult.message}
                </div>
              ) : null}
            </>
          )}
        </section>

        {/* 5. Trend */}
        <section className="lg:col-span-12 bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-[var(--on-surface)]">Trend</h2>
          {values.length < 2 ? (
            <p className="text-xs text-[var(--on-surface-variant)]">
              Für einen Verlauf braucht es mindestens zwei Noten.
            </p>
          ) : (
            <TrendChart values={values} simFrom={realSorted.length} />
          )}
        </section>
      </div>
    </div>
  );
}

function TrendChart({ values, simFrom }: { values: number[]; simFrom: number }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const running = useMemo(
    () =>
      values.map((_, i) => {
        const sub = values.slice(0, i + 1);
        return sub.reduce((a, b) => a + b, 0) / sub.length;
      }),
    [values],
  );

  const w = 640;
  const h = 190;
  const padL = 28;
  const padR = 16;
  const padT = 12;
  const padB = 14;

  const yPos = (v: number) => {
    const clamped = Math.max(4, Math.min(10, v));
    return h - padB - ((clamped - 4) / 6) * (h - padT - padB);
  };
  const xPos = (i: number) =>
    values.length <= 1
      ? padL
      : padL + (i * (w - padL - padR)) / (values.length - 1);

  const gradePoints = values.map((v, i) => `${xPos(i)},${yPos(v)}`).join(' ');
  const avgPoints = running.map((v, i) => `${xPos(i)},${yPos(v)}`).join(' ');

  return (
    <div className="space-y-2.5">
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full min-w-[320px] h-48 select-none">
          {[4, 5, 6, 7, 8, 9, 10].map((g) => {
            const y = yPos(g);
            return (
              <g key={g}>
                <line
                  x1={padL}
                  y1={y}
                  x2={w - padR}
                  y2={y}
                  stroke="var(--outline-variant)"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--on-surface-variant)"
                  className="font-mono-tabular"
                >
                  {g}
                </text>
              </g>
            );
          })}

          <polyline
            fill="none"
            stroke="var(--primary)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={gradePoints}
          />
          <polyline
            fill="none"
            stroke="#E44D25"
            strokeWidth="2"
            strokeDasharray="6 5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={avgPoints}
          />

          {values.map((v, i) => {
            const cx = xPos(i);
            const cy = yPos(v);
            const isSim = i >= simFrom;
            return (
              <g
                key={i}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={hoverIdx === i ? 6 : 4.5}
                  fill={isSim ? 'var(--surface)' : 'var(--primary)'}
                  stroke="var(--primary)"
                  strokeWidth="2"
                />
                {hoverIdx === i && (
                  <text
                    x={cx}
                    y={Math.max(12, cy - 10)}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="var(--on-surface)"
                  >
                    {fmt2(v)} (Ø {fmt2(running[i])})
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--on-surface-variant)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)]" />
          Note
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#E44D25]" />
          Ø bis dahin
        </span>
        {values.length > simFrom && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-[var(--primary)] bg-[var(--surface)]" />
            Testnote
          </span>
        )}
      </div>
    </div>
  );
}

// =============================================================
// FEHLZEIT IN % CARD
// =============================================================
function AbsencePercentCard({
  absences,
  weeklyHours,
  darkMode,
}: {
  absences: Absence[];
  weeklyHours: number;
  darkMode: boolean;
}) {
  const missed = useMemo(
    () => absences.reduce((sum, a) => sum + hoursOfAbsence(a), 0),
    [absences],
  );
  const total = weeklyHours * ABSENCE_RULES.SCHOOL_WEEKS;
  const pct = total > 0 ? (missed * 100) / total : 0;
  const limit = ABSENCE_RULES.LIMIT_PERCENT;
  const color =
    pct >= limit
      ? 'var(--error)'
      : pct >= limit * 0.6
        ? gradeColor(6, darkMode)
        : '#16A34A';

  const progressPct = Math.min(100, Math.max(0, (pct / limit) * 100));

  return (
    <section className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] p-5 space-y-2.5">
      <div className="flex items-baseline justify-between gap-4 flex-wrap">
        <h2 className="text-sm font-bold text-[var(--on-surface)]">Fehlzeit in %</h2>
        <span className="text-xs text-[var(--on-surface-variant)] tabular-nums">
          {missed} von ca. {total} Unterrichtsstunden
        </span>
      </div>

      <div className="text-3xl font-black tabular-nums" style={{ color }}>
        {fmt1(pct)} %
      </div>

      <div className="h-2 rounded-full bg-[var(--surface-variant)] overflow-hidden">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${progressPct}%`, backgroundColor: color }}
        />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px] text-[var(--on-surface-variant)] tabular-nums">
        <span>Richtwert: {limit} % Fehlzeit (Balken = Anteil an dieser Grenze)</span>
        <span>
          Schätzung: ca. {weeklyHours} Wochenstunden × {ABSENCE_RULES.SCHOOL_WEEKS} Unterrichtswochen
        </span>
      </div>
    </section>
  );
}

function DonutChart({
  buckets,
  total,
  average,
  darkMode,
}: {
  buckets: { bucket: number; count: number }[];
  total: number;
  average: number;
  darkMode: boolean;
}) {
  const palette = gradeBucketColors(darkMode);
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex items-center gap-6">
      <div className="relative w-36 h-36 shrink-0">
        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke="var(--surface-variant)"
            strokeWidth="18"
          />
          {total > 0 &&
            buckets.map((b, i) => {
              if (b.count === 0) return null;
              const frac = b.count / total;
              const len = frac * c;
              const segOffset = offset;
              offset += len;
              return (
                <circle
                  key={b.bucket}
                  cx="70"
                  cy="70"
                  r={r}
                  fill="none"
                  stroke={palette[i]}
                  strokeWidth="18"
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-segOffset}
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-bold text-[var(--on-surface)] tabular-nums">
            {average > 0 ? fmt2(average) : '–'}
          </span>
          <span className="text-[10px] text-[var(--on-surface-variant)]">Schnitt</span>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs tabular-nums">
        {buckets.map((b, i) => (
          <div key={b.bucket} className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: palette[i] }}
              />
              <span className="font-semibold text-[var(--on-surface)]">Note {b.bucket}</span>
            </div>
            <span className="text-[var(--on-surface-variant)]">{b.count}×</span>
          </div>
        ))}
      </div>
    </div>
  );
}
