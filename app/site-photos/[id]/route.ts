import { getDatabase } from "@/app/_data/database";

export async function GET(_request: Request, { params }: RouteContext<"/site-photos/[id]">) {
  const { id } = await params;
  if (!/^[a-f\d]{64}$/.test(id)) return new Response(null, { status: 404 });
  const photo = getDatabase().prepare("SELECT contents FROM site_photos WHERE id = ?").get(id);
  if (!(photo?.contents instanceof Uint8Array)) return new Response(null, { status: 404 });

  return new Response(Buffer.from(photo.contents), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
