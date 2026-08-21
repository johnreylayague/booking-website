'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { signup } from '@/actions/auth-actions';
import { signupSchema, type SignupFormData } from '@/app/(public)/auth/_schema/auth-schema';
import { ActionResult } from '@/lib/utils/action-result';
import {
  Field,
  FieldLabel,
  FieldError,
  FieldDescription,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useState } from 'react';
import {
  showErrorToast,
  showFormError,
  showSuccessToast,
} from '@/lib/utils/toast-utils';

interface CustomerSignupFormProps {
  /** Called after a successful signup so the parent tabs can switch to Login. */
  onSignupSuccess: () => void;
}

/**
 * Customer signup form. Mirrors the login form's error-handling contract:
 * top-level `errors.form` is surfaced as a toast; field-level errors are
 * attached to the corresponding form field via `setError`. On success, the
 * tab shell is asked to switch to Login — `lib/auth.ts` has `autoSignIn: false`,
 * so the user must sign in manually.
 */
export function CustomerSignupForm({
  onSignupSuccess,
}: CustomerSignupFormProps) {
  const {
    handleSubmit,
    control,
    setError,
    reset,
    formState: { isSubmitting },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: '',
      password: '',
      name: '',
      phone: '',
    },
  });

  const [showPassword, setShowPassword] = useState(false);

  const onSubmit = handleSubmit(async (data: SignupFormData) => {
    try {
      const result = await signup(data);

      if (result.type === ActionResult.SUCCESS) {
        showSuccessToast('Account created. Please sign in.');
        reset();
        onSignupSuccess();
        return;
      }

      if (result.type === ActionResult.VALIDATION) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (!Array.isArray(messages)) return;
          messages.forEach((message) => {
            setError(field as keyof SignupFormData, {
              message,
              type: 'server',
            });
          });
        });
        return;
      }

      if (result.type === ActionResult.UNAUTHORIZED) {
        showErrorToast(result.message);
        return;
      }

      if (result.type === ActionResult.UNEXPECTED) {
        showErrorToast(result.message);
        return;
      }
    } catch (error) {
      // Reaches here only for browser/network failures (the action won't catch them).
      // Across the server/client boundary, class identity is lost — use `as Error` and fall back.
      showErrorToast(
        (error as Error)?.message ?? 'Signup failed. Please try again.'
      );
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Controller
        name="name"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Full Name</FieldLabel>
            <Input
              {...field}
              value={field.value ?? ''}
              id={field.name}
              type="text"
              placeholder="Juan Dela Cruz"
              autoComplete="name"
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Controller
        name="email"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Email</FieldLabel>
            <Input
              {...field}
              value={field.value ?? ''}
              id={field.name}
              type="email"
              placeholder="customer@example.com"
              autoComplete="email"
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Controller
        name="phone"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Phone</FieldLabel>
            <Input
              {...field}
              value={field.value ?? ''}
              id={field.name}
              type="tel"
              placeholder="+63 9XX XXX XXXX"
              autoComplete="tel"
            />
            <FieldDescription>Optional</FieldDescription>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Controller
        name="password"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Password</FieldLabel>
            <div className="relative">
              <Input
                {...field}
                value={field.value ?? ''}
                id={field.name}
                type={showPassword ? 'text' : 'password'}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOffIcon className="size-4" />
                ) : (
                  <EyeIcon className="size-4" />
                )}
              </button>
            </div>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Creating account...' : 'Create Account'}
      </Button>
    </form>
  );
}
