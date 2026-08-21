'use client';

import { useForm, Controller } from 'react-hook-form';
import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { saveProfile } from '@/actions/profile-actions';
import { showSuccessToast, showFormError } from '@/lib/utils/toast-utils';
import {
  profileFormSchema,
  type ProfileFormData,
} from '@/app/(protected)/customer/profile/_schema/profile-schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { Loader2 } from 'lucide-react';

interface ProfileFormProps {
  initialData: {
    uuid: string;
    fullName: string;
    email: string;
    phoneNumber: string | null;
  } | null;
}

export function ProfileForm({ initialData }: ProfileFormProps) {
  const { handleSubmit, control, setError, reset } = useForm<ProfileFormData>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      fullName: initialData?.fullName ?? '',
      email: initialData?.email ?? '',
      phoneNumber: initialData?.phoneNumber ?? '',
    },
  });

  const [isPending, startTransition] = useTransition();

  const onSubmit = handleSubmit(async (data: ProfileFormData) => {
    const formData = new FormData();
    formData.set('fullName', data.fullName);
    formData.set('email', data.email);
    formData.set('phoneNumber', data.phoneNumber);

    startTransition(async () => {
      const result = await saveProfile(null, formData);

      if (result?.errors?.form) {
        showFormError(result.errors.form[0]);
        return;
      }

      if (result?.errors) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (Array.isArray(messages)) {
            messages.forEach((message) => {
              setError(field as keyof ProfileFormData, {
                message,
                type: 'server',
              });
            });
          }
        });
        return;
      }

      if (result?.success) {
        showSuccessToast('Profile updated successfully');
        reset({
          fullName: data.fullName,
          email: data.email,
          phoneNumber: data.phoneNumber,
        });
      }
    });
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

      <Button type="submit" disabled={isPending}>
        {isPending ? (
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
