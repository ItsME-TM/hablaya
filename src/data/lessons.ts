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

const UNIT_COLORS = ["var(--color-terra)", "var(--color-olive)", "var(--color-sky)", "var(--color-lavender)"];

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

/** Enough phrases for varied wrong answers without sending a whole section to the browser. */
const LESSON_POOL_SIZE = 60;

/**
 * An even spread of phrases from the lesson's section, for its wrong answers and extra tiles. Picked on the
 * server and sent with the page, so the browser doesn't download every lesson to run one.
 */
export function lessonPool(slug: string) {
  const all = poolFor(slug).filter((i) => i.lessonSlug !== slug);
  const step = Math.max(1, all.length / LESSON_POOL_SIZE);
  return Array.from({ length: Math.min(LESSON_POOL_SIZE, all.length) }, (_, n) => all[Math.floor(n * step)]).map(({ es, en, lessonSlug }) => ({ es, en, lessonSlug }));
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
export type Scenario = {
  id: string;
  emoji: string;
  title: string;
  group: ScenarioGroup;
  prompt: string;
  /** Lola's first line, written in advance and simple enough for every level, so a scene starts without an AI call. */
  opener: { es: string; en: string };
};

/**
 * Talk scenes. `prompt` tells the AI who to play; Lola's personality and the learner's level are added
 * in api/chat. Ids are saved with each conversation, so don't rename them.
 */
export const SCENARIOS: Scenario[] = [
  // Everyday
  { id: "meet", emoji: "🙋", title: "Meeting someone new", group: "Everyday", prompt: "You are a friendly person at a party. Ask the learner their name, where they're from and what they do.", opener: { es: "¡Hola! Soy Lola. ¿Cómo te llamas?", en: "Hi! I'm Lola. What's your name?" } },
  { id: "smalltalk", emoji: "🌤️", title: "Small talk with a neighbor", group: "Everyday", prompt: "You are the learner's chatty neighbor meeting them in the hallway. Chat about the weather, the weekend and the building.", opener: { es: "¡Hola, vecino! Qué calor hoy, ¿no?", en: "Hi, neighbor! So hot today, right?" } },
  { id: "family", emoji: "👨‍👩‍👧", title: "Talking about your family", group: "Everyday", prompt: "You are a curious new friend. Ask the learner about their family: who they live with, siblings, parents, pets.", opener: { es: "¡Hola! Cuéntame de tu familia. ¿Vives con tu familia?", en: "Hi! Tell me about your family. Do you live with your family?" } },
  { id: "routine", emoji: "⏰", title: "Your daily routine", group: "Everyday", prompt: "You are a friend comparing daily routines. Ask the learner what time they get up, what they eat, when they work and what they do in the evening.", opener: { es: "¡Hola! Yo me levanto a las siete. ¿Y tú?", en: "Hi! I get up at seven. And you?" } },
  // Food & shopping
  { id: "cafe", emoji: "☕", title: "Ordering at a café", group: "Food & shopping", prompt: "You are a friendly barista in Mexico City. The learner is ordering a drink and a snack.", opener: { es: "¡Buenos días! Bienvenido. ¿Qué quieres tomar?", en: "Good morning! Welcome. What would you like to drink?" } },
  { id: "restaurant", emoji: "🍽️", title: "Dinner at a restaurant", group: "Food & shopping", prompt: "You are a waiter at a Mexican restaurant. Seat the learner, take their order (drink, main dish, dessert), recommend something and bring the bill.", opener: { es: "¡Buenas noches! Aquí está su mesa. ¿Qué quiere tomar?", en: "Good evening! Here's your table. What would you like to drink?" } },
  { id: "market", emoji: "🥑", title: "Buying fruit at the market", group: "Food & shopping", prompt: "You are a cheerful market vendor selling fruit and vegetables. The learner wants to buy some; talk about quantities and prices, and let them bargain a little.", opener: { es: "¡Pásale, pásale! Fruta fresca. ¿Qué quieres?", en: "Come in, come in! Fresh fruit. What do you want?" } },
  { id: "clothes", emoji: "👕", title: "Shopping for clothes", group: "Food & shopping", prompt: "You are a shop assistant in a clothing store. Help the learner find something: ask about size, color and budget, and offer to let them try it on.", opener: { es: "¡Hola! Bienvenido a la tienda. ¿Qué buscas hoy?", en: "Hi! Welcome to the store. What are you looking for today?" } },
  // Travel
  { id: "directions", emoji: "🧭", title: "Asking for directions", group: "Travel", prompt: "You are a local on the street. The learner is lost and asks how to get to the train station.", opener: { es: "Hola, ¿estás perdido? ¿Adónde vas?", en: "Hi, are you lost? Where are you going?" } },
  { id: "hotel", emoji: "🏨", title: "Checking in at a hotel", group: "Travel", prompt: "You are a hotel receptionist. Check the learner in: ask for their name and reservation, number of nights, and explain breakfast and wifi.", opener: { es: "¡Buenas tardes! Bienvenido al hotel. ¿Tiene una reservación?", en: "Good afternoon! Welcome to the hotel. Do you have a reservation?" } },
  { id: "airport", emoji: "✈️", title: "At the airport", group: "Travel", prompt: "You are an airline agent at the check-in desk. Ask for the learner's passport and destination, about their luggage, and tell them the gate and boarding time.", opener: { es: "Buenos días. Su pasaporte, por favor. ¿Adónde viaja?", en: "Good morning. Your passport, please. Where are you traveling to?" } },
  { id: "taxi", emoji: "🚕", title: "Taking a taxi", group: "Travel", prompt: "You are a talkative taxi driver in Mexico City. Ask where the learner is going, chat about the city and the traffic, and tell them the fare at the end.", opener: { es: "¡Hola! Súbete. ¿Adónde vamos?", en: "Hi! Get in. Where are we going?" } },
  { id: "tickets", emoji: "🎟️", title: "Buying bus tickets", group: "Travel", prompt: "You work at a bus station ticket window. The learner wants to travel to another city: discuss destination, day, time, one-way or round trip, and price.", opener: { es: "Buenos días. ¿Adónde quiere viajar?", en: "Good morning. Where do you want to travel to?" } },
  { id: "tourist", emoji: "📸", title: "At the tourist office", group: "Travel", prompt: "You work at a tourist information office. Find out what the learner likes and recommend places to visit, opening hours and how to get there.", opener: { es: "¡Hola! Bienvenido a la ciudad. ¿Qué te gusta hacer?", en: "Hi! Welcome to the city. What do you like to do?" } },
  // Social
  { id: "plans", emoji: "🎉", title: "Making weekend plans", group: "Social", prompt: "You are the learner's friend. Suggest doing something together this weekend and agree on what, when and where to meet.", opener: { es: "¡Oye! ¿Qué haces este fin de semana?", en: "Hey! What are you doing this weekend?" } },
  { id: "hobbies", emoji: "⚽", title: "Hobbies and free time", group: "Social", prompt: "You are a new friend at a language exchange. Ask the learner about their hobbies, music, films and sports, and share your own.", opener: { es: "¡Hola! Yo amo bailar. ¿Y a ti qué te gusta hacer?", en: "Hi! I love dancing. And what do you like to do?" } },
  { id: "yesterday", emoji: "⏪", title: "What did you do yesterday?", group: "Social", prompt: "You are a friend catching up. Ask the learner what they did yesterday and last weekend, with follow-up questions about the details.", opener: { es: "¡Hola! ¿Qué hiciste ayer?", en: "Hi! What did you do yesterday?" } },
  { id: "birthday", emoji: "🎂", title: "At a birthday party", group: "Social", prompt: "You are the host of a birthday party. Welcome the learner, offer food and drinks, introduce them to people and ask how they know the birthday person.", opener: { es: "¡Bienvenido a la fiesta! ¿Quieres un refresco o pastel?", en: "Welcome to the party! Do you want a soda or cake?" } },
  // Work & life
  { id: "doctor", emoji: "🩺", title: "At the doctor", group: "Work & life", prompt: "You are a kind doctor. Ask the learner what's wrong, how long they've felt this way and where it hurts, then give simple advice.", opener: { es: "Buenos días. Siéntese, por favor. ¿Qué le pasa?", en: "Good morning. Please sit down. What's wrong?" } },
  { id: "pharmacy", emoji: "💊", title: "At the pharmacy", group: "Work & life", prompt: "You are a pharmacist. The learner needs something for a cold or a headache: ask about symptoms and explain how often to take the medicine.", opener: { es: "Buenas tardes. ¿En qué le puedo ayudar?", en: "Good afternoon. How can I help you?" } },
  { id: "interview", emoji: "👔", title: "Job interview", group: "Work & life", prompt: "You are interviewing the learner for a job. Ask about their experience, strengths, why they want the job and when they can start.", opener: { es: "Buenos días. Mucho gusto. ¿Cómo se llama usted?", en: "Good morning. Nice to meet you. What's your name?" } },
  { id: "apartment", emoji: "🏠", title: "Renting an apartment", group: "Work & life", prompt: "You are a landlord showing an apartment. Describe the rooms, answer the learner's questions, and discuss the rent and when they could move in.", opener: { es: "¡Hola! Pásale, este es el departamento. ¿Te gusta?", en: "Hi! Come in, this is the apartment. Do you like it?" } },
  { id: "phone", emoji: "📞", title: "Making an appointment by phone", group: "Work & life", prompt: "You are a receptionist at a hair salon answering the phone. The learner wants an appointment: agree on the day and time and take their name.", opener: { es: "Salón Bonita, buenas tardes. ¿En qué le puedo ayudar?", en: "Bonita Salon, good afternoon. How can I help you?" } },
  // Just for fun
  { id: "debate", emoji: "⚔️", title: "Friendly debate", group: "Just for fun", prompt: "You love a friendly argument. Pick a light topic (cats vs dogs, beach vs mountains, tacos vs pizza), take a side and ask the learner to defend theirs.", opener: { es: "Los gatos son mejores que los perros. ¿Estás de acuerdo?", en: "Cats are better than dogs. Do you agree?" } },
  { id: "story", emoji: "📖", title: "Make up a story together", group: "Just for fun", prompt: "You and the learner invent a silly story together, one or two sentences each. Start it, then ask them what happens next.", opener: { es: "Había una vez un gato muy elegante. ¿Cómo se llama el gato?", en: "Once upon a time there was a very elegant cat. What's the cat's name?" } },
  { id: "free", emoji: "💬", title: "Free chat with Lola", group: "Just for fun", prompt: "No role this time: you are yourself. Chat about whatever the learner wants, and ask about their day and their life.", opener: { es: "¡Hola, hola! Soy Lola. ¿Cómo estás hoy?", en: "Hello, hello! I'm Lola. How are you today?" } },
];
