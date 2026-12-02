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
import {
  filterPlansForCurrentSeason,
  getCurrentMensaWeekIndex,
  getMensaDisplayDateForWeekOffset,
} from '../utils/mensa';

export function MensaScreen() {
  const { session, setRoute } = useApp();
  const [data, setData] = useState<MensaData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isVegetarian, setIsVegetarian] = useState<boolean>(() => localPrefs.getMensaVeg());
  const [weekIdx, setWeekIdx] = useState(0);
  const [legendOpen, setLegendOpen] = useState(true);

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

  const today = todayIso();

  const seasonalPlans = useMemo(
    () => (data?.plans.length ? filterPlansForCurrentSeason(data.plans, today) : []),
    [data, today],
  );

  const activePlan = useMemo(() => {
    if (!seasonalPlans.length) return null;
    const match = seasonalPlans.find((p) =>
      isVegetarian
        ? p.key.toLowerCase().includes('veg') || p.title.toLowerCase().includes('veg')
        : !p.key.toLowerCase().includes('veg') && !p.title.toLowerCase().includes('veg'),
    );
    return match || seasonalPlans[0];
  }, [seasonalPlans, isVegetarian]);

  const weeks = useMemo(() => activePlan?.weeks || [], [activePlan]);
  const defaultWeekIdx = useMemo(
    () => getCurrentMensaWeekIndex(weeks.length, today),
    [weeks.length, today],
  );

  useEffect(() => {
    setWeekIdx(defaultWeekIdx);
  }, [defaultWeekIdx, activePlan?.key]);

  const toggleVeg = (veg: boolean) => {
    setIsVegetarian(veg);
    localPrefs.setMensaVeg(veg);
  };

  const safeWeekIdx = Math.min(weekIdx, Math.max(0, weeks.length - 1));
  const currentWeek = weeks[safeWeekIdx] || null;
  const displayKw = getIsoWeek(getMensaDisplayDateForWeekOffset(safeWeekIdx, defaultWeekIdx, today));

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
              <h1 className="text-lg md:text-xl font-bold text-[var(--on-surface)]">Mensaplan</h1>
              {activePlan && (
                <p className="text-xs text-[var(--on-surface-variant)]">{activePlan.title}</p>
              )}
            </div>
          </div>

          <button
            onClick={loadMensa}
            disabled={loading}
            aria-label="Aktualisieren"
            className="md:hidden p-2 rounded-lg border border-[var(--outline-variant)] bg-[var(--surface)] text-[var(--on-surface-variant)] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex bg-[var(--surface-variant)]/70 p-0.5 rounded-lg border border-[var(--outline-variant)]">
            <button
              onClick={() => toggleVeg(false)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                !isVegetarian
                  ? 'bg-[var(--surface)] text-[#0D9488] shadow-2xs'
                  : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
              }`}
            >
              Standard
            </button>
            <button
              onClick={() => toggleVeg(true)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                isVegetarian
                  ? 'bg-[var(--surface)] text-[#16A34A] shadow-2xs'
                  : 'text-[var(--on-surface-variant)] hover:text-[var(--on-surface)]'
              }`}
            >
              Vegetarisch
            </button>
          </div>

          {weeks.length > 0 && (
            <div className="inline-flex items-center gap-1 bg-[var(--surface)] border border-[var(--outline-variant)] rounded-lg px-1.5 py-1">
              <button
                onClick={() => setWeekIdx((i) => Math.max(0, i - 1))}
                disabled={safeWeekIdx === 0}
                aria-label="Vorherige Woche"
                className="p-1 rounded hover:bg-[var(--surface-variant)]/60 disabled:opacity-35 text-[var(--on-surface)] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-[var(--on-surface)] px-2 tabular-nums">
                {currentWeek?.name.replace(/_/g, ' ')} · KW {displayKw} ({safeWeekIdx + 1}/
                {weeks.length})
              </span>
              <button
                onClick={() => setWeekIdx((i) => Math.min(weeks.length - 1, i + 1))}
                disabled={safeWeekIdx >= weeks.length - 1}
                aria-label="Nächste Woche"
                className="p-1 rounded hover:bg-[var(--surface-variant)]/60 disabled:opacity-35 text-[var(--on-surface)] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            onClick={loadMensa}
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

      {!loading && !currentWeek && (
        <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] p-10 text-center">
          <Utensils className="w-9 h-9 mx-auto text-[#0D9488]/70 mb-2" />
          <p className="text-sm font-semibold text-[var(--on-surface)]">
            Kein Mensaplan verfügbar
          </p>
        </div>
      )}

      {/* 5-Column Desktop Weekly Grid / Stacked Mobile Cards */}
      {currentWeek && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {currentWeek.days.map((day) => {
            const isToday = day.name === todayWeekdayName;
            return (
              <div
                key={day.name}
                className={`bg-[var(--surface)] rounded-xl p-4 border flex flex-col justify-between min-h-[160px] ${
                  isToday
                    ? 'border-[#0D9488] ring-1 ring-[#0D9488]/30'
                    : 'border-[var(--outline-variant)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-[var(--outline-variant)]">
                    <span className="text-sm font-bold text-[var(--on-surface)]">{day.name}</span>
                    {isToday && (
                      <span className="text-[11px] font-bold text-[#0D9488]">Heute</span>
                    )}
                  </div>

                  <p className="text-xs md:text-[13px] text-[var(--on-surface)] leading-relaxed">
                    {day.dish || 'Kein Gericht eingetragen'}
                  </p>
                </div>

                {day.allergens.length > 0 && (
                  <div className="pt-3 mt-3 border-t border-[var(--outline-variant)]/60 text-[11px] text-[var(--on-surface-variant)]">
                    <span className="font-semibold">Allergene: </span>
                    <span className="font-mono-tabular">
                      {day.allergens.map((code, i) => (
                        <span key={code} title={data?.legend[code] || code}>
                          {i > 0 ? ', ' : ''}
                          {code}
                        </span>
                      ))}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {data && Object.keys(data.legend).length > 0 && (
        <div className="bg-[var(--surface)] rounded-xl border border-[var(--outline-variant)] overflow-hidden">
          <button
            onClick={() => setLegendOpen((o) => !o)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-[var(--on-surface)] cursor-pointer hover:bg-[var(--surface-variant)]/30"
          >
            <span className="flex items-center gap-2">
              <Info className="w-4 h-4 text-[#0D9488]" />
              Allergene-Legende
            </span>
            {legendOpen ? (
              <ChevronUp className="w-4 h-4 text-[var(--on-surface-variant)]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--on-surface-variant)]" />
            )}
          </button>
          {legendOpen && (
            <div className="px-4 pb-4 pt-2 border-t border-[var(--outline-variant)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
              {Object.entries(data.legend).map(([k, v]) => (
                <div key={k} className="flex items-start gap-2">
                  <span className="font-mono-tabular font-bold text-[#0D9488] w-6 shrink-0">
                    {k}
                  </span>
                  <span className="text-[var(--on-surface-variant)]">{v}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
