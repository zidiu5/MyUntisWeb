import { SubjectWithGrades } from '../types/untis';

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

export function goalNeededFor(values: number[], target: number): string {
  const n = values.length;
  if (n === 0) return `Du brauchst mindestens ${target.toFixed(1)}`;
  const sum = values.reduce((a, b) => a + b, 0);
  const currentAvg = sum / n;
  if (Math.round(currentAvg) >= target) {
    return 'Bereits erreicht';
  }
  const threshold = target - 0.5;
  const needed = threshold * (n + 1) - sum;
  if (needed > 10) {
    return `Mit 1 Note nicht erreichbar (bräuchte ${needed.toFixed(2)})`;
  }
  if (needed <= 4) {
    return 'Fast sicher erreicht (≥ 4.0)';
  }
  return `Nächste Note mindestens ${needed.toFixed(2)}`;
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
