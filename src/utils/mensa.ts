import { MensaPlan } from '../types/untis';
import { addDays, daysBetween, mondayOf, todayIso } from './dates';

export type MensaSeason = 'winter' | 'sommer';

// KW 49 (Mon 2026-11-30 .. Fri 2026-12-04) corresponds to Woche 6 (0-based index 5) in the 6-week cycle.
const ANCHOR_MONDAY_ISO = '2026-11-30';
const ANCHOR_WEEK_INDEX = 5;

export function getActiveMensaSeason(isoDate: string = todayIso()): MensaSeason {
  const month = Number(isoDate.split('-')[1]) || new Date().getMonth() + 1;
  return month >= 10 || month <= 3 ? 'winter' : 'sommer';
}

function detectPlanSeason(plan: Pick<MensaPlan, 'key' | 'title'>): MensaSeason | null {
  const haystack = `${plan.key} ${plan.title}`.toLowerCase();
  if (haystack.includes('winter')) return 'winter';
  if (haystack.includes('sommer') || haystack.includes('summer')) return 'sommer';
  return null;
}

export function filterPlansForCurrentSeason(
  plans: MensaPlan[],
  isoDate: string = todayIso(),
): MensaPlan[] {
  if (!plans.length) return [];
  const targetSeason = getActiveMensaSeason(isoDate);
  const matching = plans.filter((p) => detectPlanSeason(p) === targetSeason);
  if (matching.length > 0) return matching;
  return plans;
}

export function getCurrentMensaWeekIndex(
  totalWeeks: number,
  isoDate: string = todayIso(),
): number {
  if (totalWeeks <= 0) return 0;
  const currentMonday = mondayOf(isoDate);
  const weekDiff = Math.round(daysBetween(ANCHOR_MONDAY_ISO, currentMonday) / 7);
  const raw = ANCHOR_WEEK_INDEX + weekDiff;
  return ((raw % totalWeeks) + totalWeeks) % totalWeeks;
}

export function getMensaDisplayDateForWeekOffset(
  selectedIdx: number,
  currentWeekIdx: number,
  isoDate: string = todayIso(),
): string {
  return addDays(isoDate, (selectedIdx - currentWeekIdx) * 7);
}
