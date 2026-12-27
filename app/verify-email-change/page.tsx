"use client";

import VerifyEmailForm from "@/components/auth/VerifyEmailForm";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function VerifyEmailChangeContent() {
  const token = useSearchParams().get("token") ?? "";

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-bold text-foreground">Confirm your new email</h1>
          <p className="text-sm text-foreground/70">
            Your account switches to this address once you confirm it.
          </p>
        </div>
        <VerifyEmailForm token={token} isEmailChange />
      </div>
    </div>
  );
}

export default function VerifyEmailChangePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm text-foreground/70">
          Loading…
        </div>
      }
    >
      <VerifyEmailChangeContent />
    </Suspense>
  );
}
