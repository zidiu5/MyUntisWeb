import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSubjectStats,
  estimateWeeklyHours,
  goalFor,
  hoursOfAbsence,
  parseGradeInput,
} from './grades';
import { Lesson, SubjectWithGrades } from '../types/untis';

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

test('goalFor calculates single and multi-grade rescue targets accurately', () => {
  assert.equal(goalFor([8, 8], 8, 1).status, 'reached');

  const single = goalFor([7, 7], 8, 1);
  assert.equal(single.status, 'needed');
  assert.equal(single.neededEach, 10);

  const multi = goalFor([7, 7], 8, 2);
  assert.equal(multi.status, 'needed');
  assert.equal(multi.neededEach, 9);

  const impossible = goalFor([5, 5, 5], 9, 1);
  assert.equal(impossible.status, 'impossible');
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

test('hoursOfAbsence and estimateWeeklyHours follow 50-min lesson rules', () => {
  assert.equal(hoursOfAbsence({ startTime: '07:50', endTime: '08:40' }), 1);
  assert.equal(hoursOfAbsence({ startTime: '07:50', endTime: '09:30' }), 2);

  const mkLesson = (date: string, startTime: string, endTime: string, shortName = 'MAT'): Lesson => ({
    id: Math.random(),
    date,
    startTime,
    endTime,
    subject: { id: 1, shortName, longName: shortName },
    teachers: [],
    rooms: [],
    lessonType: 'REGULAR',
    code: 'NONE',
  });

  const lessons: Lesson[] = [
    // Week 1: 3 hours (EVT ignored)
    mkLesson('2026-11-23', '07:50', '09:30', 'MAT'), // 2h
    mkLesson('2026-11-24', '07:50', '08:40', 'INF'), // 1h
    mkLesson('2026-11-25', '07:50', '09:30', 'EVT'), // ignored
    // Week 2: 5 hours
    mkLesson('2026-11-30', '07:50', '09:30', 'MAT'), // 2h
    mkLesson('2026-12-01', '07:50', '10:20', 'INF'), // 3h
    // Week 3: 4 hours -> median = 4
    mkLesson('2026-12-07', '07:50', '09:30', 'MAT'), // 2h
    mkLesson('2026-12-08', '07:50', '09:30', 'INF'), // 2h
  ];

  assert.equal(estimateWeeklyHours(lessons), 4);
});
