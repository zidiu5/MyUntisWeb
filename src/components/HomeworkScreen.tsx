import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, ClipboardList, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchHomework, localPrefs } from '../services/untisApi';
import { Homework } from '../types/untis';
import { getSubjectColor, hexToRgba } from '../utils/colors';
import { addDays, daysBetween, formatGermanDate, todayIso } from '../utils/dates';

type HomeworkFilter = 'today' | 'tomorrow' | 'week' | 'all';

export function HomeworkScreen() {
  const { session, darkMode, subjectColors, registerKnownSubjects } = useApp();
  const [items, setItems] = useState<Homework[]>([]);
  const [filter, setFilter] = useState<HomeworkFilter>('week');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHomework = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchHomework(session);
      setItems(data);
      registerKnownSubjects(data.map((h) => h.subjectShortName));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Fehler beim Laden der Aufgaben');
    } finally {
      setLoading(false);
    }
  }, [session, registerKnownSubjects]);

  useEffect(() => {
    loadHomework();
  }, [loadHomework]);

  const toggleDone = (id: number) => {
    setItems((prev) => {
      const next = prev.map((h) => (h.id === id ? { ...h, isCompleted: !h.isCompleted } : h));
      localPrefs.setCompletedHomeworkIds(next.filter((h) => h.isCompleted).map((h) => h.id));
      return next;
    });
  };

  const today = todayIso();
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 7);

  const openCount = useMemo(() => items.filter((h) => !h.isCompleted).length, [items]);

  const filtered = useMemo(() => {
    return items.filter((h) => {
      if (filter === 'today') return h.dueDate <= today;
      if (filter === 'tomorrow') return h.dueDate === tomorrow;
      if (filter === 'week') return h.dueDate <= weekEnd;
      return true;
    });
  }, [items, filter, today, tomorrow, weekEnd]);

  const grouped = useMemo(() => {
    const map = new Map<string, Homework[]>();
    for (const hw of filtered) {
      const list = map.get(hw.dueDate) || [];
      list.push(hw);
      map.set(hw.dueDate, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const sectionLabel = (iso: string) => {
    const diff = daysBetween(today, iso);
    if (diff < 0) return `Überfällig · ${formatGermanDate(iso, { day: '2-digit', month: '2-digit' })}`;
    if (diff === 0) return 'Heute';
    if (diff === 1) return 'Morgen';
    return formatGermanDate(iso, { weekday: 'long', day: '2-digit', month: '2-digit' });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-[var(--surface)] border-b border-[var(--outline-variant)]/50 px-4 md:px-6 pt-3 pb-3 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">Aufgaben</h1>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[var(--primary-container)] text-[var(--on-primary-container)]">
                {openCount} offen
              </span>
            </div>
            <button
              onClick={loadHomework}
              disabled={loading}
              aria-label="Aktualisieren"
              className="md:hidden p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex gap-2 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'today', label: 'Heute' },
                  { id: 'tomorrow', label: 'Morgen' },
                  { id: 'week', label: 'Woche' },
                  { id: 'all', label: 'Alle' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    filter === f.id
                      ? 'bg-[var(--primary)] text-white'
                      : 'bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              onClick={loadHomework}
              disabled={loading}
              aria-label="Aktualisieren"
              className="hidden md:flex p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4">
        <div className="max-w-6xl mx-auto space-y-5">
          {error && (
            <div className="bg-[var(--error-container)] text-[var(--on-error-container)] rounded-2xl p-3 text-xs">
              {error}
            </div>
          )}

          {!loading && grouped.length === 0 && (
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 p-10 text-center mt-2">
              <ClipboardList className="w-10 h-10 mx-auto text-[#2E7D32]/70 mb-2" />
              <p className="text-sm font-semibold text-[var(--on-surface)]">
                Keine Aufgaben in diesem Zeitraum
              </p>
              <p className="text-xs text-[var(--on-surface-variant)] mt-1">
                Du bist bestens vorbereitet.
              </p>
            </div>
          )}

          {grouped.map(([dateIso, hwList]) => (
            <div key={dateIso} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h2
                  className={`text-xs font-bold uppercase tracking-wide ${
                    dateIso < today
                      ? 'text-[var(--error)]'
                      : 'text-[var(--on-surface-variant)]'
                  }`}
                >
                  {sectionLabel(dateIso)}
                </h2>
                <span className="text-[11px] text-[var(--on-surface-variant)]">
                  {hwList.length} {hwList.length === 1 ? 'Aufgabe' : 'Aufgaben'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {hwList.map((hw) => {
                  const subjCol = getSubjectColor(hw.subjectShortName, subjectColors);
                  const overdue = !hw.isCompleted && hw.dueDate < today;
                  const diff = daysBetween(today, hw.dueDate);
                  const dueLabel =
                    diff < 0
                      ? 'Überfällig'
                      : diff === 0
                        ? 'Heute fällig'
                        : diff === 1
                          ? 'Morgen'
                          : `In ${diff} Tagen`;

                  return (
                    <div
                      key={hw.id}
                      onClick={() => toggleDone(hw.id)}
                      className={`bg-[var(--surface)] rounded-2xl p-4 shadow-xs border transition cursor-pointer flex items-start gap-3 ${
                        overdue
                          ? 'border-[var(--error)]/60'
                          : 'border-[var(--outline-variant)]/50'
                      } ${hw.isCompleted ? 'opacity-60' : ''}`}
                    >
                      <button
                        type="button"
                        aria-label={hw.isCompleted ? 'Als offen markieren' : 'Als erledigt markieren'}
                        className="mt-0.5 shrink-0 text-[var(--primary)] cursor-pointer"
                      >
                        {hw.isCompleted ? (
                          <CheckCircle2 className="w-5 h-5 text-[#2E7D32]" />
                        ) : (
                          <Circle className="w-5 h-5 text-[var(--on-surface-variant)]" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span
                              className="text-[11px] font-bold px-2 py-0.5 rounded-lg"
                              style={{
                                backgroundColor: hexToRgba(subjCol, darkMode ? 0.28 : 0.14),
                                color: darkMode ? '#FFFFFF' : subjCol,
                              }}
                            >
                              {hw.subjectShortName}
                            </span>
                            <span className="text-xs font-semibold text-[var(--on-surface)]">
                              {hw.subjectName}
                            </span>
                          </div>

                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              overdue
                                ? 'bg-[var(--error-container)] text-[var(--on-error-container)]'
                                : hw.isCompleted
                                  ? 'bg-[#2E7D32]/15 text-[#2E7D32]'
                                  : 'bg-[var(--surface-variant)]/70 text-[var(--on-surface-variant)]'
                            }`}
                          >
                            {hw.isCompleted ? 'Erledigt' : dueLabel}
                          </span>
                        </div>

                        <p
                          className={`text-sm text-[var(--on-surface)] mt-1.5 leading-snug ${
                            hw.isCompleted ? 'line-through' : ''
                          }`}
                        >
                          {hw.text}
                        </p>

                        <div className="flex items-center justify-between text-[11px] text-[var(--on-surface-variant)] mt-2">
                          <span>{hw.teacherName || 'Lehrperson'}</span>
                          <span>
                            Fällig:{' '}
                            {formatGermanDate(hw.dueDate, { day: '2-digit', month: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
