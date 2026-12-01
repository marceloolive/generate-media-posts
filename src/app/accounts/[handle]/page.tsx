import { redirect } from "next/navigation";

export default async function AccountIndex({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  redirect(`/accounts/${handle}/queue`);
}
