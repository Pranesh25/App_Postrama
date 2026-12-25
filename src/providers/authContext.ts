import { createContext } from "react";
import type { AuthActionResult } from "@/lib/auth/authRepository";
import type { CurrentUserContext, DataSourceMode } from "@/lib/data/types";

export interface AuthContextValue {
  user: CurrentUserContext | null;
  isAuthenticated: boolean;
  isGuest: boolean;
  isLoading: boolean;
  source: DataSourceMode;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signInWithGoogle: (next?: string | null) => Promise<AuthActionResult>;
  signUp: (params: {
    username: string;
    email: string;
    password: string;
    next?: string | null;
  }) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  continueAsGuest: () => void;
  exitGuest: () => void;
  cancelDeletion: () => Promise<AuthActionResult>;
  requestReset: (email: string) => Promise<AuthActionResult>;
  updatePassword: (password: string) => Promise<AuthActionResult>;
  refreshUser: () => Promise<void>;
}

// Isolated in its own module so Fast Refresh edits to AuthProvider never
// recreate the Context identity and throw "useAuth must be used inside <AuthProvider>".
export const AuthContext = createContext<AuthContextValue | null>(null);
