import Link from "next/link";

const modules = [
  {
    href: "/cms/posts",
    title: "Posts",
    description: "Dated entries, listed at /posts with the newest first.",
  },
  {
    href: "/cms/pages",
    title: "Pages",
    description: "Standing content such as About, linked in the site header.",
  },
  {
    href: "/cms/admin/sessions",
    title: "Session stats",
    description: "A demo of an Admin call to the backend.",
  },
];

export default function CmsDashboardPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {modules.map((module) => (
          <li key={module.href}>
            <Link
              href={module.href}
              className="block h-full rounded-lg border border-foreground/10 p-6 hover:border-foreground/40"
            >
              <h2 className="font-semibold text-foreground">{module.title}</h2>
              <p className="mt-1 text-sm text-foreground/70">
                {module.description}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
