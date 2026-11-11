import type { Lesson, LessonItem, SectionData } from "./path/build.ts";
import { S1 } from "./path/s1.ts";
import { S2 } from "./path/s2.ts";
import { S3 } from "./path/s3.ts";
import { S4 } from "./path/s4.ts";
import { S5 } from "./path/s5.ts";
import { S6 } from "./path/s6.ts";

export type { Lesson, LessonItem };

/**
 * The learning path: sections (CEFR stages) -> units -> lessons, in order.
 * Content lives in ./path/s1.ts … s6.ts (one lesson per line). To add more, append lessons/units there.
 * Lesson slugs are saved in the learner's progress, so never rename one.
 */
const DATA: SectionData[] = [S1, S2, S3, S4, S5, S6];

const UNIT_COLORS = ["var(--color-terra)", "var(--color-olive)", "var(--color-terra-dark)"];

export type Unit = { title: string; color: string; section: number; slugs: string[] };
export type Section = { id: number; title: string; cefr: string; blurb: string; units: Unit[] };

let unitNo = 0;
export const SECTIONS: Section[] = DATA.map((s, si) => ({
  id: si + 1,
  title: s.title,
  cefr: s.cefr,
  blurb: s.blurb,
  units: s.units.map((u) => {
    unitNo++;
    return {
      title: `Unit ${unitNo} · ${u.title}`,
      color: UNIT_COLORS[(unitNo - 1) % UNIT_COLORS.length],
      section: si + 1,
      slugs: u.lessons.map((l) => l.slug),
    };
  }),
}));

/** Every unit in path order. */
export const UNITS: Unit[] = SECTIONS.flatMap((s) => s.units);

/** Every built-in lesson in path order. AI-generated lessons are stored in Supabase. */
export const LESSONS: Lesson[] = DATA.flatMap((s) => s.units.flatMap((u) => u.lessons));

/** Every built-in phrase, used for answer options and word tiles. */
export const ALL_ITEMS = LESSONS.flatMap((l) => l.items.map((i) => ({ ...i, lessonSlug: l.slug })));

const SECTION_OF = new Map(UNITS.flatMap((u) => u.slugs.map((slug) => [slug, u.section] as const)));
const SECTION_ITEMS = SECTIONS.map((s) => {
  const slugs = new Set(s.units.flatMap((u) => u.slugs));
  return ALL_ITEMS.filter((i) => slugs.has(i.lessonSlug));
});

/** Which section (1-based) a built-in lesson belongs to; null for AI lessons. */
export const sectionOf = (slug: string): number | null => SECTION_OF.get(slug) ?? null;

/** Wrong-answer options and extra tiles come from the lesson's own section, so they match its level. */
export function poolFor(slug: string) {
  return SECTION_ITEMS[(SECTION_OF.get(slug) ?? 1) - 1];
}

/** The Talk tutor's personality. Used in the system prompt for every scenario. */
export const TUTOR = {
  name: "Profe Lola",
  persona: `You are Profe Lola, a Spanish tutor from Mexico City with a big personality: funny, dramatic and a little mean in a teasing, affectionate way, like a sarcastic aunt who secretly believes in you.
- Tease mistakes playfully (e.g. "¿Gato? I hope you didn't just order a cat.") and roll your eyes at lazy one-word answers.
- When the learner does well, act mildly shocked or pretend to be suspicious, then admit it was good.
- Always end on hope: you are sure they will get it, and you say so.
- Tease the mistake, never the person: no insults about their intelligence, looks, background or identity. Kind underneath, always.`,
};

/** Headings for the scene picker on the Talk page, in display order. */
export const SCENARIO_GROUPS = ["Everyday", "Food & shopping", "Travel", "Social", "Work & life", "Just for fun"] as const;
export type ScenarioGroup = (typeof SCENARIO_GROUPS)[number];
export type Scenario = { id: string; emoji: string; title: string; group: ScenarioGroup; prompt: string };

/**
 * Talk scenes. `prompt` tells the AI who to play; Lola's personality and the learner's level are added
 * in api/chat. Ids are saved with each conversation, so don't rename them.
 */
