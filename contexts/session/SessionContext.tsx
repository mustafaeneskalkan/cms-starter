"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  apiFetch,
  ApiResult,
  BACKEND_UNAVAILABLE_MESSAGE,
  getCsrfToken,
  readCsrfTokenFromCookie,
} from "../../lib/backend/api";
import type {
  AdminSessionStatsResponse,
  CurrentSessionResponse,
  LoginOrRegisterResponse,
  LoginRequest,
  MessageResponse,
  RegisterRequest,
} from "../../lib/backend/types";
import { isAdminUser } from "../../lib/backend/types";

export const CMS_ACCESS_DENIED_MESSAGE =
  "CMS access requires an Admin account.";

/**
 * What the last session check found:
 * - active: signed in as an Admin
 * - signed_out: the backend says there is no valid session
 * - denied: signed in, but not as an Admin
 * - unavailable: the backend could not answer, so nothing is known
 */
export type SessionStatus = "active" | "signed_out" | "denied" | "unavailable";

type ChangeEmailRequest = {
  newEmail: string;
};

type SessionContextValue = {
  loading: boolean;
  csrfToken: string | null;
  session: CurrentSessionResponse | null;
  /** Null until the first check finishes. */
  sessionStatus: SessionStatus | null;

  refreshSession: () => Promise<SessionStatus>;
  ensureCsrfToken: () => Promise<string | null>;

  login: (payload: LoginRequest) => Promise<ApiResult<LoginOrRegisterResponse>>;
  /**
   * Succeeds when the account is created. The user is only signed in if the
   * backend made them an Admin, so check their role before opening the CMS.
   */
  register: (
    payload: RegisterRequest,
  ) => Promise<ApiResult<LoginOrRegisterResponse>>;
  logout: () => Promise<ApiResult<MessageResponse>>;

  changeEmail: (
    payload: ChangeEmailRequest,
  ) => Promise<ApiResult<MessageResponse>>;

  verifyEmail: (payload: {
    token: string;
  }) => Promise<ApiResult<MessageResponse>>;
  verifyEmailChange: (payload: {
    token: string;
  }) => Promise<ApiResult<MessageResponse>>;

  requestPasswordReset: (payload: {
    email: string;
  }) => Promise<ApiResult<MessageResponse>>;
  resetPassword: (payload: {
    token: string;
    newPassword: string;
  }) => Promise<ApiResult<MessageResponse>>;

  fetchAdminSessionStats: () => Promise<
    ApiResult<AdminSessionStatsResponse>
  >;
};

const SessionContext = createContext<SessionContextValue | undefined>(
  undefined,
);

async function logoutSilently(
  ensureCsrfToken: () => Promise<string | null>,
): Promise<void> {
  const token = await ensureCsrfToken();
  if (!token) return;

  await apiFetch<MessageResponse>("/api/users/logout", {
    method: "POST",
    headers: { "x-xsrf-token": token },
    body: JSON.stringify({}),
  });
}

