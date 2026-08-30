import { test } from 'node:test';
import assert from 'node:assert/strict';

import { getDayOfWeekPht } from './operating-hours-pht';

const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

// All instants target Sun 02:00 PHT (= Sat 18:00 UTC) unless noted — chosen
// to expose the UTC vs PHT day-of-week divergence. The helper must return the
// PHT calendar day, not the UTC calendar day.
const cases: Array<{ label: string; instant: Date; wantPht: number }> = [
  {
    label: '02:00 PHT Monday (= Sun 18:00 UTC)',
    instant: new Date(Date.UTC(2026, 7, 23, 18, 0, 0)), // 2026-08-24 02:00 PHT
    wantPht: 1,
  },
  {
    label: '14:00 PHT Monday (= Mon 06:00 UTC)',
    instant: new Date(Date.UTC(2026, 7, 24, 6, 0, 0)),
    wantPht: 1,
  },
  {
    label: '00:00 PHT boundary — instant IS PHT Mon (= Sun 16:00 UTC)',
    instant: new Date(Date.UTC(2026, 7, 23, 16, 0, 0)), // 2026-08-24 00:00 PHT
    wantPht: 1,
  },
  {
    label: '00:00 PHT boundary — instant IS PHT Sun (= Sat 16:00 UTC)',
    instant: new Date(Date.UTC(2026, 7, 22, 16, 0, 0)), // 2026-08-23 00:00 PHT
    wantPht: 0,
  },
];

for (const { label, instant, wantPht } of cases) {
  test(label, () => {
    const got = getDayOfWeekPht(instant);
    assert.equal(
      got,
      wantPht,
      `got ${NAMES[got]} (${got}), want ${NAMES[wantPht]} (${wantPht})`
    );
  });
}
