import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RichText from "@/components/content/RichText";
import { findPublicEntry } from "@/lib/content/publicEntry";
import { SITE_NAME } from "@/lib/site";

type Props = PageProps<"/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findPublicEntry("page", (await params).slug);
  if (!page) return {};
  return {
    title: `${page.title} | ${SITE_NAME}`,
    description: page.excerpt || null,
  };
}

export default async function PublicPage({ params }: Props) {
  const page = findPublicEntry("page", (await params).slug);
  if (!page) notFound();

  return (
    <article className="space-y-6">
      <h1 className="text-3xl font-bold text-foreground">{page.title}</h1>
      <RichText body={page.body} />
    </article>
  );
}
