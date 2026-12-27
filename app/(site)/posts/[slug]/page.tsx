import type { Metadata } from "next";
import { notFound } from "next/navigation";
import RichText from "@/components/content/RichText";
import { findPublicEntry } from "@/lib/content/publicEntry";
import { formatDate, SITE_NAME } from "@/lib/site";

type Props = PageProps<"/posts/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = findPublicEntry("post", (await params).slug);
  if (!post) return {};
  return {
    title: `${post.title} | ${SITE_NAME}`,
    description: post.excerpt || null,
  };
}

export default async function PublicPostPage({ params }: Props) {
  const post = findPublicEntry("post", (await params).slug);
  if (!post) notFound();

  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-foreground">{post.title}</h1>
        {post.publishedAt && (
          <time
            dateTime={post.publishedAt}
            className="block text-sm text-foreground/60"
          >
            {formatDate(post.publishedAt)}
          </time>
        )}
      </header>
      <RichText body={post.body} />
    </article>
  );
}
