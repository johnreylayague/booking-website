'use client';

import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { saveProfile } from '@/actions/profile-actions';
import {
  showSuccessToast,
  showErrorToast,
  showFormError,
} from '@/utils/toast-utils';
import {
  profileFormSchema,
  type ProfileFormData,
} from '@/app/(protected)/customer/profile/_schemas/profile-schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Loader2 } from 'lucide-react';
import { ActionResult } from '@/utils/action-result';

interface ProfileFormProps {
  initialData: {
    uuid: string;
    fullName: string;
    email: string;
    phoneNumber: string | null;
  } | null;
}

export function ProfileForm({ initialData }: ProfileFormProps) {
  const {
    handleSubmit,
    control,
    setError,
    reset,
    formState: { isSubmitting },
  } = useForm<ProfileFormData>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      fullName: initialData?.fullName ?? '',
      email: initialData?.email ?? '',
      phoneNumber: initialData?.phoneNumber ?? '',
    },
  });

  const onSubmit = handleSubmit(async (data: ProfileFormData) => {
    const formData = new FormData();
    formData.set('fullName', data.fullName);
    formData.set('email', data.email);
    formData.set('phoneNumber', data.phoneNumber);

    try {
      const result = await saveProfile(formData);

      if (result.type === ActionResult.SUCCESS) {
        showSuccessToast('Profile updated successfully');
        reset({
          fullName: data.fullName,
          email: data.email,
          phoneNumber: data.phoneNumber,
        });
        return;
      }

      if (result.type === ActionResult.VALIDATION) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (!Array.isArray(messages)) return;
          messages.forEach((message) => {
            setError(field as keyof ProfileFormData, {
              message,
              type: 'server',
            });
          });
        });
        showFormError(result.message);
        return;
      }

      if (result.type === ActionResult.UNAUTHORIZED) {
        showErrorToast(result.message);
        return;
      }

      if (result.type === ActionResult.FORBIDDEN) {
        showErrorToast(result.message);
        return;
      }

      if (result.type === ActionResult.UNEXPECTED) {
        showErrorToast(result.message);
        return;
      }
    } catch (error) {
      // Outer try/catch — only for browser/network failures.
      // Across the server/client boundary, class identity is lost — fall back to `as Error`.
      showErrorToast(
        error instanceof Error
          ? error.message
          : 'Action failed. Please try again.'
      );
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Controller
        name="fullName"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Full Name</FieldLabel>
            <Input
              {...field}
              id="fullName"
              placeholder="John Doe"
              aria-invalid={fieldState.invalid}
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
              id="email"
              type="email"
              placeholder="john@example.com"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <Controller
        name="phoneNumber"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>
              Phone Number <span className="text-destructive">*</span>
            </FieldLabel>
            <Input
              {...field}
              id="phoneNumber"
              type="tel"
              placeholder="09123456789"
              aria-invalid={fieldState.invalid}
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            <p className="text-xs text-muted-foreground">
              We will use this to contact you about your booking.
            </p>
          </Field>
        )}
      />

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Loader2 className="mr-2 size-4 animate-spin" />
            Saving...
          </>
        ) : (
          'Save Changes'
        )}
      </Button>
    </form>
  );
}
