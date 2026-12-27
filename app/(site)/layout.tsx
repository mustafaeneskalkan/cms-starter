import Link from "next/link";
import { listPublishedPages } from "@/lib/content/store";
import { SITE_NAME } from "@/lib/site";

// Content is read from the database on every request, so that changes show
// right away and the build needs no database.
export const dynamic = "force-dynamic";

export default function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const links = [
    { href: "/posts", label: "Posts" },
    ...listPublishedPages().map((page) => ({
      href: `/${page.slug}`,
      label: page.title,
    })),
  ];

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8">
      <header className="flex flex-wrap items-baseline gap-x-6 gap-y-2 border-b border-foreground/10 pb-4">
        <Link href="/posts" className="font-semibold text-foreground">
          {SITE_NAME}
        </Link>
        <nav className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-foreground/70 hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="py-8">{children}</main>
    </div>
  );
}
