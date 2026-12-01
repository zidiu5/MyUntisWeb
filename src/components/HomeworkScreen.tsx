import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, ClipboardList, RefreshCw, Search } from 'lucide-react';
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
  const [search, setSearch] = useState('');
  const [hideDone, setHideDone] = useState(false);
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
    const q = search.trim().toLowerCase();
    return items.filter((h) => {
      if (hideDone && h.isCompleted) return false;
      if (filter === 'today' && h.dueDate > today) return false;
      if (filter === 'tomorrow' && h.dueDate !== tomorrow) return false;
      if (filter === 'week' && h.dueDate > weekEnd) return false;
      if (q) {
        const hay = `${h.subjectShortName} ${h.subjectName} ${h.text} ${h.teacherName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, filter, search, hideDone, today, tomorrow, weekEnd]);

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
    if (diff < 0)
      return `Überfällig · ${formatGermanDate(iso, { day: '2-digit', month: '2-digit' })}`;
    if (diff === 0) return 'Heute';
    if (diff === 1) return 'Morgen';
    return formatGermanDate(iso, { weekday: 'long', day: '2-digit', month: '2-digit' });
  };

  const dueStatusText = (hw: Homework) => {
    if (hw.isCompleted) return { text: 'Erledigt', tone: 'done' as const };
    const diff = daysBetween(today, hw.dueDate);
    if (diff < 0) return { text: 'Überfällig', tone: 'overdue' as const };
    if (diff === 0) return { text: 'Heute fällig', tone: 'soon' as const };
    if (diff === 1) return { text: 'Morgen', tone: 'soon' as const };
    return { text: `In ${diff} Tagen`, tone: 'normal' as const };
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 md:py-6 space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">Aufgaben</h1>
            <p className="text-xs text-[var(--on-surface-variant)] tabular-nums">
              {openCount} offen · {items.length} gesamt
            </p>
          </div>
          <button
            onClick={loadHomework}
            disabled={loading}
            aria-label="Aktualisieren"
            className="md:hidden p-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-[var(--on-surface-variant)] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search */}
          <div className="relative flex-1 sm:flex-initial sm:w-56">
            <Search className="w-3.5 h-3.5 text-[var(--on-surface-variant)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Fach oder Aufgabe suchen…"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-xs text-[var(--on-surface)] outline-none focus:border-[var(--primary)]"
            />
          </div>

          {/* Segmented Filter */}
          <div className="inline-flex bg-[var(--surface-variant)]/70 p-0.5 rounded-lg border border-[var(--outline-variant)]">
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

          <label className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[var(--on-surface-variant)] cursor-pointer select-none px-2">
            <input
              type="checkbox"
              checked={hideDone}
              onChange={(e) => setHideDone(e.target.checked)}
              className="accent-[var(--primary)] rounded cursor-pointer"
            />
            Nur offene
          </label>

          <button
            onClick={loadHomework}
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
          <ClipboardList className="w-9 h-9 mx-auto text-[#16A34A]/70 mb-2" />
          <p className="text-sm font-semibold text-[var(--on-surface)]">
            Keine Aufgaben in dieser Ansicht
          </p>
          <p className="text-xs text-[var(--on-surface-variant)] mt-1">
            Passe den Zeitraum oder Suchfilter an.
          </p>
        </div>
      )}

      {/* Desktop Data Table */}
      {filtered.length > 0 && (
        <div className="hidden md:block bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--outline-variant)] bg-[var(--bg)]/70 text-[11px] font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">
                <th className="py-2.5 px-4 w-12">Status</th>
                <th className="py-2.5 px-3 w-48">Fach</th>
                <th className="py-2.5 px-3">Aufgabe</th>
                <th className="py-2.5 px-3 w-32">Lehrperson</th>
                <th className="py-2.5 px-3 w-28">Fällig am</th>
                <th className="py-2.5 px-4 w-28 text-right">Frist</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--outline-variant)]">
              {filtered.map((hw, idx) => {
                const subjCol = getSubjectColor(hw.subjectShortName, subjectColors);
                const status = dueStatusText(hw);
                return (
                  <tr
                    key={`${hw.id}-${hw.dueDate}-${idx}`}
                    onClick={() => toggleDone(hw.id)}
                    className={`hover:bg-[var(--surface-variant)]/35 transition cursor-pointer ${
                      hw.isCompleted ? 'opacity-55' : ''
                    }`}
                  >
                    <td className="py-3 px-4 align-top">
                      <button
                        type="button"
                        aria-label={
                          hw.isCompleted ? 'Als offen markieren' : 'Als erledigt markieren'
                        }
                        className="text-[var(--on-surface-variant)] hover:text-[#16A34A] cursor-pointer"
                      >
                        {hw.isCompleted ? (
                          <CheckCircle2 className="w-4.5 h-4.5 text-[#16A34A]" />
                        ) : (
                          <Circle className="w-4.5 h-4.5" />
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-3 align-top">
                      <div className="flex items-center gap-2">
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded-md max-w-28 truncate shrink-0"
                          style={{
                            backgroundColor: hexToRgba(subjCol, darkMode ? 0.25 : 0.14),
                            color: darkMode ? '#FFFFFF' : subjCol,
                          }}
                        >
                          {hw.subjectShortName}
                        </span>
                        <span className="text-xs font-medium text-[var(--on-surface-variant)] truncate">
                          {hw.subjectName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 align-top">
                      <span
                        className={`text-sm text-[var(--on-surface)] ${
                          hw.isCompleted ? 'line-through' : ''
                        }`}
                      >
                        {hw.text}
                      </span>
                    </td>
                    <td className="py-3 px-3 align-top text-xs text-[var(--on-surface-variant)]">
                      {hw.teacherName || '–'}
                    </td>
                    <td className="py-3 px-3 align-top text-xs font-medium text-[var(--on-surface)] tabular-nums">
                      {formatGermanDate(hw.dueDate, {
                        weekday: 'short',
                        day: '2-digit',
                        month: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-4 align-top text-right text-xs font-semibold tabular-nums">
                      <span
                        className={
                          status.tone === 'overdue'
                            ? 'text-[var(--error)]'
                            : status.tone === 'done'
                              ? 'text-[#16A34A]'
                              : status.tone === 'soon'
                                ? 'text-[#D97706]'
                                : 'text-[var(--on-surface-variant)]'
                        }
                      >
                        {status.text}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Mobile Grouped Card List */}
      <div className="md:hidden space-y-4">
        {grouped.map(([dateIso, hwList]) => (
          <div key={dateIso} className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2
                className={`text-xs font-bold uppercase tracking-wide ${
                  dateIso < today ? 'text-[var(--error)]' : 'text-[var(--on-surface-variant)]'
                }`}
              >
                {sectionLabel(dateIso)}
              </h2>
              <span className="text-[11px] text-[var(--on-surface-variant)] tabular-nums">
                {hwList.length}
              </span>
            </div>

            <div className="space-y-2">
              {hwList.map((hw, idx) => {
                const subjCol = getSubjectColor(hw.subjectShortName, subjectColors);
                const status = dueStatusText(hw);
                return (
                  <div
                    key={`${hw.id}-${hw.dueDate}-${idx}`}
                    onClick={() => toggleDone(hw.id)}
                    className={`bg-[var(--surface)] rounded-xl p-3.5 border transition cursor-pointer flex items-start gap-3 ${
                      status.tone === 'overdue'
                        ? 'border-[var(--error)]/60'
                        : 'border-[var(--outline-variant)]'
                    } ${hw.isCompleted ? 'opacity-60' : ''}`}
                  >
                    <button
                      type="button"
                      aria-label={hw.isCompleted ? 'Als offen markieren' : 'Als erledigt markieren'}
                      className="mt-0.5 shrink-0 cursor-pointer"
                    >
                      {hw.isCompleted ? (
                        <CheckCircle2 className="w-5 h-5 text-[#16A34A]" />
                      ) : (
                        <Circle className="w-5 h-5 text-[var(--on-surface-variant)]" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs font-bold"
                          style={{ color: darkMode ? '#FFFFFF' : subjCol }}
                        >
                          {hw.subjectShortName} · {hw.subjectName}
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            status.tone === 'overdue'
                              ? 'text-[var(--error)]'
                              : status.tone === 'done'
                                ? 'text-[#16A34A]'
                                : 'text-[var(--on-surface-variant)]'
                          }`}
                        >
                          {status.text}
                        </span>
                      </div>

                      <p
                        className={`text-sm text-[var(--on-surface)] mt-1 leading-snug ${
                          hw.isCompleted ? 'line-through' : ''
                        }`}
                      >
                        {hw.text}
                      </p>

                      <div className="text-[11px] text-[var(--on-surface-variant)] mt-1.5 tabular-nums">
                        {hw.teacherName ? `${hw.teacherName} · ` : ''}
                        Fällig: {formatGermanDate(hw.dueDate, { day: '2-digit', month: '2-digit' })}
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
  );
}
