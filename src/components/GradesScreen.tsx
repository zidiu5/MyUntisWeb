import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  RefreshCw,
  RotateCcw,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchAbsences, fetchGradesAndYears } from '../services/untisApi';
import { Absence, SchoolYearOption, SubjectWithGrades } from '../types/untis';
import { getSubjectColor, gradeBucketColors, gradeColor, hexToRgba } from '../utils/colors';
import { formatGermanDate } from '../utils/dates';

type MainTab = 'register' | 'absences';
type SubTab = 'list' | 'analytics';

export function parseGradeInput(raw: string): number | null {
  const s = raw.trim().replace(',', '.');
  if (!s) return null;
  if (s.includes('/')) {
    const [a, b] = s.split('/').map(Number);
    if (!Number.isNaN(a) && !Number.isNaN(b) && a >= 1 && b <= 10) return (a + b) / 2;
    return null;
  }
  if (s.endsWith('+')) {
    const base = Number(s.slice(0, -1));
    return !Number.isNaN(base) && base >= 1 && base <= 10 ? base + 0.25 : null;
  }
  if (s.endsWith('-')) {
    const base = Number(s.slice(0, -1));
    return !Number.isNaN(base) && base >= 1 && base <= 10 ? base - 0.25 : null;
  }
  const num = Number(s);
  if (!Number.isNaN(num) && num >= 1 && num <= 10) return num;
  return null;
}

