import { z } from 'zod';
import type {
  SuccessResult,
  ValidationResult,
  UnauthorizedResult,
  UnexpectedResult,
} from '@/lib/utils/action-result';

export const loginSchema = z.object({
  email: z.string({ message: "Email is required" }).email({ message: "Invalid email address" }),
  password: z.string({ message: "Password is required" }).min(8, "Password must be at least 8 characters"),
});

export const signupSchema = z.object({
  email: z.string({ message: "Email is required" }).email({ message: "Invalid email address" }),
  password: z.string({ message: "Password is required" }).min(8, "Password must be at least 8 characters"),
  name: z.string({ message: "Full name is required" }).min(2, "Name must be at least 2 characters"),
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

// Discriminated union result types — mirror server-action-client-flow.md §1
export type LoginFormState =
  | SuccessResult<Record<string, never>>
  | ValidationResult<LoginFieldErrors>
  | UnauthorizedResult
  | UnexpectedResult;

export type SignupFormState =
  | SuccessResult<Record<string, never>>
  | ValidationResult<SignupFieldErrors>
  | UnauthorizedResult
  | UnexpectedResult;

/** Union for shared usage */
export type AuthFormState = LoginFormState | SignupFormState;

