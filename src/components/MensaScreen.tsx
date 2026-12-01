import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Info,
  RefreshCw,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchMensa, localPrefs } from '../services/untisApi';
import { MensaData } from '../types/untis';
import { getIsoWeek, parseIsoDate, todayIso } from '../utils/dates';

export function MensaScreen() {
  const { session, setRoute } = useApp();
  const [data, setData] = useState<MensaData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isVegetarian, setIsVegetarian] = useState<boolean>(() => localPrefs.getMensaVeg());
  const [weekIdx, setWeekIdx] = useState(0);
  const [legendOpen, setLegendOpen] = useState(false);

  const loadMensa = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMensa(session);
      setData(res);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Mensaplan konnte nicht geladen werden');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    loadMensa();
  }, [loadMensa]);

  const toggleVeg = (veg: boolean) => {
    setIsVegetarian(veg);
    localPrefs.setMensaVeg(veg);
    setWeekIdx(0);
  };

  const activePlan = useMemo(() => {
    if (!data?.plans.length) return null;
    const match = data.plans.find((p) =>
      isVegetarian
        ? p.key.toLowerCase().includes('veg') || p.title.toLowerCase().includes('veg')
        : !p.key.toLowerCase().includes('veg') && !p.title.toLowerCase().includes('veg'),
    );
    return match || data.plans[0];
  }, [data, isVegetarian]);

  const weeks = activePlan?.weeks || [];
  const safeWeekIdx = Math.min(weekIdx, Math.max(0, weeks.length - 1));
  const currentWeek = weeks[safeWeekIdx] || null;
  const currentKw = getIsoWeek(todayIso());

  const todayWeekdayName = useMemo(() => {
    const day = parseIsoDate(todayIso()).getDay();
    const map: Record<number, string> = {
      1: 'Montag',
      2: 'Dienstag',
      3: 'Mittwoch',
      4: 'Donnerstag',
      5: 'Freitag',
    };
    return map[day] || '';
  }, []);

  return (
    <div className="flex flex-col h-full">
      <div className="bg-[var(--surface)] border-b border-[var(--outline-variant)]/50 px-3 md:px-6 pt-2.5 pb-3 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto space-y-2.5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setRoute('dashboard')}
                  aria-label="Zurück"
                  className="md:hidden p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface)] cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div>
                  <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">Mensa</h1>
                  {activePlan && (
                    <p className="text-[11px] text-[var(--on-surface-variant)]">
                      {activePlan.title}
                    </p>
                  )}
                </div>
              </div>
              <button
                onClick={loadMensa}
                disabled={loading}
                aria-label="Aktualisieren"
                className="md:hidden p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 md:gap-4">
              <div className="grid grid-cols-2 bg-[var(--surface-variant)]/60 p-1 rounded-xl md:w-60">
                <button
                  onClick={() => toggleVeg(false)}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    !isVegetarian
                      ? 'bg-[var(--surface)] text-[#00796B] dark:text-[#5DD5EC] shadow-sm'
                      : 'text-[var(--on-surface-variant)]'
                  }`}
                >
                  Standard
                </button>
                <button
                  onClick={() => toggleVeg(true)}
                  className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    isVegetarian
                      ? 'bg-[var(--surface)] text-[#2E7D32] dark:text-[#66BB6A] shadow-sm'
                      : 'text-[var(--on-surface-variant)]'
                  }`}
                >
                  Vegetarisch
                </button>
              </div>

              {weeks.length > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => setWeekIdx((i) => Math.max(0, i - 1))}
                    disabled={safeWeekIdx === 0}
                    aria-label="Vorherige Woche"
                    className="p-1.5 rounded-xl hover:bg-[var(--surface-variant)]/60 disabled:opacity-35 text-[var(--on-surface)] cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <div className="text-center min-w-[140px]">
                    <div className="text-xs font-bold text-[var(--on-surface)]">
                      {currentWeek?.name.replace(/_/g, ' ')} · KW {currentKw}
                    </div>
                    <div className="text-[11px] text-[var(--on-surface-variant)]">
                      Woche {safeWeekIdx + 1} von {weeks.length}
                    </div>
                  </div>
                  <button
                    onClick={() => setWeekIdx((i) => Math.min(weeks.length - 1, i + 1))}
                    disabled={safeWeekIdx >= weeks.length - 1}
                    aria-label="Nächste Woche"
                    className="p-1.5 rounded-xl hover:bg-[var(--surface-variant)]/60 disabled:opacity-35 text-[var(--on-surface)] cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              )}

              <button
                onClick={loadMensa}
                disabled={loading}
                aria-label="Aktualisieren"
                className="hidden md:flex p-2 rounded-xl hover:bg-[var(--surface-variant)]/60 text-[var(--on-surface-variant)] cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4">
        <div className="max-w-6xl mx-auto space-y-4">
          {error && (
            <div className="bg-[var(--error-container)] text-[var(--on-error-container)] rounded-2xl p-3 text-xs">
              {error}
            </div>
          )}

          {!loading && !currentWeek && (
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 p-10 text-center mt-2">
              <Utensils className="w-10 h-10 mx-auto text-[#00796B]/70 mb-2" />
              <p className="text-sm font-semibold text-[var(--on-surface)]">
                Kein Mensaplan verfügbar
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {currentWeek?.days.map((day) => {
              const isToday = day.name === todayWeekdayName;
              return (
                <div
                  key={day.name}
                  className={`bg-[var(--surface)] rounded-2xl p-4 shadow-xs border flex flex-col justify-between ${
                    isToday
                      ? 'border-[#00796B] ring-1 ring-[#00796B]/30'
                      : 'border-[var(--outline-variant)]/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-bold text-[var(--on-surface)]">{day.name}</span>
                      {isToday && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#00796B]/15 text-[#00796B] dark:text-[#5DD5EC]">
                          Heute
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-[var(--on-surface)] leading-snug">
                      {day.dish || 'Kein Gericht eingetragen'}
                    </p>
                  </div>

                  {day.allergens.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {day.allergens.map((code) => (
                        <span
                          key={code}
                          title={data?.legend[code] || code}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[var(--surface-variant)]/70 text-[var(--on-surface-variant)]"
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {data && Object.keys(data.legend).length > 0 && (
            <div className="bg-[var(--surface)] rounded-2xl border border-[var(--outline-variant)]/50 overflow-hidden mt-2">
              <button
                onClick={() => setLegendOpen((o) => !o)}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-[var(--on-surface)] cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-[#00796B]" />
                  Allergene-Legende
                </span>
                {legendOpen ? (
                  <ChevronUp className="w-4 h-4 text-[var(--on-surface-variant)]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[var(--on-surface-variant)]" />
                )}
              </button>
              {legendOpen && (
                <div className="px-4 pb-3 pt-1 border-t border-[var(--outline-variant)]/35 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 text-xs">
                  {Object.entries(data.legend).map(([k, v]) => (
                    <div key={k} className="flex items-start gap-2">
                      <span className="font-bold text-[#00796B] w-5 shrink-0">{k}</span>
                      <span className="text-[var(--on-surface-variant)]">{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
