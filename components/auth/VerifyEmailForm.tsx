"use client";

import Link from "next/link";
import React, { useState } from "react";
import { useSession } from "../../contexts/session/SessionContext";

/**
 * Confirms a token from one of the backend's emails. It waits for a click
 * because the token works once, and mail scanners open links by themselves.
 */
export default function VerifyEmailForm({
  token,
  isEmailChange = false,
}: {
  token: string;
  isEmailChange?: boolean;
}): React.ReactElement {
  const { verifyEmail, verifyEmailChange } = useSession();
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(
    token ? null : "This link is incomplete. Open it again from the email.",
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const verify = isEmailChange ? verifyEmailChange : verifyEmail;
    const result = await verify({ token });

    setSubmitting(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    setMessage(result.data.message);
  }

  return (
    <div className="space-y-4">
      {error && (
        <p
          role="alert"
          className="rounded-md border border-foreground/15 bg-background px-3 py-2 text-sm"
        >
          {error}
        </p>
      )}

      {message ? (
        <p
          role="status"
          className="rounded-md border border-foreground/15 bg-background px-3 py-2 text-sm"
        >
          {message}
        </p>
      ) : (
        <form onSubmit={handleSubmit}>
          <button
            type="submit"
            disabled={submitting || !token}
            className="inline-flex h-10 w-full items-center justify-center rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Confirming…" : "Confirm email"}
          </button>
        </form>
      )}

      <p className="text-center text-sm text-foreground/70">
        <Link href="/login" className="hover:text-foreground">
          Go to login
        </Link>
      </p>
    </div>
  );
}
