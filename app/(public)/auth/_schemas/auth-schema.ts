import { z } from 'zod';
import type {
  SuccessResult,
  ValidationResult,
  UnauthorizedResult,
  UnexpectedResult,
} from '@/utils/action-result';

export const loginSchema = z.object({
  email: z
    .string({ message: 'Email is required' })
    .email({ message: 'Invalid email address' }),
  password: z
    .string({ message: 'Password is required' })
    .min(8, 'Password must be at least 8 characters'),
});

export const signupSchema = z.object({
  email: z
    .string({ message: 'Email is required' })
    .email({ message: 'Invalid email address' }),
  password: z
    .string({ message: 'Password is required' })
    .min(8, 'Password must be at least 8 characters'),
  name: z
    .string({ message: 'Full name is required' })
    .min(2, 'Name must be at least 2 characters'),
  phone: z.string().nullish(),
});

export type LoginFormData = z.infer<typeof loginSchema>;
export type SignupFormData = z.infer<typeof signupSchema>;

// Field-level error shape (no 'form' magic key — UNAUTHORIZED/UNEXPECTED carry form-level messages)
export type LoginFieldErrors = {
  [K in keyof LoginFormData]?: string[];
};
export type SignupFieldErrors = {
  [K in keyof SignupFormData]?: string[];
};

export type SignupFormState =
  | SuccessResult<Record<string, never>>
  | ValidationResult<SignupFieldErrors>
  | UnauthorizedResult
  | UnexpectedResult;

export const forgotPasswordSchema = z.object({
  email: z
    .string({ message: 'Email is required' })
    .email({ message: 'Invalid email address' }),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string({ message: 'Password is required' })
      .min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string({ message: 'Please confirm your password' }),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

export type ForgotPasswordErrors = keyof ForgotPasswordFormData | 'form';
export type ResetPasswordErrors = keyof ResetPasswordFormData | 'form';

export type ForgotPasswordState = {
  errors?: Partial<Record<ForgotPasswordErrors, string[]>>;
  message?: string;
  success?: boolean;
} | null;

export type ResetPasswordState = {
  errors?: Partial<Record<ResetPasswordErrors, string[]>>;
  message?: string;
  success?: boolean;
} | null;
