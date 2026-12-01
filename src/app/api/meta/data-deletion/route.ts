import { handleMetaCallback } from "@/lib/instagram/meta-callback";

/** Meta's "Data Deletion Request URL". Removes the person's Instagram connection. */
export async function POST(request: Request) {
  const { status, body } = await handleMetaCallback(request);
  return Response.json(body, { status });
}
