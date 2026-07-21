"use client"

import { createContext, useContext, ReactNode, useState, useEffect } from "react"
import { getSession } from "@/lib/actions/auth-actions"
import { login, signup, logout } from "@/lib/actions/auth-actions"

interface User {
  id: string
  name: string
  email: string
}

interface AuthContextType {
  user: User | null
  isLoading: boolean
  login: typeof login
  signup: typeof signup
  logout: typeof logout
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    getSession().then((session) => {
      if (session?.user) {
        setUser({
          id: session.user.id,
          name: session.user.name || "",
          email: session.user.email,
        })
      } else {
        setUser(null)
      }
      setIsLoading(false)
    })
  }, [])

  return (
    <AuthContext.Provider value={{ user, isLoading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
