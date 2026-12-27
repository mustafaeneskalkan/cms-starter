type Header = { key: string; value: string };

/**
 * Pages are prerendered, so they cannot carry a per-request CSP nonce, and
 * Next.js inlines its bootstrap scripts. That is why script-src needs
 * 'unsafe-inline'. The remaining directives still block foreign scripts,
 * framing, plugins and requests to other origins.
 */
function contentSecurityPolicy(isDev: boolean): string {
  return [
    "default-src 'self'",
    // React uses eval in development only, to rebuild server stack traces.
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    // The backend is reached through same-origin rewrites.
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders({ isDev }: { isDev: boolean }): Header[] {
  const headers: Header[] = [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(isDev) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    // Origin only: password reset links carry their token in the URL.
    { key: "Referrer-Policy", value: "strict-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
  ];

  if (!isDev) {
    // Browsers ignore this over plain HTTP, so `next start` on localhost works.
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000",
    });
  }

  return headers;
}
