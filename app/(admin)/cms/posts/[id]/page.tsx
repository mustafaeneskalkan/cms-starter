import EditEntry from "@/components/content/EditEntry";

export default async function EditPostPage({
  params,
}: PageProps<"/cms/posts/[id]">) {
  const { id } = await params;
  return <EditEntry key={id} type="post" id={id} />;
}
