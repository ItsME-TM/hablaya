import { LESSONS, lessonPool } from "@/data/lessons";
import { LessonClient } from "@/components/LessonClient";

/**
 * Lesson page. Starter lessons are pre-built at build time and served instantly; AI lessons
 * (any other slug) are rendered on first visit. The page reads no cookies, so it stays static:
 * the user's own data (hearts, crowns, AI lesson content) is loaded in the browser by LessonClient.
 */
export const dynamicParams = true;

export function generateStaticParams() {
  return LESSONS.map((l) => ({ slug: l.slug }));
}

export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const starter = LESSONS.find((l) => l.slug === slug) ?? null;
  return <LessonClient slug={slug} starter={starter} pool={lessonPool(slug)} />;
}
