import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchClassReg } from '../services/untisApi';
import { ClassRegEntry } from '../types/untis';
import { formatGermanDate } from '../utils/dates';

export function ClassRegScreen() {
  const { session, setRoute } = useApp();
  const [entries, setEntries] = useState<ClassRegEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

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
            <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">Klassenbuch</h1>
          </div>
          <button
            onClick={loadEntries}
            disabled={loading}
            aria-label="Aktualisieren"
            className="p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4">
        <div className="max-w-6xl mx-auto space-y-3">
          {error && (
            <div className="bg-[var(--error-container)] text-[var(--on-error-container)] rounded-2xl p-3 text-xs">
              {error}
            </div>
          )}

          {!loading && entries.length === 0 && (
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 p-10 text-center mt-2">
              <BookOpen className="w-10 h-10 mx-auto text-[#AD1457]/70 mb-2" />
              <p className="text-sm font-semibold text-[var(--on-surface)]">
                Keine Klassenbucheinträge
              </p>
              <p className="text-xs text-[var(--on-surface-variant)] mt-1">
                In diesem Schuljahr liegen keine Einträge vor.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {entries.map((entry) => {
              const open = expandedId === entry.id;
              return (
                <div
                  key={entry.id}
                  onClick={() => setExpandedId(open ? null : entry.id)}
                  className="bg-[var(--surface)] rounded-2xl p-4 border border-[var(--outline-variant)]/50 shadow-xs cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            entry.isPersonal
                              ? 'bg-[#AD1457]/15 text-[#AD1457] dark:text-[#FF80AB]'
                              : 'bg-[var(--primary-container)] text-[var(--on-primary-container)]'
                          }`}
                        >
                          {entry.isPersonal ? 'Persönlich' : 'Klasse'}
                        </span>
                        {entry.category && (
                          <span className="text-[11px] font-semibold text-[var(--on-surface-variant)]">
                            {entry.category}
                          </span>
                        )}
                      </div>

                      <div className="text-sm font-bold text-[var(--on-surface)] mt-1">
                        {entry.subjectName}
                      </div>
                      <div className="text-xs text-[var(--on-surface-variant)]">
                        {formatGermanDate(entry.date, {
                          weekday: 'short',
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                        {entry.time ? ` · ${entry.time}` : ''}
                        {entry.teacherName ? ` · ${entry.teacherName}` : ''}
                      </div>
                    </div>

                    {open ? (
                      <ChevronUp className="w-4 h-4 text-[var(--on-surface-variant)] shrink-0 mt-1" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[var(--on-surface-variant)] shrink-0 mt-1" />
                    )}
                  </div>

                  <p className="text-sm text-[var(--on-surface)] mt-2 leading-snug">
                    {entry.text || 'Kein Eintragstext'}
                  </p>

                  {open && entry.reason && (
                    <div className="mt-2.5 pt-2 border-t border-[var(--outline-variant)]/35 text-xs text-[var(--on-surface-variant)]">
                      <span className="font-semibold text-[var(--on-surface)]">Grund: </span>
                      {entry.reason}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
