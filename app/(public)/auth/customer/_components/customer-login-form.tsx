'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { login } from '@/actions/auth-actions';
import {
  loginSchema,
  type LoginFormData,
} from '@/app/(public)/auth/_schemas/auth-schema';
import { ActionResult } from '@/utils/action-result';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useState } from 'react';
import { showErrorToast } from '@/utils/toast-utils';

export function CustomerLoginForm() {
  const {
    handleSubmit,
    control,
    setError,
    formState: { isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: process.env.NEXT_PUBLIC_CUSTOMER_EMAIL ?? '',
      password: process.env.NEXT_PUBLIC_CUSTOMER_PASSWORD ?? '',
    },
  });

  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);

  const onSubmit = handleSubmit(async (data: LoginFormData) => {
    try {
      const result = await login(data, 'customer');

      if (result.type === ActionResult.SUCCESS) {
        router.push('/');
        router.refresh();
        return;
      }

      if (result.type === ActionResult.VALIDATION) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (!Array.isArray(messages)) return;
          messages.forEach((message) => {
            setError(field as keyof LoginFormData, {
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
        (error as Error)?.message ?? 'Login failed. Please try again.'
      );
    }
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
              placeholder="customer@example.com"
              autoComplete="email"
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Controller
        name="password"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor={field.name}>Password</FieldLabel>
              <a
                href="/auth/forgot-password"
                className="text-xs text-muted-foreground underline-offset-4 hover:underline"
              >
                Forgot password?
              </a>
            </div>
            <div className="relative">
              <Input
                {...field}
                value={field.value ?? ''}
                id={field.name}
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                autoComplete="current-password"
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
        {isSubmitting ? 'Logging in...' : 'Login as Customer'}
      </Button>
    </form>
  );
}
