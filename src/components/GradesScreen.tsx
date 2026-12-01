import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  RefreshCw,
  RotateCcw,
  Star,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchAbsences, fetchGradesAndYears } from '../services/untisApi';
import { Absence, SchoolYearOption, SubjectWithGrades } from '../types/untis';
import { getSubjectColor, gradeBucketColors, gradeColor, hexToRgba } from '../utils/colors';
import { formatGermanDate } from '../utils/dates';
import {
  ComputedSubjectStat,
  SimGradeEntry,
  computeSubjectStats,
  goalNeededFor,
  parseGradeInput,
} from '../utils/grades';

type MainTab = 'register' | 'absences';
type SubTab = 'list' | 'analytics';

export function GradesScreen() {
  const { session, darkMode, subjectColors, registerKnownSubjects } = useApp();
  const [mainTab, setMainTab] = useState<MainTab>('register');
  const [subTab, setSubTab] = useState<SubTab>('list');

  const [years, setYears] = useState<SchoolYearOption[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<number | null>(null);
  const [subjects, setSubjects] = useState<SubjectWithGrades[]>([]);
  const [absences, setAbsences] = useState<Absence[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [expandedLessonId, setExpandedLessonId] = useState<number | null>(null);
  const [desktopLessonId, setDesktopLessonId] = useState<number | null>(null);
  const [expandedAbsenceId, setExpandedAbsenceId] = useState<number | null>(null);
  const [simGrades, setSimGrades] = useState<Record<number, SimGradeEntry[]>>({});
  const [simInput, setSimInput] = useState<Record<number, string>>({});
  const [goalTarget, setGoalTarget] = useState<Record<number, number>>({});

  const loadData = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const [gRes, absRes] = await Promise.all([
        fetchGradesAndYears(session, selectedYearId),
        fetchAbsences(session),
      ]);
      setSubjects(gRes.subjects);
      setYears(gRes.years);
      setAbsences(absRes);
      registerKnownSubjects(gRes.subjects.map((s) => s.subjectShort));
      if (gRes.subjects.length > 0) {
        setDesktopLessonId((prev) =>
          prev && gRes.subjects.some((s) => s.lessonId === prev)
            ? prev
            : gRes.subjects[0].lessonId,
        );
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

  const addSimGrade = (lessonId: number, raw: string) => {
    const val = parseGradeInput(raw);
    if (val === null) return;
    setSimGrades((prev) => ({
      ...prev,
      [lessonId]: [...(prev[lessonId] || []), { label: raw.trim(), value: val }],
    }));
    setSimInput((prev) => ({ ...prev, [lessonId]: '' }));
  };

  const removeSimGrade = (lessonId: number, idx: number) => {
    setSimGrades((prev) => ({
      ...prev,
      [lessonId]: (prev[lessonId] || []).filter((_, i) => i !== idx),
    }));
  };

  const resetSim = (lessonId: number) => {
    setSimGrades((prev) => {
      const next = { ...prev };
      delete next[lessonId];
      return next;
    });
  };

  const stats = useMemo(() => computeSubjectStats(subjects, simGrades), [subjects, simGrades]);

  const excusedCount = useMemo(() => absences.filter((a) => a.isExcused).length, [absences]);
  const unexcusedCount = absences.length - excusedCount;

  const selectedDesktopStat =
    stats.subjectStats.find((x) => x.subject.lessonId === desktopLessonId) ||
    stats.subjectStats[0] ||
    null;

  const renderSubjectDetailBody = (item: ComputedSubjectStat) => {
    const { subject, vals } = item;
    const sims = simGrades[subject.lessonId] || [];
    const target = goalTarget[subject.lessonId] ?? 8;

    return (
      <div className="space-y-4">
        {subject.finalMarkName && (
          <div className="rounded-lg px-3.5 py-2 border border-[var(--primary)]/30 bg-[var(--primary-container)]/35 text-xs flex items-center justify-between">
            <span className="font-semibold text-[var(--on-primary-container)]">
              Eingetragene Zeugnisnote
            </span>
            <span className="font-bold text-sm text-[var(--on-primary-container)] tabular-nums">
              {subject.finalMarkName}
            </span>
          </div>
        )}

        {/* Grades table */}
        <div className="border border-[var(--outline-variant)] rounded-lg overflow-hidden">
          {subject.entries.length === 0 ? (
            <p className="text-xs text-[var(--on-surface-variant)] p-4 text-center">
              Keine einzelnen Noten eingetragen.
            </p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--outline-variant)] bg-[var(--bg)]/70 text-[11px] font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">
                  <th className="py-2 px-3 w-24">Datum</th>
                  <th className="py-2 px-3">Beschreibung</th>
                  <th className="py-2 px-3 w-28">Typ</th>
                  <th className="py-2 px-3 w-16 text-right">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--outline-variant)]">
                {subject.entries.map((e) => (
                  <tr key={e.id} className="hover:bg-[var(--surface-variant)]/30">
                    <td className="py-2.5 px-3 text-xs text-[var(--on-surface-variant)] tabular-nums whitespace-nowrap">
                      {formatGermanDate(e.date, {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-2.5 px-3 text-xs font-medium text-[var(--on-surface)]">
                      {e.description || e.examType || 'Bewertung'}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-[var(--on-surface-variant)]">
                      {e.examType || '–'}
                    </td>
                    <td
                      className="py-2.5 px-3 text-right text-sm font-bold tabular-nums"
                      style={{ color: gradeColor(e.markValue, darkMode) }}
                    >
                      {e.markName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
          {/* Testnoten Simulator */}
          <div className="rounded-lg border border-[var(--outline-variant)] bg-[var(--bg)]/50 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--on-surface)]">
                Testnoten Simulator
              </span>
              {sims.length > 0 && (
                <button
                  onClick={() => resetSim(subject.lessonId)}
                  className="text-[11px] font-semibold text-[var(--error)] flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Zurücksetzen
                </button>
              )}
            </div>

            {sims.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {sims.map((sg, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-[var(--primary-container)] text-[var(--on-primary-container)] tabular-nums"
                  >
                    {sg.label}
                    <button
                      onClick={() => removeSimGrade(subject.lessonId, i)}
                      aria-label="Entfernen"
                      className="hover:text-[var(--error)] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex gap-1.5">
              <input
                type="text"
                value={simInput[subject.lessonId] || ''}
                onChange={(e) =>
                  setSimInput((prev) => ({
                    ...prev,
                    [subject.lessonId]: e.target.value,
                  }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    addSimGrade(subject.lessonId, simInput[subject.lessonId] || '');
                  }
                }}
                placeholder="z.B. 8+, 7/8, 9"
                className="flex-1 min-w-0 bg-[var(--surface)] border border-[var(--outline-variant)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--on-surface)] outline-none focus:border-[var(--primary)]"
              />
              <button
                onClick={() => addSimGrade(subject.lessonId, simInput[subject.lessonId] || '')}
                className="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-[var(--on-primary)] text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Testnote
              </button>
            </div>

            <div className="flex flex-wrap gap-1">
              {['6', '7', '8', '9', '10'].map((q) => (
                <button
                  key={q}
                  onClick={() => addSimGrade(subject.lessonId, q)}
                  className="px-2 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--outline-variant)] hover:border-[var(--primary)] text-[11px] font-semibold text-[var(--on-surface)] tabular-nums cursor-pointer"
                >
                  +{q}
                </button>
              ))}
            </div>
          </div>

          {/* Ziel-Rechner */}
          <div className="rounded-lg border border-[var(--outline-variant)] bg-[var(--bg)]/50 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--on-surface)] flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[var(--primary)]" />
                Ziel-Rechner
              </span>
              <div className="flex gap-1">
                {[6, 7, 8, 9, 10].map((t) => (
                  <button
                    key={t}
                    onClick={() =>
                      setGoalTarget((prev) => ({
                        ...prev,
                        [subject.lessonId]: t,
                      }))
                    }
                    className={`w-6 h-6 rounded-md text-[11px] font-bold tabular-nums cursor-pointer ${
                      target === t
                        ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                        : 'bg-[var(--surface)] border border-[var(--outline-variant)] text-[var(--on-surface-variant)]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-[var(--on-surface-variant)]">
              Ziel {target}:{' '}
              <span className="font-semibold text-[var(--on-surface)] tabular-nums">
                {goalNeededFor(vals, target)}
              </span>
            </p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 md:py-6 space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">
              Noten & Fehlstunden
            </h1>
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
                      onClick={() => setSelectedYearId(y.id)}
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
                {stats.overallReal > 0 ? stats.overallReal.toFixed(2) : '–'}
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
                {stats.overallReport > 0 ? stats.overallReport.toFixed(2) : '–'}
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
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Master List */}
              <div className="lg:col-span-5 bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl overflow-hidden divide-y divide-[var(--outline-variant)]">
                {stats.subjectStats.map((item) => {
                  const { subject, vals, realAvg, reportMark, hasSim } = item;
                  const isExpanded = expandedLessonId === subject.lessonId;
                  const isDesktopSelected =
                    selectedDesktopStat?.subject.lessonId === subject.lessonId;
                  const subjCol = getSubjectColor(subject.subjectShort, subjectColors);

                  return (
                    <div
                      key={subject.lessonId}
                      className={
                        isDesktopSelected ? 'lg:bg-[var(--primary-container)]/25' : ''
                      }
                    >
                      <button
                        onClick={() => {
                          setDesktopLessonId(subject.lessonId);
                          setExpandedLessonId(isExpanded ? null : subject.lessonId);
                        }}
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[var(--surface-variant)]/35 transition"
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
                            <div className="text-sm font-semibold text-[var(--on-surface)] truncate flex items-center gap-1.5">
                              {subject.subjectLong}
                              {hasSim && (
                                <span className="text-[10px] font-semibold text-[var(--primary)]">
                                  · Sim
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--on-surface-variant)] truncate tabular-nums">
                              {subject.teachers || 'Lehrperson'} · {vals.length} Noten
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right tabular-nums">
                            <div
                              className="text-sm font-bold"
                              style={{
                                color:
                                  realAvg > 0
                                    ? gradeColor(realAvg, darkMode)
                                    : 'var(--on-surface)',
                              }}
                            >
                              {realAvg > 0 ? realAvg.toFixed(2) : subject.finalMarkName || '–'}
                            </div>
                            <div className="text-[11px] text-[var(--on-surface-variant)]">
                              Zeugnis: {reportMark || '–'}
                            </div>
                          </div>
                          <span className="lg:hidden">
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-[var(--on-surface-variant)]" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[var(--on-surface-variant)]" />
                            )}
                          </span>
                        </div>
                      </button>

                      {/* Mobile Accordion Detail */}
                      {isExpanded && (
                        <div className="lg:hidden px-4 pb-4 pt-2 border-t border-[var(--outline-variant)] bg-[var(--bg)]/40">
                          {renderSubjectDetailBody(item)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Right Desktop Detail Panel */}
              {selectedDesktopStat && (
                <div className="hidden lg:block lg:col-span-7 bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] p-5 sticky top-4">
                  <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-[var(--outline-variant)]">
                    <div>
                      <h2 className="text-lg font-bold text-[var(--on-surface)]">
                        {selectedDesktopStat.subject.subjectLong}
                      </h2>
                      <p className="text-xs text-[var(--on-surface-variant)] tabular-nums">
                        {selectedDesktopStat.subject.teachers || 'Lehrperson'} ·{' '}
                        {selectedDesktopStat.vals.length} Bewertungen
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <div
                        className="text-2xl font-bold"
                        style={{
                          color:
                            selectedDesktopStat.realAvg > 0
                              ? gradeColor(selectedDesktopStat.realAvg, darkMode)
                              : 'var(--on-surface)',
                        }}
                      >
                        {selectedDesktopStat.realAvg > 0
                          ? selectedDesktopStat.realAvg.toFixed(2)
                          : selectedDesktopStat.subject.finalMarkName || '–'}
                      </div>
                      <div className="text-xs text-[var(--on-surface-variant)]">
                        Zeugnis-Vorschlag: {selectedDesktopStat.reportMark || '–'}
                      </div>
                    </div>
                  </div>
                  {renderSubjectDetailBody(selectedDesktopStat)}
                </div>
              )}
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
                            {realAvg.toFixed(2)}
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
            {average > 0 ? average.toFixed(2) : '–'}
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
