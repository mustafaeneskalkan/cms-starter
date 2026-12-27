import { readImage } from "@/lib/content/images";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/uploads/[name]">,
) {
  const image = await readImage((await params).name);
  if (!image) return new Response("Not found", { status: 404 });

  return new Response(image.bytes, {
    headers: {
      "content-type": image.contentType,
      // Names are random and files never change.
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
