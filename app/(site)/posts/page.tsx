import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listPublishedPosts } from "@/lib/content/store";
import { publicPath } from "@/lib/content/types";
import { formatDate, SITE_NAME } from "@/lib/site";

const POSTS_PER_PAGE = 10;

export const metadata: Metadata = { title: `Posts | ${SITE_NAME}` };

export default async function PublicPostsPage({
  searchParams,
}: PageProps<"/posts">) {
  const pageNumber = Number((await searchParams).page ?? 1);
  if (!Number.isSafeInteger(pageNumber) || pageNumber < 1) notFound();

  // One more than shown, to know whether there is a next page.
  const found = listPublishedPosts({
    limit: POSTS_PER_PAGE + 1,
    offset: (pageNumber - 1) * POSTS_PER_PAGE,
  });
  const posts = found.slice(0, POSTS_PER_PAGE);
  if (posts.length === 0 && pageNumber > 1) notFound();

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-foreground">Posts</h1>

      {posts.length === 0 && (
        <p className="text-foreground/70">Nothing has been published yet.</p>
      )}

      <ul className="space-y-8">
        {posts.map((post) => (
          <li key={post.id} className="space-y-1">
            <h2 className="text-xl font-semibold">
              <Link
                href={publicPath("post", post.slug)}
                className="text-foreground hover:underline"
              >
                {post.title}
              </Link>
            </h2>
            {post.publishedAt && (
              <time
                dateTime={post.publishedAt}
                className="block text-sm text-foreground/60"
              >
                {formatDate(post.publishedAt)}
              </time>
            )}
            {post.excerpt && (
              <p className="text-foreground/80">{post.excerpt}</p>
            )}
          </li>
        ))}
      </ul>

      {(pageNumber > 1 || found.length > POSTS_PER_PAGE) && (
        <nav className="flex justify-between text-sm" aria-label="More posts">
          {pageNumber > 1 ? (
            <Link href={`/posts?page=${pageNumber - 1}`} className="underline">
              Newer posts
            </Link>
          ) : (
            <span />
          )}
          {found.length > POSTS_PER_PAGE && (
            <Link href={`/posts?page=${pageNumber + 1}`} className="underline">
              Older posts
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
