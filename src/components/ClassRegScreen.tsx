import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, RefreshCw, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchClassReg } from '../services/untisApi';
import { ClassRegEntry } from '../types/untis';
import { formatGermanDate } from '../utils/dates';

type RegFilter = 'all' | 'personal' | 'class';

export function ClassRegScreen() {
  const { session, setRoute } = useApp();
  const [entries, setEntries] = useState<ClassRegEntry[]>([]);
  const [filter, setFilter] = useState<RegFilter>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadEntries = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchClassReg(session);
      setEntries(data);
    } catch (e: unknown) {
      setError(
        e instanceof Error ? e.message : 'Klassenbucheinträge konnten nicht geladen werden',
      );
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter === 'personal' && !e.isPersonal) return false;
      if (filter === 'class' && e.isPersonal) return false;
      if (q) {
        const hay = `${e.subjectName} ${e.category} ${e.text} ${e.reason} ${e.teacherName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, filter, search]);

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
              <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">Klassenbuch</h1>
              <p className="text-xs text-[var(--on-surface-variant)] tabular-nums">
                {entries.length} Einträge im aktuellen Schuljahr
              </p>
            </div>
          </div>
          <button
            onClick={loadEntries}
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
              placeholder="Suchen…"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-xs text-[var(--on-surface)] outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div className="inline-flex bg-[var(--surface-variant)]/70 p-0.5 rounded-lg border border-[var(--outline-variant)]">
            {(
              [
                { id: 'all', label: 'Alle' },
                { id: 'personal', label: 'Persönlich' },
                { id: 'class', label: 'Klasse' },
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
            onClick={loadEntries}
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
          <BookOpen className="w-9 h-9 mx-auto text-[#AD1457]/70 mb-2" />
          <p className="text-sm font-semibold text-[var(--on-surface)]">
            Keine Klassenbucheinträge
          </p>
          <p className="text-xs text-[var(--on-surface-variant)] mt-1">
            Für die aktuelle Auswahl liegen keine Einträge vor.
          </p>
        </div>
      )}

      {/* Desktop Data Table */}
      {filtered.length > 0 && (
        <div className="hidden md:block bg-[var(--surface)] border border-[var(--outline-variant)] rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--outline-variant)] bg-[var(--bg)]/70 text-[11px] font-semibold uppercase tracking-wider text-[var(--on-surface-variant)]">
                <th className="py-2.5 px-4 w-36">Datum / Zeit</th>
                <th className="py-2.5 px-3 w-28">Bereich</th>
                <th className="py-2.5 px-3 w-40">Fach & Kategorie</th>
                <th className="py-2.5 px-3">Eintrag</th>
                <th className="py-2.5 px-4 w-36">Lehrperson</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--outline-variant)]">
              {filtered.map((entry, idx) => (
                <tr key={`${entry.id}-${entry.date}-${idx}`} className="hover:bg-[var(--surface-variant)]/30 transition">
                  <td className="py-3 px-4 align-top text-xs text-[var(--on-surface)] tabular-nums whitespace-nowrap">
                    <div className="font-semibold">
                      {formatGermanDate(entry.date, {
                        weekday: 'short',
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })}
                    </div>
                    {entry.time && (
                      <div className="font-mono-tabular text-[11px] text-[var(--on-surface-variant)]">
                        {entry.time} Uhr
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 align-top text-xs font-semibold">
                    <span
                      className={
                        entry.isPersonal
                          ? 'text-[#AD1457] dark:text-[#F472B6]'
                          : 'text-[var(--primary)]'
                      }
                    >
                      {entry.isPersonal ? 'Persönlich' : 'Klasse'}
                    </span>
                  </td>
                  <td className="py-3 px-3 align-top">
                    <div className="text-xs font-semibold text-[var(--on-surface)]">
                      {entry.subjectName}
                    </div>
                    {entry.category && (
                      <div className="text-[11px] text-[var(--on-surface-variant)]">
                        {entry.category}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 align-top">
                    <div className="text-sm text-[var(--on-surface)] leading-snug">
                      {entry.text || 'Kein Eintragstext'}
                    </div>
                    {entry.reason && (
                      <div className="text-xs text-[var(--on-surface-variant)] mt-0.5">
                        Grund: {entry.reason}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 align-top text-xs text-[var(--on-surface-variant)]">
                    {entry.teacherName || '–'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Mobile Cards */}
      <div className="md:hidden space-y-2.5">
        {filtered.map((entry, idx) => (
          <div
            key={`${entry.id}-${entry.date}-${idx}`}
            className="bg-[var(--surface)] rounded-xl p-3.5 border border-[var(--outline-variant)] space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span
                className={`font-bold ${
                  entry.isPersonal
                    ? 'text-[#AD1457] dark:text-[#F472B6]'
                    : 'text-[var(--primary)]'
                }`}
              >
                {entry.isPersonal ? 'Persönlich' : 'Klasse'}
                {entry.category ? ` · ${entry.category}` : ''}
              </span>
              <span className="text-[var(--on-surface-variant)] tabular-nums">
                {formatGermanDate(entry.date, { day: '2-digit', month: '2-digit' })}
                {entry.time ? ` · ${entry.time}` : ''}
              </span>
            </div>
            <div className="text-sm font-bold text-[var(--on-surface)]">{entry.subjectName}</div>
            <p className="text-xs text-[var(--on-surface)] leading-relaxed">
              {entry.text || 'Kein Eintragstext'}
            </p>
            {(entry.reason || entry.teacherName) && (
              <div className="text-[11px] text-[var(--on-surface-variant)] pt-1">
                {[entry.teacherName, entry.reason ? `Grund: ${entry.reason}` : '']
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
