const DEFAULT_SUBJECT_PALETTE = [
  '#1565C0',
  '#5C6BC0',
  '#00ACC1',
  '#2E7D32',
  '#6A1B9A',
  '#00695C',
  '#E65100',
  '#1565C0',
  '#AD1457',
  '#4E342E',
  '#0277BD',
];

function javaStringHashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (Math.imul(31, hash) + str.charCodeAt(i)) | 0;
  }
  return hash & 0x7fffffff;
}

export function getSubjectColor(
  shortName: string,
  customColors: Record<string, string> = {},
): string {
  const custom = customColors[shortName];
  if (custom && /^#[0-9A-Fa-f]{6}$/.test(custom)) {
    return custom;
  }
  const idx = javaStringHashCode(shortName || '-') % DEFAULT_SUBJECT_PALETTE.length;
  return DEFAULT_SUBJECT_PALETTE[idx];
}

export function gradeColor(v: number, dark: boolean): string {
  const r = Math.round(v);
  if (r <= 5) return dark ? '#FF4444' : '#D32F2F';
  if (r === 6) return dark ? '#FF8800' : '#E65100';
  if (r === 7) return dark ? '#FFCC00' : '#B88600';
  if (r === 8) return dark ? '#00FF88' : '#2E9E4F';
  if (r === 9) return dark ? '#44FF88' : '#1B7F3B';
  return dark ? '#00D4FF' : '#0088A3';
}

export function gradeBucketColors(dark: boolean): string[] {
  return [4, 5, 6, 7, 8, 9, 10].map((v) => gradeColor(v, dark));
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