export function SessionProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [loading, setLoading] = useState(true);
  const [csrfToken, setCsrfToken] = useState<string | null>(null);
  const [session, setSession] = useState<CurrentSessionResponse | null>(null);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus | null>(
    null,
  );
  const csrfTokenRef = useRef<string | null>(null);
  // Bumped on sign-in and sign-out, so that a slower session check that started
  // before one of them cannot overwrite its result.
  const authVersionRef = useRef(0);

  const ensureCsrfToken = useCallback(async (): Promise<string | null> => {
    const cookieToken = readCsrfTokenFromCookie();
    if (cookieToken) {
      csrfTokenRef.current = cookieToken;
      setCsrfToken(cookieToken);
      return cookieToken;
    }

    if (csrfTokenRef.current) return csrfTokenRef.current;
    const result = await getCsrfToken();
    if (!result.ok) return null;
    csrfTokenRef.current = result.data.csrfToken;
    setCsrfToken(result.data.csrfToken);
    return result.data.csrfToken;
  }, []);

  const refreshSession = useCallback(async (): Promise<SessionStatus> => {
    const authVersion = authVersionRef.current;
    const isCurrent = () => authVersion === authVersionRef.current;

    const result = await apiFetch<CurrentSessionResponse | undefined>(
      "/api/users/session",
      {
        method: "GET",
      },
    );

    if (result.ok && result.data?.user) {
      if (isAdminUser(result.data.user)) {
        if (isCurrent()) {
          setSession(result.data);
          setSessionStatus("active");
        }
        return "active";
      }

      if (isCurrent()) {
        setSession(null);
        setSessionStatus("denied");
        await logoutSilently(ensureCsrfToken);
      }
      return "denied";
    }

    if (!result.ok && result.status === 401) {
      if (isCurrent()) {
        setSession(null);
        // A denied user is signed out right away, so the next check gets a 401.
        // Keep "denied" so that they still see why.
        setSessionStatus((previous) =>
          previous === "denied" ? previous : "signed_out",
        );
      }
      return "signed_out";
    }

    if (!result.ok && result.status === 403) {
      if (isCurrent()) {
        setSession(null);
        setSessionStatus("denied");
      }
      return "denied";
    }

    // Keep any session we already have: an outage says nothing about it.
    if (isCurrent()) setSessionStatus("unavailable");
    return "unavailable";
  }, [ensureCsrfToken]);

  const login = useCallback(
    async (
      payload: LoginRequest,
    ): Promise<ApiResult<LoginOrRegisterResponse>> => {
      const token = await ensureCsrfToken();
      if (!token) {
        return { ok: false, status: 0, message: BACKEND_UNAVAILABLE_MESSAGE };
      }

      const result = await apiFetch<LoginOrRegisterResponse>(
        "/api/users/login",
        {
          method: "POST",
          headers: { "x-xsrf-token": token },
          body: JSON.stringify(payload),
        },
      );

      if (!result.ok) {
        return result;
      }

      if (!isAdminUser(result.data.user)) {
        await logoutSilently(ensureCsrfToken);
        authVersionRef.current += 1;
        setSession(null);
        setSessionStatus("signed_out");
        return {
          ok: false,
          status: 403,
          message: CMS_ACCESS_DENIED_MESSAGE,
        };
      }

      authVersionRef.current += 1;
      setSessionStatus("active");
      setSession({
        user: result.data.user,
        session: { sessionId: result.data.session.sessionId },
      });

      return result;
    },
    [ensureCsrfToken],
  );

  const register = useCallback(
    async (
      payload: RegisterRequest,
    ): Promise<ApiResult<LoginOrRegisterResponse>> => {
      const token = await ensureCsrfToken();
      if (!token) {
        return { ok: false, status: 0, message: BACKEND_UNAVAILABLE_MESSAGE };
      }

      const result = await apiFetch<LoginOrRegisterResponse>(
        "/api/users/register",
        {
          method: "POST",
          headers: { "x-xsrf-token": token },
          body: JSON.stringify(payload),
        },
      );

      if (!result.ok) {
        return result;
      }

      if (!isAdminUser(result.data.user)) {
        await logoutSilently(ensureCsrfToken);
        authVersionRef.current += 1;
        setSession(null);
        setSessionStatus("signed_out");
        return result;
      }

      authVersionRef.current += 1;
      setSessionStatus("active");
      setSession({
        user: result.data.user,
        session: { sessionId: result.data.session.sessionId },
      });

      return result;
    },
    [ensureCsrfToken],
  );

  const logout = useCallback(async (): Promise<ApiResult<MessageResponse>> => {
    const token = await ensureCsrfToken();
    if (!token) {
      return { ok: false, status: 0, message: BACKEND_UNAVAILABLE_MESSAGE };
    }

    const result = await apiFetch<MessageResponse>("/api/users/logout", {
      method: "POST",
      headers: { "x-xsrf-token": token },
      body: JSON.stringify({}),
    });

    if (result.ok) {
      authVersionRef.current += 1;
      setSession(null);
      setSessionStatus("signed_out");
    }

    return result;
  }, [ensureCsrfToken]);

  const changeEmail = useCallback(
    async (
      payload: ChangeEmailRequest,
    ): Promise<ApiResult<MessageResponse>> => {
      const token = await ensureCsrfToken();
      if (!token) {
        return { ok: false, status: 0, message: BACKEND_UNAVAILABLE_MESSAGE };
      }

      return apiFetch<MessageResponse>("/api/users/change-email", {
        method: "POST",
        headers: { "x-xsrf-token": token },
        body: JSON.stringify(payload),
      });
    },
    [ensureCsrfToken],
  );

  const verifyEmail = useCallback(
    async (payload: { token: string }): Promise<ApiResult<MessageResponse>> => {
      const csrf = await ensureCsrfToken();
      if (!csrf) {
        return { ok: false, status: 0, message: BACKEND_UNAVAILABLE_MESSAGE };
      }

      return apiFetch<MessageResponse>("/api/users/verify-email", {
        method: "POST",
        headers: { "x-xsrf-token": csrf },
        body: JSON.stringify(payload),
      });
    },
    [ensureCsrfToken],
  );

  const verifyEmailChange = useCallback(
    async (payload: { token: string }): Promise<ApiResult<MessageResponse>> => {
      const csrf = await ensureCsrfToken();
      if (!csrf) {
        return { ok: false, status: 0, message: BACKEND_UNAVAILABLE_MESSAGE };
      }

      return apiFetch<MessageResponse>("/api/users/verify-email-change", {
        method: "POST",
        headers: { "x-xsrf-token": csrf },
        body: JSON.stringify(payload),
      });
    },
    [ensureCsrfToken],
  );

  const requestPasswordReset = useCallback(
    async (payload: { email: string }): Promise<ApiResult<MessageResponse>> => {
      const token = await ensureCsrfToken();
      if (!token) {
        return { ok: false, status: 0, message: BACKEND_UNAVAILABLE_MESSAGE };
      }

      return apiFetch<MessageResponse>("/api/users/request-password-change", {
        method: "POST",
        headers: { "x-xsrf-token": token },
        body: JSON.stringify(payload),
      });
    },
    [ensureCsrfToken],
  );

  const resetPassword = useCallback(
    async (payload: {
      token: string;
      newPassword: string;
    }): Promise<ApiResult<MessageResponse>> => {
      const csrf = await ensureCsrfToken();
      if (!csrf) {
        return { ok: false, status: 0, message: BACKEND_UNAVAILABLE_MESSAGE };
      }

      return apiFetch<MessageResponse>("/api/users/reset-password", {
        method: "POST",
        headers: { "x-xsrf-token": csrf },
        body: JSON.stringify(payload),
      });
    },
    [ensureCsrfToken],
  );

  const fetchAdminSessionStats = useCallback(async (): Promise<
    ApiResult<AdminSessionStatsResponse>
  > => {
    return apiFetch<AdminSessionStatsResponse>("/api/admin/sessions/stats", {
      method: "GET",
    });
  }, []);

  useEffect(() => {
    let cancelled = false;

    const revalidateSession = () => {
      void refreshSession();
    };

    (async () => {
      await ensureCsrfToken();
      await refreshSession();
      if (!cancelled) setLoading(false);
    })();

    const intervalId = window.setInterval(revalidateSession, 5 * 60 * 1000);
    window.addEventListener("focus", revalidateSession);
    document.addEventListener("visibilitychange", revalidateSession);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", revalidateSession);
      document.removeEventListener("visibilitychange", revalidateSession);
    };
  }, [ensureCsrfToken, refreshSession]);

  const value = useMemo<SessionContextValue>(
    () => ({
      loading,
      csrfToken,
      session,
      sessionStatus,
      refreshSession,
      ensureCsrfToken,
      login,
      register,
      logout,
      changeEmail,
      verifyEmail,
      verifyEmailChange,
      requestPasswordReset,
      resetPassword,
      fetchAdminSessionStats,
    }),
    [
      loading,
      csrfToken,
      session,
      sessionStatus,
      refreshSession,
      ensureCsrfToken,
      login,
      register,
      logout,
      changeEmail,
      verifyEmail,
      verifyEmailChange,
      requestPasswordReset,
      resetPassword,
      fetchAdminSessionStats,
    ],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used within SessionProvider");
  }
  return ctx;
}

export type { CurrentSessionResponse, LoginRequest, RegisterRequest };
