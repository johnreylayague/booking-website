import { z } from 'zod';
import { BaseActionResult } from '@/lib/utils/action-result';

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
export type LoginFormState = BaseActionResult<LoginFieldErrors>;
export type SignupFormState = BaseActionResult<SignupFieldErrors>;

// Union for shared usage
export type AuthFormState = LoginFormState | SignupFormState;

// ─── Legacy types — kept in this task only; removed in Task 4 ───
export type LoginErrors = keyof LoginFormData | 'form';
export type SignupErrors = keyof SignupFormData | 'form';
export type LoginState = {
  errors?: Partial<Record<LoginErrors, string[]>>;
  message?: string;
  success?: boolean;
} | null;
export type SignupState = {
  errors?: Partial<Record<SignupErrors, string[]>>;
  message?: string;
  success?: boolean;
} | null;
