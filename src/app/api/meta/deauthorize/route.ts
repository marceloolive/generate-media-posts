import { handleMetaCallback } from "@/lib/instagram/meta-callback";

/** Meta's "Deauthorize callback URL": the person removed the app from Instagram. */
export async function POST(request: Request) {
  const { status } = await handleMetaCallback(request);
  return new Response(null, { status: status === 200 ? 204 : status });
}
