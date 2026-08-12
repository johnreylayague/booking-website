// scripts/test-get-hour-pht.ts
import { getHourPhtFromTime, getCurrentPhtHour } from '@/lib/operating-hours';

type Case = { name: string; got: number; want: number };
const cases: Case[] = [];

function check(name: string, got: number, want: number): void {
  cases.push({ name, got, want });
  const ok = got === want;
  // eslint-disable-next-line no-console
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}  got=${got}  want=${want}`);
}

// --- getHourPhtFromTime: reads PHT hour from Prisma @db.Time Date ---
// Prisma returns TIME '22:00:00' as Date('1970-01-01T22:00:00.000Z') —
// the UTC fields carry the PHT hour. No conversion needed.
check('PHT 22:00 → 22', getHourPhtFromTime(new Date('1970-01-01T22:00:00.000Z')), 22);
check('PHT 06:00 → 6', getHourPhtFromTime(new Date('1970-01-01T06:00:00.000Z')), 6);
check('PHT 00:00 → 0', getHourPhtFromTime(new Date('1970-01-01T00:00:00.000Z')), 0);
check('PHT 23:00 → 23', getHourPhtFromTime(new Date('1970-01-01T23:00:00.000Z')), 23);
check('PHT 23:59:59 → 23', getHourPhtFromTime(new Date('1970-01-01T23:59:59.000Z')), 23);

// --- getCurrentPhtHour: real wall-clock time, +8 from UTC ---
// The harness can only assert it returns a sensible hour (0..23) —
// exact value is wall-clock dependent.
const nowPht = getCurrentPhtHour();
const nowReasonable = nowPht >= 0 && nowPht <= 23;
cases.push({ name: 'nowPht in 0..23', got: nowPht, want: nowReasonable ? nowPht : -1 });
// eslint-disable-next-line no-console
console.log(`${nowReasonable ? 'PASS' : 'FAIL'} nowPht in 0..23  got=${nowPht}`);

// --- parsePhtTimeOfDay: should produce a Date whose UTC fields are PHT ---
// (round-trip check covers the parse path used by createCashierBooking)
import { parsePhtTimeOfDay } from '@/lib/operating-hours';
const parsed = parsePhtTimeOfDay('22:00');
check('parsePhtTimeOfDay 22:00 → 22', getHourPhtFromTime(parsed), 22);
check('parsePhtTimeOfDay 06:30 → 6', getHourPhtFromTime(parsePhtTimeOfDay('06:30')), 6);

const failed = cases.filter((c) => c.got !== c.want);
if (failed.length > 0) {
  // eslint-disable-next-line no-console
  console.error(`\n${failed.length} case(s) failed`);
  process.exit(1);
}
// eslint-disable-next-line no-console
console.log(`\nAll ${cases.length} cases passed`);
