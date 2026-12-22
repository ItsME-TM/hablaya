import { notFound } from "next/navigation";
import { DuelClient } from "@/components/DuelClient";
import { isUuid } from "@/lib/validate";

/** One friend duel (started from Friends). */
export default async function DuelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  return <DuelClient id={id} />;
}
