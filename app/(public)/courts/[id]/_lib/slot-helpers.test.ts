import { test } from 'node:test';
import assert from 'node:assert/strict';

import { isSlotPastPht } from './slot-helpers';

// The Calendar (react-day-picker) hands back host-local midnight for the cell
// the visitor clicked, so build the fixture the same way.
const clickedCell = (y: number, m: number, d: number) => new Date(y, m - 1, d);

// A real instant: 2026-08-30 14:00 PHT === 06:00 UTC.
const AT_2PM_PHT = new Date(Date.UTC(2026, 7, 30, 6, 0, 0));

test('a slot earlier today is past', () => {
  assert.equal(
    isSlotPastPht(clickedCell(2026, 8, 30), '09:00', AT_2PM_PHT),
    true
  );
});

test('a slot later today is not past', () => {
  assert.equal(
    isSlotPastPht(clickedCell(2026, 8, 30), '15:00', AT_2PM_PHT),
    false
  );
});

test('the currently running hour is not past', () => {
  assert.equal(
    isSlotPastPht(clickedCell(2026, 8, 30), '14:00', AT_2PM_PHT),
    false
  );
});

test('an early slot on a future date is not past', () => {
  assert.equal(
    isSlotPastPht(clickedCell(2026, 8, 31), '09:00', AT_2PM_PHT),
    false
  );
});

// The regression: the old code used date-fns `isToday`, which resolves "today"
// in the HOST timezone. Under a non-PHT host that check went false and the
// whole past-hour guard was skipped, leaving elapsed slots clickable.
test('verdict does not depend on the host timezone', () => {
  assert.equal(
    isSlotPastPht(clickedCell(2026, 8, 30), '09:00', AT_2PM_PHT),
    true,
    `09:00 must be past at 14:00 PHT regardless of host TZ (TZ=${process.env.TZ})`
  );
});
