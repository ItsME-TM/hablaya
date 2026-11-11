/** Compact helpers for writing the lesson path. One lesson per line keeps the content files readable. */

export type LessonItem = { es: string; en: string; note?: string };
export type Lesson = { slug: string; title: string; emoji: string; items: LessonItem[] };
export type UnitData = { title: string; lessons: Lesson[] };
export type SectionData = { title: string; cefr: string; blurb: string; units: UnitData[] };

/** [Spanish, English] or [Spanish, English, note]. */
type Pair = [string, string] | [string, string, string];

export function L(slug: string, title: string, emoji: string, pairs: Pair[]): Lesson {
  return { slug, title, emoji, items: pairs.map(([es, en, note]) => (note ? { es, en, note } : { es, en })) };
}