function goalNeededFor(values: number[], target: number): string {
  const n = values.length;
  if (n === 0) return `Du brauchst mindestens ${target.toFixed(1)}`;
  const sum = values.reduce((a, b) => a + b, 0);
  const currentAvg = sum / n;
  if (Math.round(currentAvg) >= target) {
    return 'Bereits erreicht';
  }
  // Needed single grade so rounded average >= target => avg >= target - 0.5
  const threshold = target - 0.5;
  const needed = threshold * (n + 1) - sum;
  if (needed > 10) {
    return `Mit 1 Note nicht erreichbar (bräuchte ${needed.toFixed(2)})`;
  }
  if (needed <= 4) {
    return 'Fast sicher erreicht (≥ 4.0)';
  }
  return `Nächste Note mindestens ${needed.toFixed(2)}`;
}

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
  const [expandedAbsenceId, setExpandedAbsenceId] = useState<number | null>(null);
  const [simGrades, setSimGrades] = useState<Record<number, { label: string; value: number }[]>>(
    {},
  );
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

  const stats = useMemo(() => {
    const subjectStats = subjects.map((s) => {
      const sims = simGrades[s.lessonId] || [];
      const vals = [...s.entries.map((e) => e.markValue), ...sims.map((x) => x.value)];
      const realAvg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      const parsedFinal = parseGradeInput(s.finalMarkName);
      const reportMark = sims.length === 0 && parsedFinal !== null ? parsedFinal : Math.round(realAvg);
      return {
        subject: s,
        vals,
        realAvg,
        reportMark,
        hasSim: sims.length > 0,
      };
    });

    const allVals = subjectStats.flatMap((x) => x.vals);
    const overallReal =
      allVals.length > 0 ? allVals.reduce((a, b) => a + b, 0) / allVals.length : 0;
    const overallReport =
      subjectStats.length > 0
        ? subjectStats.reduce((a, b) => a + b.reportMark, 0) / subjectStats.length
        : 0;

    // Buckets 4..10
    const buckets = [4, 5, 6, 7, 8, 9, 10].map((b) => ({
      bucket: b,
      count: allVals.filter((v) => Math.max(4, Math.min(10, Math.round(v))) === b).length,
    }));

    return { subjectStats, overallReal, overallReport, totalCount: allVals.length, buckets };
  }, [subjects, simGrades]);

  const excusedCount = useMemo(() => absences.filter((a) => a.isExcused).length, [absences]);
  const unexcusedCount = absences.length - excusedCount;

  return (
    <div className="flex flex-col h-full">
      {/* Sticky Header */}
      <div className="bg-[var(--surface)] border-b border-[var(--outline-variant)]/50 px-4 pt-3 pb-2.5 sticky top-0 z-20">
        <div className="flex items-center justify-between mb-2.5">
          <h1 className="text-lg font-bold text-[var(--on-surface)]">Noten & Fehlstunden</h1>
          <button
            onClick={loadData}
            disabled={loading}
            aria-label="Aktualisieren"
            className="p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Register / Fehlstunden toggle */}
        <div className="grid grid-cols-2 bg-[var(--surface-variant)]/60 p-1 rounded-xl">
          <button
            onClick={() => setMainTab('register')}
            className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mainTab === 'register'
                ? 'bg-[var(--surface)] text-[var(--primary)] shadow-sm'
                : 'text-[var(--on-surface-variant)]'
            }`}
          >
            Register
          </button>
          <button
            onClick={() => setMainTab('absences')}
            className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mainTab === 'absences'
                ? 'bg-[var(--surface)] text-[var(--primary)] shadow-sm'
                : 'text-[var(--on-surface-variant)]'
            }`}
          >
            Fehlstunden ({absences.length})
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {error && (
          <div className="bg-[var(--error-container)] text-[var(--on-error-container)] rounded-2xl p-3 text-xs">
            {error}
          </div>
        )}

        {mainTab === 'register' ? (
          <>
            {/* Year filter chips */}
            {years.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-0.5">
                {years.map((y, idx) => {
                  const active =
                    selectedYearId === y.id || (selectedYearId === null && idx === 0);
                  return (
                    <button
                      key={y.id}
                      onClick={() => setSelectedYearId(y.id)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[var(--primary)] text-white'
                          : 'bg-[var(--surface)] text-[var(--on-surface-variant)] border border-[var(--outline-variant)]/60'
                      }`}
                    >
                      {y.name}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Overview KPI cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[var(--surface)] rounded-2xl p-3.5 border border-[var(--outline-variant)]/50 shadow-xs">
                <div className="text-[11px] font-semibold text-[var(--on-surface-variant)]">
                  Realwert
                </div>
                <div
                  className="text-2xl font-extrabold mt-0.5"
                  style={{
                    color:
                      stats.overallReal > 0
                        ? gradeColor(stats.overallReal, darkMode)
                        : 'var(--on-surface)',
                  }}
                >
                  {stats.overallReal > 0 ? stats.overallReal.toFixed(2) : '–'}
                </div>
                <div className="text-[11px] text-[var(--on-surface-variant)] mt-0.5">
                  {stats.totalCount} Bewertungen
                </div>
              </div>

              <div className="bg-[var(--surface)] rounded-2xl p-3.5 border border-[var(--outline-variant)]/50 shadow-xs">
                <div className="text-[11px] font-semibold text-[var(--on-surface-variant)]">
                  Zeugnis Ø
                </div>
                <div
                  className="text-2xl font-extrabold mt-0.5"
                  style={{
                    color:
                      stats.overallReport > 0
                        ? gradeColor(stats.overallReport, darkMode)
                        : 'var(--on-surface)',
                  }}
                >
                  {stats.overallReport > 0 ? stats.overallReport.toFixed(2) : '–'}
                </div>
                <div className="text-[11px] text-[var(--on-surface-variant)] mt-0.5">
                  {subjects.length} Fächer
                </div>
              </div>
            </div>

            {/* Sub-tabs Register / Analyse */}
            <div className="flex gap-2">
              <button
                onClick={() => setSubTab('list')}
                className={`flex-1 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  subTab === 'list'
                    ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)]'
                    : 'bg-[var(--surface)] text-[var(--on-surface-variant)] border border-[var(--outline-variant)]/50'
                }`}
              >
                Register
              </button>
              <button
                onClick={() => setSubTab('analytics')}
                className={`flex-1 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                  subTab === 'analytics'
                    ? 'bg-[var(--primary-container)] text-[var(--on-primary-container)]'
                    : 'bg-[var(--surface)] text-[var(--on-surface-variant)] border border-[var(--outline-variant)]/50'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                Analyse
              </button>
            </div>

            {subTab === 'list' ? (
              <div className="space-y-2.5 pb-4">
                {stats.subjectStats.map(({ subject, vals, realAvg, reportMark, hasSim }) => {
                  const isExpanded = expandedLessonId === subject.lessonId;
                  const subjCol = getSubjectColor(subject.subjectShort, subjectColors);
                  const sims = simGrades[subject.lessonId] || [];
                  const target = goalTarget[subject.lessonId] ?? 8;

                  return (
                    <div
                      key={subject.lessonId}
                      className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 shadow-xs overflow-hidden"
                    >
                      {/* Header row */}
                      <button
                        onClick={() =>
                          setExpandedLessonId(isExpanded ? null : subject.lessonId)
                        }
                        className="w-full p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="px-2.5 py-1 rounded-xl text-xs font-bold shrink-0"
                            style={{
                              backgroundColor: hexToRgba(subjCol, darkMode ? 0.25 : 0.14),
                              color: darkMode ? '#FFFFFF' : subjCol,
                            }}
                          >
                            {subject.subjectShort}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[var(--on-surface)] truncate flex items-center gap-1.5">
                              {subject.subjectLong}
                              {hasSim && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--primary-container)] text-[var(--on-primary-container)]">
                                  Sim
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[var(--on-surface-variant)] truncate">
                              {subject.teachers || 'Lehrperson'} · {vals.length} Noten
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <div
                              className="text-base font-extrabold"
                              style={{ color: gradeColor(realAvg, darkMode) }}
                            >
                              {realAvg.toFixed(2)}
                            </div>
                            <div className="text-[10px] text-[var(--on-surface-variant)]">
                              Zeugnis: {reportMark}
                            </div>
                          </div>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-[var(--on-surface-variant)]" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[var(--on-surface-variant)]" />
                          )}
                        </div>
                      </button>

                      {/* Expanded body */}
                      {isExpanded && (
                        <div className="px-3.5 pb-4 pt-1 border-t border-[var(--outline-variant)]/40 space-y-3">
                          {subject.finalMarkName && (
                            <div className="rounded-xl px-3 py-2 bg-[var(--primary-container)]/50 text-xs flex items-center justify-between">
                              <span className="font-semibold text-[var(--on-primary-container)]">
                                Eingetragene Zeugnisnote
                              </span>
                              <span className="font-extrabold text-sm text-[var(--on-primary-container)]">
                                {subject.finalMarkName}
                              </span>
                            </div>
                          )}

                          {/* Real grades */}
                          <div className="space-y-1.5">
                            {subject.entries.map((e) => (
                              <div
                                key={e.id}
                                className="flex items-center justify-between gap-2 py-1.5 border-b border-[var(--outline-variant)]/25 last:border-b-0"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-[var(--on-surface)] truncate">
                                    {e.description || e.examType || 'Bewertung'}
                                  </div>
                                  <div className="text-[11px] text-[var(--on-surface-variant)]">
                                    {formatGermanDate(e.date, {
                                      day: '2-digit',
                                      month: '2-digit',
                                      year: 'numeric',
                                    })}
                                    {e.examType ? ` · ${e.examType}` : ''}
                                  </div>
                                </div>
                                <span
                                  className="text-sm font-extrabold px-2.5 py-1 rounded-xl shrink-0"
                                  style={{
                                    backgroundColor: hexToRgba(
                                      gradeColor(e.markValue, darkMode),
                                      0.14,
                                    ),
                                    color: gradeColor(e.markValue, darkMode),
                                  }}
                                >
                                  {e.markName}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* Testnoten Simulator */}
                          <div className="rounded-xl bg-[var(--surface-variant)]/35 p-3 space-y-2">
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
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold bg-[var(--primary-container)] text-[var(--on-primary-container)]"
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
                                    addSimGrade(
                                      subject.lessonId,
                                      simInput[subject.lessonId] || '',
                                    );
                                  }
                                }}
                                placeholder="z.B. 8+, 7/8, 9"
                                className="flex-1 bg-[var(--surface)] border border-[var(--outline)]/50 rounded-xl px-2.5 py-1.5 text-xs text-[var(--on-surface)] outline-none focus:border-[var(--primary)]"
                              />
                              <button
                                onClick={() =>
                                  addSimGrade(
                                    subject.lessonId,
                                    simInput[subject.lessonId] || '',
                                  )
                                }
                                className="px-3 py-1.5 rounded-xl bg-[var(--primary)] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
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
                                  className="px-2 py-0.5 rounded-lg bg-[var(--surface)] border border-[var(--outline-variant)] text-[11px] font-semibold text-[var(--on-surface)] cursor-pointer"
                                >
                                  +{q}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Ziel-Rechner */}
                          <div className="rounded-xl bg-[var(--surface-variant)]/35 p-3 space-y-2">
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
                                    className={`w-6 h-6 rounded-lg text-[11px] font-bold cursor-pointer ${
                                      target === t
                                        ? 'bg-[var(--primary)] text-white'
                                        : 'bg-[var(--surface)] text-[var(--on-surface-variant)]'
                                    }`}
                                  >
                                    {t}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <p className="text-xs text-[var(--on-surface-variant)]">
                              Ziel {target}:{' '}
                              <span className="font-semibold text-[var(--on-surface)]">
                                {goalNeededFor(vals, target)}
                              </span>
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Analytics Tab */
              <div className="space-y-3 pb-4">
                <div className="bg-[var(--surface)] rounded-2xl p-4 border border-[var(--outline-variant)]/50 shadow-xs">
                  <h2 className="text-sm font-bold text-[var(--on-surface)] mb-3">
                    Notenverteilung
                  </h2>
                  <DonutChart
                    buckets={stats.buckets}
                    total={stats.totalCount}
                    average={stats.overallReal}
                    darkMode={darkMode}
                  />
                </div>

                <div className="bg-[var(--surface)] rounded-2xl p-4 border border-[var(--outline-variant)]/50 shadow-xs space-y-2.5">
                  <h2 className="text-sm font-bold text-[var(--on-surface)]">
                    Fach-Übersicht
                  </h2>
                  {[...stats.subjectStats]
                    .sort((a, b) => b.realAvg - a.realAvg)
                    .map(({ subject, realAvg }) => {
                      const pct = Math.max(0, Math.min(100, (realAvg / 10) * 100));
                      const col = gradeColor(realAvg, darkMode);
                      return (
                        <div key={subject.lessonId} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-[var(--on-surface)]">
                              {subject.subjectLong}
                            </span>
                            <span className="font-bold" style={{ color: col }}>
                              {realAvg.toFixed(2)}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-[var(--surface-variant)]/70 overflow-hidden">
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
          <div className="space-y-3 pb-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[var(--surface)] rounded-2xl p-3 border border-[var(--outline-variant)]/50 text-center">
                <div className="text-lg font-extrabold text-[var(--on-surface)]">
                  {absences.length}
                </div>
                <div className="text-[11px] text-[var(--on-surface-variant)]">Gesamt</div>
              </div>
              <div className="bg-[var(--surface)] rounded-2xl p-3 border border-[var(--outline-variant)]/50 text-center">
                <div className="text-lg font-extrabold text-[#2E7D32]">{excusedCount}</div>
                <div className="text-[11px] text-[var(--on-surface-variant)]">Entschuldigt</div>
              </div>
              <div className="bg-[var(--surface)] rounded-2xl p-3 border border-[var(--outline-variant)]/50 text-center">
                <div className="text-lg font-extrabold text-[var(--error)]">
                  {unexcusedCount}
                </div>
                <div className="text-[11px] text-[var(--on-surface-variant)]">Offen</div>
              </div>
            </div>

            {absences.length === 0 && !loading ? (
              <div className="bg-[var(--surface)] rounded-2xl p-8 text-center border border-[var(--outline-variant)]/50">
                <p className="text-sm font-semibold text-[var(--on-surface)]">
                  Keine Fehlstunden eingetragen
                </p>
              </div>
            ) : (
              absences.map((a) => {
                const open = expandedAbsenceId === a.id;
                return (
                  <div
                    key={a.id}
                    onClick={() => setExpandedAbsenceId(open ? null : a.id)}
                    className="bg-[var(--surface)] rounded-2xl p-3.5 border border-[var(--outline-variant)]/50 shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[var(--on-surface)]">
                          {formatGermanDate(a.date, {
                            weekday: 'short',
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })}
                        </div>
                        <div className="text-xs text-[var(--on-surface-variant)]">
                          {a.startTime} – {a.endTime}
                          {a.subjectName ? ` · ${a.subjectName}` : ''}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                          a.isExcused
                            ? 'bg-[#2E7D32]/15 text-[#2E7D32]'
                            : 'bg-[var(--error-container)] text-[var(--on-error-container)]'
                        }`}
                      >
                        {a.isExcused ? 'Entschuldigt' : 'Unentschuldigt'}
                      </span>
                    </div>

                    {open && (a.reason || a.detail) && (
                      <div className="mt-2.5 pt-2.5 border-t border-[var(--outline-variant)]/35 text-xs space-y-1 text-[var(--on-surface-variant)]">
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
              })
            )}
          </div>
        )}
      </div>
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
    <div className="flex items-center gap-4">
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
          <span className="text-lg font-extrabold text-[var(--on-surface)]">
            {average > 0 ? average.toFixed(2) : '–'}
          </span>
          <span className="text-[10px] text-[var(--on-surface-variant)]">Schnitt</span>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
        {buckets.map((b, i) => (
          <div key={b.bucket} className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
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
