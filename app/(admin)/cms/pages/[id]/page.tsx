import EditEntry from "@/components/content/EditEntry";

export default async function EditPagePage({
  params,
}: PageProps<"/cms/pages/[id]">) {
  const { id } = await params;
  return <EditEntry key={id} type="page" id={id} />;
}
