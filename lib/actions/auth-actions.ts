"use server"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { loginSchema, signupSchema, type AuthFormState } from "@/lib/schemas/auth-schema"

export async function signup(formData: FormData): Promise<AuthFormState> {
  const rawData = {
    email: formData.get("email"),
    password: formData.get("password"),
    name: formData.get("name"),
    phone: formData.get("phone"),
  }

  const result = signupSchema.safeParse(rawData)
  if (!result.success) {
    const flat = z.flattenError(result.error)
    return {
      errors: flat.fieldErrors,
      ...(flat.formErrors.length ? { formErrors: flat.formErrors } : {}),
    }
  }

  const { email, password, name, phone } = result.data

  try {
    const { user } = await auth.api.signUp.email({
      body: { email, password, name },
      headers: await headers(),
    })

    if (phone && user?.id) {
      await prisma.profile.update({
        where: { id: user.id },
        data: { phoneNumber: phone },
      })
    }

    revalidatePath("/")
    return { message: "Account created successfully", success: true }
  } catch (error) {
    return { errors: { email: ["Failed to create account"] } }
  }
}

export async function login(formData: FormData): Promise<AuthFormState> {
  const rawData = {
    email: formData.get("email"),
    password: formData.get("password"),
  }

  const result = loginSchema.safeParse(rawData)
  if (!result.success) {
    const flat = z.flattenError(result.error)
    return {
      errors: flat.fieldErrors,
      ...(flat.formErrors.length ? { formErrors: flat.formErrors } : {}),
    }
  }

  const { email, password } = result.data

  try {
    await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
    })
  } catch {
    return { errors: { email: ["Invalid email or password"] } }
  }

  revalidatePath("/")
  return { message: "Logged in successfully", success: true }
}

export async function logout(): Promise<void> {
  await auth.api.signOut({
    headers: await headers(),
  })
  revalidatePath("/")
}

export async function getSession() {
  return await auth.api.getSession({
    headers: await headers(),
  })
}
