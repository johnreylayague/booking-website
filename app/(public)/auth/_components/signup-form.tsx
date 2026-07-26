'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { signupSchema, type SignupFormData } from '@/lib/schemas/auth-schema';
import { signup } from '@/lib/actions/auth-actions';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { EyeIcon, EyeOffIcon } from 'lucide-react';
import { useState } from 'react';
import { showFormError } from '@/lib/utils/toast-utils';

export function SignupForm() {
  const {
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: 'layaquejohnrey@gmail.com',
      password: 'johnrey123',
      name: 'johnrey123',
      phone: '09231223204',
    },
  });
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);

  const onSubmit = handleSubmit(async (data: SignupFormData) => {
    startTransition(async () => {
      const formData = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value != null) formData.set(key, value);
      });

      const result = await signup(formData);

      if (result?.errors?.form || result?.formErrors) {
        const msgs = result.errors?.form || result.formErrors;
        if (msgs?.length) showFormError(msgs.join(' '));
        return;
      }

      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof SignupFormData, {
                message,
                type: 'server',
              });
            });
          }
        });
        return;
      }

      router.push('/');
    });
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
              placeholder="email@example.com"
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
            <FieldLabel htmlFor={field.name}>Phone (optional)</FieldLabel>
            <Input
              {...field}
              value={field.value ?? ''}
              id="signup-phone"
              type="tel"
              placeholder="+63 9XX XXX XXXX"
              autoComplete="tel"
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            <p className="text-xs text-muted-foreground">
              We&apos;ll use this to contact you about your booking.
            </p>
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
                placeholder="Create a password"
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

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? 'Creating account...' : 'Sign Up'}
      </Button>
    </form>
  );
}
