import { test } from 'node:test';
import assert from 'node:assert/strict';

import { bookingFormSchema } from './booking-schema';

const validPayload = {
  date: new Date(2026, 7, 30),
  paymentMethod: 'GCASH' as const,
};

test('rejects a submit with no date chosen', () => {
  const result = bookingFormSchema.safeParse({
    ...validPayload,
    date: undefined,
  });

  assert.equal(result.success, false);
  const dateIssue = result.error?.issues.find((i) => i.path[0] === 'date');
  assert.ok(dateIssue, 'expected an issue on the `date` field');
  assert.equal(dateIssue.message, 'Please select a date');
});

test('rejects a submit with no payment method chosen', () => {
  const result = bookingFormSchema.safeParse({
    ...validPayload,
    paymentMethod: undefined,
  });

  assert.equal(result.success, false);
  assert.ok(result.error?.issues.some((i) => i.path[0] === 'paymentMethod'));
});

test('accepts a complete submit', () => {
  const result = bookingFormSchema.safeParse(validPayload);
  assert.equal(result.success, true);
});
