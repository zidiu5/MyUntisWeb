import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSubjectStats, goalNeededFor, parseGradeInput } from './grades';
import { SubjectWithGrades } from '../types/untis';

test('parseGradeInput handles integers, decimals, plus/minus, and slashes', () => {
  assert.equal(parseGradeInput('8'), 8);
  assert.equal(parseGradeInput('7,5'), 7.5);
  assert.equal(parseGradeInput('8+'), 8.25);
  assert.equal(parseGradeInput('7-'), 6.75);
  assert.equal(parseGradeInput('7/8'), 7.5);
  assert.equal(parseGradeInput(''), null);
  assert.equal(parseGradeInput('11'), null);
  assert.equal(parseGradeInput('0'), null);
});

test('goalNeededFor calculates required next grade accurately', () => {
  assert.equal(goalNeededFor([], 8), 'Du brauchst mindestens 8.0');
  assert.equal(goalNeededFor([8, 8], 8), 'Bereits erreicht');
  assert.equal(goalNeededFor([7, 7], 8), 'Nächste Note mindestens 8.50');
  assert.equal(goalNeededFor([5, 5, 5], 9), 'Mit 1 Note nicht erreichbar (bräuchte 19.00)');
});

test('computeSubjectStats merges simulated grades and computes averages', () => {
  const subjects: SubjectWithGrades[] = [
    {
      lessonId: 101,
      subjectShort: 'MAT',
      subjectLong: 'Mathematik',
      teachers: 'MÜL',
      finalMarkName: '7',
      entries: [
        { id: 1, markName: '7', markValue: 7, description: 'Test', examType: 'Test', date: '2026-03-01' },
      ],
    },
  ];

  const base = computeSubjectStats(subjects, {});
  assert.equal(base.overallReal, 7);
  assert.equal(base.overallReport, 7);

  const withSim = computeSubjectStats(subjects, { 101: [{ label: '9', value: 9 }] });
  assert.equal(withSim.overallReal, 8);
  assert.equal(withSim.overallReport, 8);
  assert.equal(withSim.subjectStats[0].hasSim, true);
});
