'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTransition } from 'react';
import {
  forgotPasswordSchema,
  type ForgotPasswordFormData,
} from '@/app/(public)/auth/_schemas/auth-schema';
import { forgotPassword } from '@/actions/auth-actions';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { showFormError, showSuccessToast } from '@/utils/toast-utils';

export function ForgotPasswordForm() {
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const {
    handleSubmit,
    control,
    setError,
    reset,
    formState: { errors },
  } = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data) => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set('email', data.email);

      const result = await forgotPassword(formData);

      if (result?.errors?.form) {
        showFormError(result.errors.form.join(' '));
        return;
      }
      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof ForgotPasswordFormData, {
                message,
                type: 'server',
              });
            });
          }
        });
        return;
      }
      if (result?.success) {
        showSuccessToast(result.message ?? 'Reset link sent.');
        setSuccessMessage(
          result.message ??
            'If an account exists for that email, a reset link has been sent.'
        );
        reset();
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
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
              placeholder="you@example.com"
              autoComplete="email"
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? 'Sending…' : 'Send reset link'}
      </Button>

      {errors.root?.message && (
        <p className="text-sm text-destructive">{errors.root.message}</p>
      )}

      {successMessage && (
        <p className="text-sm text-green-600 dark:text-green-400" role="status">
          {successMessage}
        </p>
      )}
    </form>
  );
}
