import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  MapPin,
  RefreshCw,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchExams } from '../services/untisApi';
import { Exam } from '../types/untis';
import { getSubjectColor, hexToRgba } from '../utils/colors';
import { daysBetween, formatGermanDate, todayIso } from '../utils/dates';

export function ExamsScreen() {
  const { session, setRoute, darkMode, subjectColors, registerKnownSubjects } = useApp();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const loadExams = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchExams(session);
      setExams(data);
      registerKnownSubjects(data.map((e) => e.subject));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Prüfungen konnten nicht geladen werden');
    } finally {
      setLoading(false);
    }
  }, [session, registerKnownSubjects]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const today = todayIso();
  const upcoming = exams.filter((e) => !e.isPast);
  const past = [...exams.filter((e) => e.isPast)].reverse();

  const renderExamCard = (exam: Exam) => {
    const subjCol = getSubjectColor(exam.subject || exam.name, subjectColors);
    const diff = daysBetween(today, exam.date);
    const open = expandedId === exam.id;
    const isSoon = !exam.isPast && diff >= 0 && diff <= 3;

    return (
      <div
        key={exam.id}
        onClick={() => setExpandedId(open ? null : exam.id)}
        className={`bg-[var(--surface)] rounded-2xl p-4 shadow-xs border transition cursor-pointer ${
          exam.isPast
            ? 'opacity-70 border-[var(--outline-variant)]/40'
            : isSoon
              ? 'border-[#FFD600]'
              : 'border-[var(--outline-variant)]/50'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="px-2.5 py-1 rounded-xl text-xs font-bold shrink-0 mt-0.5"
              style={{
                backgroundColor: hexToRgba(subjCol, darkMode ? 0.25 : 0.14),
                color: darkMode ? '#FFFFFF' : subjCol,
              }}
            >
              {exam.subject || 'PRÜF'}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[var(--on-surface)]">{exam.name}</div>
              <div className="text-xs text-[var(--on-surface-variant)] mt-0.5">
                {formatGermanDate(exam.date, {
                  weekday: 'short',
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                })}{' '}
                · {exam.startTime} – {exam.endTime}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {exam.grade ? (
              <span className="px-2.5 py-0.5 rounded-xl bg-[var(--primary-container)] text-[var(--on-primary-container)] text-xs font-extrabold">
                Note {exam.grade}
              </span>
            ) : !exam.isPast ? (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  diff === 0
                    ? 'bg-[var(--error-container)] text-[var(--on-error-container)]'
                    : isSoon
                      ? 'bg-[#FFD600]/25 text-[#997A00] dark:text-[#FFD600]'
                      : 'bg-[var(--surface-variant)]/70 text-[var(--on-surface-variant)]'
                }`}
              >
                {diff === 0 ? 'Heute' : diff === 1 ? 'Morgen' : `In ${diff} Tagen`}
              </span>
            ) : null}
            {open ? (
              <ChevronUp className="w-4 h-4 text-[var(--on-surface-variant)]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--on-surface-variant)]" />
            )}
          </div>
        </div>

        {open && (
          <div className="mt-3 pt-2.5 border-t border-[var(--outline-variant)]/35 space-y-1.5 text-xs text-[var(--on-surface-variant)]">
            {exam.description && (
              <p className="text-[var(--on-surface)] leading-relaxed">{exam.description}</p>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5">
              {exam.teachers.length > 0 && (
                <span className="inline-flex items-center gap-1">
                  <User className="w-3.5 h-3.5" />
                  {exam.teachers.join(', ')}
                </span>
              )}
              {exam.rooms.length > 0 && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  Raum {exam.rooms.join(', ')}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full">
      <div className="bg-[var(--surface)] border-b border-[var(--outline-variant)]/50 px-3 md:px-6 py-2.5 md:py-3 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setRoute('dashboard')}
              aria-label="Zurück"
              className="md:hidden p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface)] cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">Prüfungen</h1>
          </div>
          <button
            onClick={loadExams}
            disabled={loading}
            aria-label="Aktualisieren"
            className="p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4">
        <div className="max-w-6xl mx-auto space-y-5">
          {error && (
            <div className="bg-[var(--error-container)] text-[var(--on-error-container)] rounded-2xl p-3 text-xs">
              {error}
            </div>
          )}

          {!loading && exams.length === 0 && (
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 p-10 text-center mt-2">
              <GraduationCap className="w-10 h-10 mx-auto text-[#6A1B9A]/70 mb-2" />
              <p className="text-sm font-semibold text-[var(--on-surface)]">
                Keine Prüfungen eingetragen
              </p>
            </div>
          )}

          {upcoming.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--on-surface-variant)] px-1">
                Anstehende Prüfungen ({upcoming.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {upcoming.map(renderExamCard)}
              </div>
            </div>
          )}

          {past.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--on-surface-variant)] px-1">
                Vergangene Prüfungen ({past.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {past.map(renderExamCard)}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
