import { z } from 'zod';
import {
  SuccessResult,
  ValidationResult,
  UnauthorizedResult,
  ForbiddenResult,
  UnexpectedResult,
} from '@/utils/action-result';

// # 1. RHF input schema (zodResolver on client)
export const profileFormSchema = z.object({
  fullName: z
    .string()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name must be at most 100 characters'),
  email: z
    .email('Invalid email address')
    .min(1, 'Email is required')
    .max(100, 'Email must be at most 100 characters'),
  phoneNumber: z
    .string()
    .min(1, 'Phone number is required')
    .max(20, 'Phone number must be at most 20 characters'),
});
export type ProfileFormData = z.infer<typeof profileFormSchema>;

// # 2. Field-error shape — one entry per schema key
export type ProfileFieldErrors = {
  [K in keyof ProfileFormData]?: string[];
};

// # 3. Discriminated union — declared locally, directly above the action, so the
// # full set of outcomes is visible without opening another file.
export type ProfileFormState =
  | SuccessResult<null>
  | ValidationResult<ProfileFieldErrors>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;
