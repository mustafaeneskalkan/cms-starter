"use client";

import LoginForm from "@/components/auth/LoginForm";
import { safeNextPath } from "@/lib/safeNextPath";
import {
  CMS_ACCESS_DENIED_MESSAGE,
  useSession,
} from "@/contexts/session/SessionContext";
import { BACKEND_UNAVAILABLE_MESSAGE } from "@/lib/backend/api";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

function LoginLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-sm text-foreground/70">
      Loading…
    </div>
  );
}

function LoginContent() {
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const router = useRouter();
  const { sessionStatus, refreshSession } = useSession();
  const [checking, setChecking] = useState(true);

  // Ask the backend rather than trusting a session already in memory: proxy.ts
  // also sends people here when their access cookie has expired, and this check
  // renews it if it can.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const status = await refreshSession();
      if (cancelled) return;
      if (status === "active") {
        router.replace(nextPath);
        return;
      }
      setChecking(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [refreshSession, router, nextPath]);

  if (checking) return <LoginLoading />;

  const notice =
    sessionStatus === "unavailable"
      ? BACKEND_UNAVAILABLE_MESSAGE
      : sessionStatus === "denied"
        ? CMS_ACCESS_DENIED_MESSAGE
        : null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-bold text-foreground">CMS Login</h1>
          <p className="text-sm text-foreground/70">
            Sign in with an Admin account to access the CMS.
          </p>
        </div>
        <LoginForm nextPath={nextPath} initialError={notice} />
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={<LoginLoading />}
    >
      <LoginContent />
    </Suspense>
  );
}
