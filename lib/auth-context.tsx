"use client";

import { createContext, useContext, ReactNode } from "react";

interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "user" | "admin";
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string, phone: string) => Promise<void>;
  logout: () => void;
  updateProfile: (data: { name?: string; email?: string; phone?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Mock user for demo
const mockUser: User = {
  id: "u1",
  name: "Maria Santos",
  email: "maria@example.com",
  phone: "+639123456789",
  role: "user",
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const user: User | null = mockUser;
  const isLoading = false;

  const login = async (email: string, password: string) => {
    console.log("Login:", email);
  };

  const signup = async (email: string, password: string, name: string, phone: string) => {
    console.log("Signup:", email, name, phone);
  };

  const logout = () => {
    console.log("Logout");
  };

  const updateProfile = async (data: { name?: string; email?: string; phone?: string }) => {
    console.log("Update profile:", data);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, signup, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