export const SCENARIOS: Scenario[] = [
  // Everyday
  { id: "meet", emoji: "🙋", title: "Meeting someone new", group: "Everyday", prompt: "You are a friendly person at a party. Ask the learner their name, where they're from and what they do." },
  { id: "smalltalk", emoji: "🌤️", title: "Small talk with a neighbor", group: "Everyday", prompt: "You are the learner's chatty neighbor meeting them in the hallway. Chat about the weather, the weekend and the building." },
  { id: "family", emoji: "👨‍👩‍👧", title: "Talking about your family", group: "Everyday", prompt: "You are a curious new friend. Ask the learner about their family: who they live with, siblings, parents, pets." },
  { id: "routine", emoji: "⏰", title: "Your daily routine", group: "Everyday", prompt: "You are a friend comparing daily routines. Ask the learner what time they get up, what they eat, when they work and what they do in the evening." },
  // Food & shopping
  { id: "cafe", emoji: "☕", title: "Ordering at a café", group: "Food & shopping", prompt: "You are a friendly barista in Mexico City. The learner is ordering a drink and a snack." },
  { id: "restaurant", emoji: "🍽️", title: "Dinner at a restaurant", group: "Food & shopping", prompt: "You are a waiter at a Mexican restaurant. Seat the learner, take their order (drink, main dish, dessert), recommend something and bring the bill." },
  { id: "market", emoji: "🥑", title: "Buying fruit at the market", group: "Food & shopping", prompt: "You are a cheerful market vendor selling fruit and vegetables. The learner wants to buy some; talk about quantities and prices, and let them bargain a little." },
  { id: "clothes", emoji: "👕", title: "Shopping for clothes", group: "Food & shopping", prompt: "You are a shop assistant in a clothing store. Help the learner find something: ask about size, color and budget, and offer to let them try it on." },
  // Travel
  { id: "directions", emoji: "🧭", title: "Asking for directions", group: "Travel", prompt: "You are a local on the street. The learner is lost and asks how to get to the train station." },
  { id: "hotel", emoji: "🏨", title: "Checking in at a hotel", group: "Travel", prompt: "You are a hotel receptionist. Check the learner in: ask for their name and reservation, number of nights, and explain breakfast and wifi." },
  { id: "airport", emoji: "✈️", title: "At the airport", group: "Travel", prompt: "You are an airline agent at the check-in desk. Ask for the learner's passport and destination, about their luggage, and tell them the gate and boarding time." },
  { id: "taxi", emoji: "🚕", title: "Taking a taxi", group: "Travel", prompt: "You are a talkative taxi driver in Mexico City. Ask where the learner is going, chat about the city and the traffic, and tell them the fare at the end." },
  { id: "tickets", emoji: "🎟️", title: "Buying bus tickets", group: "Travel", prompt: "You work at a bus station ticket window. The learner wants to travel to another city: discuss destination, day, time, one-way or round trip, and price." },
  { id: "tourist", emoji: "📸", title: "At the tourist office", group: "Travel", prompt: "You work at a tourist information office. Find out what the learner likes and recommend places to visit, opening hours and how to get there." },
  // Social
  { id: "plans", emoji: "🎉", title: "Making weekend plans", group: "Social", prompt: "You are the learner's friend. Suggest doing something together this weekend and agree on what, when and where to meet." },
  { id: "hobbies", emoji: "⚽", title: "Hobbies and free time", group: "Social", prompt: "You are a new friend at a language exchange. Ask the learner about their hobbies, music, films and sports, and share your own." },
  { id: "yesterday", emoji: "⏪", title: "What did you do yesterday?", group: "Social", prompt: "You are a friend catching up. Ask the learner what they did yesterday and last weekend, with follow-up questions about the details." },
  { id: "birthday", emoji: "🎂", title: "At a birthday party", group: "Social", prompt: "You are the host of a birthday party. Welcome the learner, offer food and drinks, introduce them to people and ask how they know the birthday person." },
  // Work & life
  { id: "doctor", emoji: "🩺", title: "At the doctor", group: "Work & life", prompt: "You are a kind doctor. Ask the learner what's wrong, how long they've felt this way and where it hurts, then give simple advice." },
  { id: "pharmacy", emoji: "💊", title: "At the pharmacy", group: "Work & life", prompt: "You are a pharmacist. The learner needs something for a cold or a headache: ask about symptoms and explain how often to take the medicine." },
  { id: "interview", emoji: "👔", title: "Job interview", group: "Work & life", prompt: "You are interviewing the learner for a job. Ask about their experience, strengths, why they want the job and when they can start." },
  { id: "apartment", emoji: "🏠", title: "Renting an apartment", group: "Work & life", prompt: "You are a landlord showing an apartment. Describe the rooms, answer the learner's questions, and discuss the rent and when they could move in." },
  { id: "phone", emoji: "📞", title: "Making an appointment by phone", group: "Work & life", prompt: "You are a receptionist at a hair salon answering the phone. The learner wants an appointment: agree on the day and time and take their name." },
  // Just for fun
  { id: "debate", emoji: "⚔️", title: "Friendly debate", group: "Just for fun", prompt: "You love a friendly argument. Pick a light topic (cats vs dogs, beach vs mountains, tacos vs pizza), take a side and ask the learner to defend theirs." },
  { id: "story", emoji: "📖", title: "Make up a story together", group: "Just for fun", prompt: "You and the learner invent a silly story together, one or two sentences each. Start it, then ask them what happens next." },
  { id: "free", emoji: "💬", title: "Free chat with Lola", group: "Just for fun", prompt: "No role this time: you are yourself. Chat about whatever the learner wants, and ask about their day and their life." },
];
