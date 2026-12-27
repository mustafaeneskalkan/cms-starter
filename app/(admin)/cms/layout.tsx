"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useRef, useState } from "react";
import {
  CMS_ACCESS_DENIED_MESSAGE,
  useSession,
} from "@/contexts/session/SessionContext";
import { BACKEND_UNAVAILABLE_MESSAGE } from "@/lib/backend/api";

const navItems = [
  { href: "/cms", label: "Dashboard" },
  { href: "/cms/posts", label: "Posts" },
  { href: "/cms/pages", label: "Pages" },
  { href: "/cms/admin/sessions", label: "Session stats" },
];

export default function CmsLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const router = useRouter();
  const pathname = usePathname();
  const { loading, session, sessionStatus, logout, refreshSession } =
    useSession();
  const [retrying, setRetrying] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const loggingOutRef = useRef(false);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    // Logging out navigates by itself, without a page to return to.
    if (loading || sessionStatus !== "signed_out" || loggingOutRef.current) {
      return;
    }
    router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, sessionStatus, pathname, router]);

  async function handleLogout() {
    loggingOutRef.current = true;
    setLogoutError(null);

    const result = await logout();
    if (!result.ok && result.status !== 401) {
      loggingOutRef.current = false;
      setLogoutError(`You are still signed in. ${result.message}`);
      return;
    }

    router.replace("/login");
  }

  async function handleRetry() {
    setRetrying(true);
    await refreshSession();
    setRetrying(false);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-foreground/70">
        Loading CMS…
      </div>
    );
  }

  if (!session && sessionStatus === "signed_out") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-foreground/70">
        Redirecting to login…
      </div>
    );
  }

  if (!session && sessionStatus === "unavailable") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4 text-center">
        <div role="alert" className="space-y-4">
          <p className="text-sm text-foreground/70">
            {BACKEND_UNAVAILABLE_MESSAGE}
          </p>
          <button
            type="button"
            onClick={() => void handleRetry()}
            disabled={retrying}
            className="inline-flex rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {retrying ? "Trying again…" : "Try again"}
          </button>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4 text-center">
        <div className="space-y-4">
          <p className="text-sm text-foreground/70">
            {CMS_ACCESS_DENIED_MESSAGE}
          </p>
          <Link
            href="/login"
            className="inline-flex rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:opacity-90"
          >
            Go to login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="flex w-56 flex-col border-r border-foreground/10 bg-background">
        <div className="border-b border-foreground/10 px-4 py-5">
          <p className="text-sm font-semibold text-foreground">CMS</p>
          <p className="truncate text-xs text-foreground/60">
            {session.user.username}
          </p>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active =
              item.href === "/cms"
                ? pathname === "/cms"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`block rounded-md px-3 py-2 text-sm ${
                  active
                    ? "bg-foreground text-background"
                    : "text-foreground/70 hover:bg-foreground/5 hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-foreground/10 p-3">
          {logoutError && (
            <p role="alert" className="px-3 pb-2 text-xs text-foreground">
              {logoutError}
            </p>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full rounded-md px-3 py-2 text-left text-sm text-foreground/70 hover:bg-foreground/5 hover:text-foreground"
          >
            Log out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-foreground/10 px-6 py-4">
          <p className="text-sm text-foreground/60">
            Signed in as{" "}
            <span className="font-medium text-foreground">
              {session.user.email}
            </span>
          </p>
        </header>
        {sessionStatus === "unavailable" && (
          <p
            role="status"
            className="border-b border-foreground/10 bg-foreground/5 px-6 py-3 text-sm text-foreground"
          >
            {BACKEND_UNAVAILABLE_MESSAGE}
          </p>
        )}
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
