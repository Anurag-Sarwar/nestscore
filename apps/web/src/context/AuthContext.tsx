import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  demoLogin,
  loginWithEmail,
  logoutAccount,
  registerAccount,
  restoreSession,
  type AuthUser,
} from "../lib/auth";

interface AuthContextValue {
  user: AuthUser | null;
  isRestoring: boolean;
  loginDemo: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
let initialRestorePromise: Promise<AuthUser | null> | null = null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);

  useEffect(() => {
    let active = true;
    initialRestorePromise ??= restoreSession();
    initialRestorePromise.then((restoredUser) => {
      if (!active) return;
      setUser(restoredUser);
      setIsRestoring(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const value: AuthContextValue = {
    user,
    isRestoring,
    loginDemo: async () => setUser(await demoLogin()),
    login: async (email, password) => setUser(await loginWithEmail(email, password)),
    register: async (name, email, password) =>
      setUser(await registerAccount(name, email, password)),
    logout: async () => {
      await logoutAccount();
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}