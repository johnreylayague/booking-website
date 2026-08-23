'use client';

import type { RbacFormState } from '@/lib/schemas/rbac-schema';
import { ActionResult } from '@/utils/action-result';
import { showErrorToast } from '@/utils/toast-utils';

type AnySetError = (
  name: string,
  error: { type: string; message: string }
) => void;

/**
 * Apply server `{ errors }` map to a generic react-hook-form `setError`.
 *
 * - Field-keyed errors are forwarded via `setError` so each form field
 *   shows the message inline.
 * - Non-field (`form`) errors are surfaced via a toast since they have
 *   no field to attach to.
 *
 * Returns `true` if any field error was applied; `false` otherwise.
 *
 * We accept a loose `(name: string, error) => void` signature because
 * callers use different form types — the typed `UseFormSetError<T>`
 * generic is too restrictive across heterogeneous forms.
 */
export function applyServerErrors(
  setError: AnySetError,
  state: RbacFormState
): boolean {
  if (state.type !== ActionResult.VALIDATION) return false;

  let applied = false;
  const { errors } = state;

  for (const [key, messages] of Object.entries(errors ?? {})) {
    if (!messages?.length) continue;

    if (key === 'form') {
      showErrorToast(messages.join(' '));
      continue;
    }

    setError(key, {
      type: 'server',
      message: messages.join(' '),
    });
    applied = true;
  }

  return applied;
}
