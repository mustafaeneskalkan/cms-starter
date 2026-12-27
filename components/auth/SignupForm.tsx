"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { useSession } from "../../contexts/session/SessionContext";
import {
  PASSWORD_HINT,
  PASSWORD_PATTERN,
  USERNAME_HINT,
  USERNAME_PATTERN,
} from "../../lib/backend/credentialRules";
import { isAdminUser } from "../../lib/backend/types";

export default function SignupForm({
  onRequestLogin,
  onSuccess,
}: {
  onRequestLogin?: () => void;
  onSuccess?: () => void;
}): React.ReactElement {
  const router = useRouter();
  const { register } = useSession();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdEmail, setCreatedEmail] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const result = await register({
      username,
      email,
      password,
    });

    setSubmitting(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    onSuccess?.();
    if (!isAdminUser(result.data.user)) {
      setCreatedEmail(result.data.user.email);
      return;
    }
    router.push("/cms");
  }

  if (createdEmail) {
    return (
      <div role="status" className="space-y-4 text-center text-sm">
        <p className="rounded-md border border-foreground/15 bg-background px-3 py-2">
          Account created. We sent a verification link to {createdEmail}. An
          administrator has to give the account the Admin role before it can
          open the CMS.
        </p>
        <Link
          href="/login"
          className="text-foreground/70 hover:text-foreground"
        >
          Go to login
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1">
        <label className="text-sm font-medium" htmlFor="username">
          Username
        </label>
        <input
          id="username"
          name="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          minLength={3}
          pattern={USERNAME_PATTERN}
          title={USERNAME_HINT}
          className="h-10 w-full rounded-md border border-foreground/15 bg-background px-3 text-sm outline-none focus:border-foreground/40"
          autoComplete="username"
        />
        <p className="text-xs text-foreground/60">{USERNAME_HINT}</p>
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="h-10 w-full rounded-md border border-foreground/15 bg-background px-3 text-sm outline-none focus:border-foreground/40"
          autoComplete="email"
        />
      </div>

      <div className="space-y-1">
        <label className="text-sm font-medium" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
          pattern={PASSWORD_PATTERN}
          title={PASSWORD_HINT}
          className="h-10 w-full rounded-md border border-foreground/15 bg-background px-3 text-sm outline-none focus:border-foreground/40"
          autoComplete="new-password"
        />
        <p className="text-xs text-foreground/60">{PASSWORD_HINT}</p>
      </div>

      {error && (
        <p className="rounded-md border border-foreground/15 bg-background px-3 py-2 text-sm">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex h-10 w-full items-center justify-center rounded-md bg-foreground px-4 text-sm font-medium text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "Creating account…" : "Sign up"}
      </button>

      <div className="flex items-center justify-between text-sm text-foreground/70">
        <button
          type="button"
          onClick={() => {
            if (onRequestLogin) {
              onRequestLogin();
              return;
            }

            router.push("/login");
          }}
          className="hover:text-foreground"
        >
          Already have an account?
        </button>
      </div>
    </form>
  );
}
