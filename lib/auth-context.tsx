'use client';
import { auth } from '@/lib/auth';
import { createContext, useContext, ReactNode } from 'react';
import { login, signup, logout } from '@/lib/actions/auth-actions';
interface User {
  id: string;
  name: string;
  email: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: typeof login;
  signup: typeof signup;
  logout: typeof logout;
}

type SessionResponse = {
  session: {
    id: string;
    createdAt: Date;
    updatedAt: Date;
    userId: string;
    expiresAt: Date;
    token: string;
    ipAddress?: string | null | undefined;
    userAgent?: string | null | undefined;
  };
  user: {
    id: string;
    createdAt: Date;
    updatedAt: Date;
    email: string;
    emailVerified: boolean;
    name: string;
    image?: string | null | undefined;
  };
} | null;

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function buildUserFromSession(session: SessionResponse): User | null {
  if (!session?.user) return null;

  return {
    id: session.user.id,
    name: session.user.name ?? '',
    email: session.user.email,
  };
}

export function AuthProvider({
  children,
  initialSession,
}: {
  children: ReactNode;
  initialSession: SessionResponse;
}) {
  const user = buildUserFromSession(initialSession);

  return (
    <AuthContext.Provider
      value={{ user, isLoading: false, login, signup, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
