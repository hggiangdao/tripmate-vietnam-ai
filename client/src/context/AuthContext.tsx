import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authApi, tripsApi } from "../api/endpoints";
import { getStoredAccessToken, setStoredAccessToken } from "../api/client";
import type { TravelProfile, UserDTO } from "../types/api";

const GUEST_THREAD_KEY = "tripmate_guest_thread_id";

export function getGuestThreadId(): string | null {
  return localStorage.getItem(GUEST_THREAD_KEY);
}

export function setGuestThreadId(threadId: string | null): void {
  if (threadId) {
    localStorage.setItem(GUEST_THREAD_KEY, threadId);
  } else {
    localStorage.removeItem(GUEST_THREAD_KEY);
  }
}

interface AuthModalState {
  open: boolean;
  mode: "login" | "register";
  reason?: string;
  onSuccess?: () => void;
}

interface AuthContextValue {
  user: UserDTO | null;
  loading: boolean;
  authModal: AuthModalState;
  openAuthModal: (mode?: "login" | "register", reason?: string, onSuccess?: () => void) => void;
  closeAuthModal: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (payload: {
    fullName?: string;
    travelProfile?: Partial<TravelProfile>;
  }) => Promise<UserDTO>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [authModal, setAuthModal] = useState<AuthModalState>({ open: false, mode: "login" });

  useEffect(() => {
    const token = getStoredAccessToken();
    if (!token) {
      setLoading(false);
      return;
    }
    authApi
      .me()
      .then((u) => setUser(u))
      .catch(() => {
        setStoredAccessToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const claimGuestSessionIfAny = useCallback(async () => {
    const guestThread = getGuestThreadId();
    if (!guestThread) return;
    try {
      await tripsApi.claim(guestThread);
      setGuestThreadId(null);
    } catch {
      // Không chặn luồng đăng nhập nếu phiên khách đã hết hạn hoặc trống
    }
  }, []);

  const openAuthModal = useCallback(
    (mode: "login" | "register" = "login", reason?: string, onSuccess?: () => void) => {
      setAuthModal({ open: true, mode, reason, onSuccess });
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, open: false }));
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await authApi.login({ email, password });
      setStoredAccessToken(data.accessToken);
      setUser(data.user);
      await claimGuestSessionIfAny();
      const cb = authModal.onSuccess;
      setAuthModal({ open: false, mode: "login" });
      cb?.();
    },
    [authModal.onSuccess, claimGuestSessionIfAny]
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string) => {
      const data = await authApi.register({ fullName, email, password });
      setStoredAccessToken(data.accessToken);
      setUser(data.user);
      await claimGuestSessionIfAny();
      const cb = authModal.onSuccess;
      setAuthModal({ open: false, mode: "login" });
      cb?.();
    },
    [authModal.onSuccess, claimGuestSessionIfAny]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore network error on logout
    }
    setStoredAccessToken(null);
    setUser(null);
  }, []);

  const updateProfile = useCallback(
    async (payload: { fullName?: string; travelProfile?: Partial<TravelProfile> }) => {
      const updated = await authApi.updateProfile(payload);
      setUser(updated);
      return updated;
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authModal,
        openAuthModal,
        closeAuthModal,
        login,
        register,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth phải được dùng bên trong AuthProvider");
  return ctx;
}
