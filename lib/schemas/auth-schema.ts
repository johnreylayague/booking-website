import { z } from "zod";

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

// Derive error keys from schema fields + 'form' for general errors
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

// Union for shared usage
export type AuthFormState = LoginState | SignupState;
