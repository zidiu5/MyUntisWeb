import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  MapPin,
  RefreshCw,
  Search,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchExams } from '../services/untisApi';
import { Exam } from '../types/untis';
import { getSubjectColor, hexToRgba } from '../utils/colors';
import { daysBetween, formatGermanDate, todayIso } from '../utils/dates';

type ExamFilter = 'upcoming' | 'past' | 'all';

export function ExamsScreen() {
  const { session, setRoute, darkMode, subjectColors, registerKnownSubjects } = useApp();
  const [exams, setExams] = useState<Exam[]>([]);
  const [filter, setFilter] = useState<ExamFilter>('all');
  const [search, setSearch] = useState('');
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = exams.filter((e) => {
      if (filter === 'upcoming' && e.isPast) return false;
      if (filter === 'past' && !e.isPast) return false;
      if (q) {
        const hay = `${e.subject} ${e.name} ${e.description} ${e.teachers.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (filter === 'past') return [...list].reverse();
    return list;
  }, [exams, filter, search]);

  const upcomingCount = useMemo(() => exams.filter((e) => !e.isPast).length, [exams]);
  const pastCount = exams.length - upcomingCount;

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 md:py-6 space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setRoute('dashboard')}
              aria-label="Zurück"
              className="md:hidden p-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-[var(--on-surface)] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">Prüfungen</h1>
              <p className="text-xs text-[var(--on-surface-variant)] tabular-nums">
                {upcomingCount} anstehend · {pastCount} vergangen
              </p>
            </div>
          </div>
          <button
            onClick={loadExams}
            disabled={loading}
            aria-label="Aktualisieren"
            className="md:hidden p-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-[var(--on-surface-variant)] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial sm:w-56">
            <Search className="w-3.5 h-3.5 text-[var(--on-surface-variant)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Fach oder Thema suchen…"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-xs text-[var(--on-surface)] outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div className="inline-flex bg-[var(--surface-variant)]/70 p-0.5 rounded-lg border border-[var(--outline-variant)]">
            {(
              [
                { id: 'all', label: 'Alle' },
                { id: 'upcoming', label: 'Anstehend' },
                { id: 'past', label: 'Vergangen' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  filter === f.id
                    ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs'
                    : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            onClick={loadExams}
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
        <div className="bg-[var(--error-container)] text-[var(--on-error-container)] rounded-xl p-3 text-xs">
          {error}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] p-10 text-center">
          <GraduationCap className="w-9 h-9 mx-auto text-[var(--secondary)]/70 mb-2" />
          <p className="text-sm font-semibold text-[var(--on-surface)]">
            Keine Prüfungen gefunden
          </p>
        </div>
      )}

      {/* Desktop Table */}
      {filtered.length > 0 && (
        <div className="hidden md:block bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--outline-variant)] bg-[var(--bg)]/70 text-[11px] font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">
                <th className="py-2.5 px-4 w-36">Datum</th>
                <th className="py-2.5 px-3 w-28">Zeit</th>
                <th className="py-2.5 px-3 w-24">Fach</th>
                <th className="py-2.5 px-3">Prüfung & Stoff</th>
                <th className="py-2.5 px-3 w-36">Raum / Lehrperson</th>
                <th className="py-2.5 px-4 w-28 text-right">Status / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--outline-variant)]">
              {filtered.map((exam, idx) => {
                const subjCol = getSubjectColor(exam.subject || exam.name, subjectColors);
                const diff = daysBetween(today, exam.date);
                const isSoon = !exam.isPast && diff >= 0 && diff <= 3;

                return (
                  <tr
                    key={`${exam.id}-${exam.date}-${idx}`}
                    className={`hover:bg-[var(--surface-variant)]/30 transition ${
                      exam.isPast ? 'opacity-70' : ''
                    }`}
                  >
                    <td className="py-3 px-4 align-top text-xs font-semibold text-[var(--on-surface)] tabular-nums whitespace-nowrap">
                      {formatGermanDate(exam.date, {
                        weekday: 'short',
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3 px-3 align-top font-mono-tabular text-xs text-[var(--on-surface-variant)] whitespace-nowrap">
                      {exam.startTime}–{exam.endTime}
                    </td>
                    <td className="py-3 px-3 align-top">
                      <span
                        className="inline-block px-2 py-0.5 rounded-md text-[11px] font-bold"
                        style={{
                          backgroundColor: hexToRgba(subjCol, darkMode ? 0.25 : 0.14),
                          color: darkMode ? '#FFFFFF' : subjCol,
                        }}
                      >
                        {exam.subject || 'PRÜF'}
                      </span>
                    </td>
                    <td className="py-3 px-3 align-top">
                      <div className="text-sm font-semibold text-[var(--on-surface)]">
                        {exam.name}
                      </div>
                      {exam.description && (
                        <div className="text-xs text-[var(--on-surface-variant)] mt-0.5">
                          {exam.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 align-top text-xs text-[var(--on-surface-variant)]">
                      <div>{exam.rooms.length ? `Raum ${exam.rooms.join(', ')}` : '–'}</div>
                      {exam.teachers.length > 0 && (
                        <div className="text-[11px]">{exam.teachers.join(', ')}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 align-top text-right tabular-nums">
                      {exam.grade ? (
                        <span className="text-sm font-bold text-[var(--primary)]">
                          Note {exam.grade}
                        </span>
                      ) : !exam.isPast ? (
                        <span
                          className={`text-xs font-semibold ${
                            diff === 0
                              ? 'text-[var(--error)]'
                              : isSoon
                                ? 'text-[#D97706]'
                                : 'text-[var(--on-surface-variant)]'
                          }`}
                        >
                          {diff === 0 ? 'Heute' : diff === 1 ? 'Morgen' : `in ${diff} Tagen`}
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--on-surface-variant)]">Abgeschlossen</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Mobile Cards */}
      <div className="md:hidden space-y-2.5">
        {filtered.map((exam, idx) => {
          const subjCol = getSubjectColor(exam.subject || exam.name, subjectColors);
          const diff = daysBetween(today, exam.date);
          const open = expandedId === exam.id;
          const isSoon = !exam.isPast && diff >= 0 && diff <= 3;

          return (
            <div
              key={`${exam.id}-${exam.date}-${idx}`}
              onClick={() => setExpandedId(open ? null : exam.id)}
              className={`bg-[var(--surface)] rounded-xl p-3.5 border transition cursor-pointer ${
                exam.isPast
                  ? 'opacity-70 border-[var(--outline-variant)]'
                  : isSoon
                    ? 'border-[#D97706]'
                    : 'border-[var(--outline-variant)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className="px-2 py-0.5 rounded-md text-xs font-bold shrink-0 mt-0.5"
                    style={{
                      backgroundColor: hexToRgba(subjCol, darkMode ? 0.25 : 0.14),
                      color: darkMode ? '#FFFFFF' : subjCol,
                    }}
                  >
                    {exam.subject || 'PRÜF'}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--on-surface)]">{exam.name}</div>
                    <div className="text-xs text-[var(--on-surface-variant)] mt-0.5 tabular-nums">
                      {formatGermanDate(exam.date, {
                        weekday: 'short',
                        day: '2-digit',
                        month: '2-digit',
                      })}{' '}
                      · {exam.startTime}–{exam.endTime}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {exam.grade ? (
                    <span className="text-xs font-bold text-[var(--primary)]">
                      Note {exam.grade}
                    </span>
                  ) : !exam.isPast ? (
                    <span
                      className={`text-[11px] font-semibold ${
                        diff === 0
                          ? 'text-[var(--error)]'
                          : isSoon
                            ? 'text-[#D97706]'
                            : 'text-[var(--on-surface-variant)]'
                      }`}
                    >
                      {diff === 0 ? 'Heute' : diff === 1 ? 'Morgen' : `in ${diff} T.`}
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
                <div className="mt-2.5 pt-2.5 border-t border-[var(--outline-variant)] space-y-1 text-xs text-[var(--on-surface-variant)]">
                  {exam.description && (
                    <p className="text-[var(--on-surface)] leading-relaxed">{exam.description}</p>
                  )}
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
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
        })}
      </div>
    </div>
  );
}
