import { Absence, Lesson, SubjectWithGrades } from '../types/untis';
import { mondayOf, timeToMinutes } from './dates';

export interface SimGradeEntry {
  label: string;
  value: number;
}

export interface ComputedSubjectStat {
  subject: SubjectWithGrades;
  vals: number[];
  realAvg: number;
  reportMark: number;
  hasSim: boolean;
}

export const ABSENCE_RULES = {
  SCHOOL_WEEKS: 33,
  LESSON_MIN: 50,
  LIMIT_PERCENT: 25,
} as const;

export function hoursOfAbsence(a: Pick<Absence, 'startTime' | 'endTime'>): number {
  const minutes = Math.max(0, timeToMinutes(a.endTime) - timeToMinutes(a.startTime));
  return Math.max(1, Math.round(minutes / ABSENCE_RULES.LESSON_MIN));
}

export function estimateWeeklyHours(lessons: Lesson[]): number {
  const weekTotals = new Map<string, number>();
  for (const l of lessons) {
    if (l.subject.shortName === 'EVT' || l.code === 'CANCELLED') continue;
    const mon = mondayOf(l.date);
    const minutes = Math.max(0, timeToMinutes(l.endTime) - timeToMinutes(l.startTime));
    const hrs = Math.max(1, Math.round(minutes / ABSENCE_RULES.LESSON_MIN));
    weekTotals.set(mon, (weekTotals.get(mon) || 0) + hrs);
  }
  const sorted = Array.from(weekTotals.values())
    .filter((v) => v > 0)
    .sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  return sorted[Math.floor(sorted.length / 2)];
}

export function parseGradeInput(raw: string): number | null {
  const s = raw.trim().replace(',', '.');
  if (!s) return null;
  if (s.includes('/')) {
    const parts = s.split('/');
    if (parts.length !== 2) return null;
    const a = Number(parts[0]);
    const b = Number(parts[1]);
    if (!Number.isNaN(a) && !Number.isNaN(b) && a >= 1 && a <= 10 && b >= 1 && b <= 10) {
      return (a + b) / 2;
    }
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

export interface RescueGoalResult {
  status: 'reached' | 'impossible' | 'safe' | 'needed';
  neededEach: number;
  message: string;
}

export function goalFor(values: number[], target: number, count = 1): RescueGoalResult {
  const safeCount = Math.max(1, Math.min(20, Math.round(count)));
  const n = values.length;
  if (n === 0) {
    return {
      status: 'needed',
      neededEach: target,
      message: `Du brauchst im Schnitt mindestens ${target.toFixed(2).replace('.', ',')}`,
    };
  }
  const sum = values.reduce((a, b) => a + b, 0);
  const currentAvg = sum / n;
  if (currentAvg >= target) {
    return {
      status: 'reached',
      neededEach: 0,
      message: `Bereits erreicht (aktuell Ø ${currentAvg.toFixed(2).replace('.', ',')})`,
    };
  }
  const neededEach = (target * (n + safeCount) - sum) / safeCount;
  if (neededEach > 10) {
    return {
      status: 'impossible',
      neededEach,
      message: `Mit ${safeCount} ${safeCount === 1 ? 'Note' : 'Noten'} nicht erreichbar (bräuchte Ø ${neededEach.toFixed(2).replace('.', ',')})`,
    };
  }
  if (neededEach <= 1) {
    return {
      status: 'safe',
      neededEach,
      message: 'Fast sicher erreicht (≥ 1,0)',
    };
  }
  const formatted = neededEach.toFixed(2).replace('.', ',');
  return {
    status: 'needed',
    neededEach,
    message:
      safeCount === 1
        ? `Nächste Note mindestens ${formatted}`
        : `Im Schnitt ${formatted} in den nächsten ${safeCount} Noten`,
  };
}

export function goalNeededFor(values: number[], target: number): string {
  return goalFor(values, target, 1).message;
}

export function computeSubjectStats(
  subjects: SubjectWithGrades[],
  simGrades: Record<number, SimGradeEntry[]>,
) {
  const subjectStats: ComputedSubjectStat[] = subjects.map((s) => {
    const sims = simGrades[s.lessonId] || [];
    const vals = [...s.entries.map((e) => e.markValue), ...sims.map((x) => x.value)];
    const realAvg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    const parsedFinal = parseGradeInput(s.finalMarkName);
    const reportMark =
      sims.length === 0 && parsedFinal !== null
        ? parsedFinal
        : realAvg > 0
          ? Math.round(realAvg)
          : 0;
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
  const reportSubjects = subjectStats.filter((x) => x.reportMark > 0);
  const overallReport =
    reportSubjects.length > 0
      ? reportSubjects.reduce((a, b) => a + b.reportMark, 0) / reportSubjects.length
      : 0;

  const buckets = [4, 5, 6, 7, 8, 9, 10].map((b) => ({
    bucket: b,
    count: allVals.filter((v) => Math.max(4, Math.min(10, Math.round(v))) === b).length,
  }));

  return { subjectStats, overallReal, overallReport, totalCount: allVals.length, buckets };
}
