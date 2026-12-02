import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterPlansForCurrentSeason,
  getActiveMensaSeason,
  getCurrentMensaWeekIndex,
} from './mensa';
import { MensaPlan } from '../types/untis';

test('getActiveMensaSeason selects winter in Oct-Mar and sommer in Apr-Sep', () => {
  assert.equal(getActiveMensaSeason('2026-12-02'), 'winter');
  assert.equal(getActiveMensaSeason('2026-01-15'), 'winter');
  assert.equal(getActiveMensaSeason('2026-10-01'), 'winter');
  assert.equal(getActiveMensaSeason('2026-04-15'), 'sommer');
  assert.equal(getActiveMensaSeason('2026-07-10'), 'sommer');
});

test('filterPlansForCurrentSeason returns only active season plans instead of both', () => {
  const plans: MensaPlan[] = [
    { key: 'Sommer_Standard', title: 'Sommer Standard', weeks: [] },
    { key: 'Winter_Standard', title: 'Winter Standard', weeks: [] },
    { key: 'Sommer_Vegetarisch', title: 'Sommer Vegetarisch', weeks: [] },
    { key: 'Winter_Vegetarisch', title: 'Winter Vegetarisch', weeks: [] },
  ];
  const winterPlans = filterPlansForCurrentSeason(plans, '2026-12-02');
  assert.deepEqual(
    winterPlans.map((p) => p.key),
    ['Winter_Standard', 'Winter_Vegetarisch'],
  );
  const summerPlans = filterPlansForCurrentSeason(plans, '2026-06-15');
  assert.deepEqual(
    summerPlans.map((p) => p.key),
    ['Sommer_Standard', 'Sommer_Vegetarisch'],
  );
});

test('getCurrentMensaWeekIndex places KW 49 (2026-12-02) at Woche 6 (index 5) of 6', () => {
  assert.equal(getCurrentMensaWeekIndex(6, '2026-12-02'), 5); // KW 49 -> 6/6
  assert.equal(getCurrentMensaWeekIndex(6, '2026-12-07'), 0); // KW 50 -> 1/6
  assert.equal(getCurrentMensaWeekIndex(6, '2026-11-23'), 4); // KW 48 -> 5/6
  assert.equal(getCurrentMensaWeekIndex(6, '2027-01-04'), 4); // KW 1 2027 -> 5/6 continuous
});
