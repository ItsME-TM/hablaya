import { notFound } from "next/navigation";
import { STORIES } from "@/data/stories";
import { StoryPlayer } from "@/components/StoryPlayer";

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const story = STORIES.find((s) => s.id === id);
  if (!story) notFound();
  return <StoryPlayer story={story} />;
}
