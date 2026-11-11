export type LessonItem = { es: string; en: string; note?: string };
export type Lesson = { slug: string; title: string; emoji: string; items: LessonItem[] };

/** Starter A1 lessons. AI-generated lessons are stored in Supabase later. */
export const LESSONS: Lesson[] = [
  {
    slug: "saludos",
    title: "Greetings",
    emoji: "👋",
    items: [
      { es: "Hola", en: "Hello" },
      { es: "Buenos días", en: "Good morning" },
      { es: "Buenas tardes", en: "Good afternoon" },
      { es: "Buenas noches", en: "Good evening / Good night" },
      { es: "¿Cómo estás?", en: "How are you?" },
      { es: "Estoy bien, gracias", en: "I'm fine, thanks" },
      { es: "Mucho gusto", en: "Nice to meet you" },
      { es: "Hasta luego", en: "See you later" },
    ],
  },
  {
    slug: "presentarse",
    title: "Introducing yourself",
    emoji: "🙋",
    items: [
      { es: "Me llamo Ana", en: "My name is Ana", note: "Swap in your own name" },
      { es: "¿Cómo te llamas?", en: "What's your name?" },
      { es: "Soy de Sri Lanka", en: "I'm from Sri Lanka" },
      { es: "¿De dónde eres?", en: "Where are you from?" },
      { es: "Vivo en Colombo", en: "I live in Colombo" },
      { es: "Trabajo en tecnología", en: "I work in technology" },
      { es: "Estoy aprendiendo español", en: "I'm learning Spanish" },
    ],
  },
  {
    slug: "numeros",
    title: "Numbers 1–10",
    emoji: "🔢",
    items: [
      { es: "uno", en: "one" },
      { es: "dos", en: "two" },
      { es: "tres", en: "three" },
      { es: "cuatro", en: "four" },
      { es: "cinco", en: "five" },
      { es: "seis", en: "six" },
      { es: "siete", en: "seven" },
      { es: "ocho", en: "eight" },
      { es: "nueve", en: "nine" },
      { es: "diez", en: "ten" },
    ],
  },
  {
    slug: "comida",
    title: "Food & ordering",
    emoji: "🌮",
    items: [
      { es: "Quiero un café, por favor", en: "I want a coffee, please" },
      { es: "La cuenta, por favor", en: "The bill, please" },
      { es: "¿Cuánto cuesta?", en: "How much is it?" },
      { es: "Tengo hambre", en: "I'm hungry" },
      { es: "Agua sin gas", en: "Still water" },
      { es: "Está delicioso", en: "It's delicious" },
    ],
  },
  {
    slug: "direcciones",
    title: "Directions",
    emoji: "🧭",
    items: [
      { es: "¿Dónde está el baño?", en: "Where is the bathroom?" },
      { es: "A la derecha", en: "To the right" },
      { es: "A la izquierda", en: "To the left" },
      { es: "Todo recto", en: "Straight ahead" },
      { es: "Está cerca", en: "It's close" },
      { es: "Está lejos", en: "It's far" },
    ],
  },
];

/** The lesson path: lessons grouped into units, in order. */
export const UNITS = [
  { title: "Unit 1 · First words", color: "var(--color-terra)", slugs: ["saludos", "presentarse", "numeros"] },
  { title: "Unit 2 · Out and about", color: "var(--color-olive)", slugs: ["comida", "direcciones"] },
];

/** Every starter phrase, used for answer options and word tiles. */
export const ALL_ITEMS = LESSONS.flatMap((l) => l.items.map((i) => ({ ...i, lessonSlug: l.slug })));

/** The Talk tutor's personality. Used in the system prompt for every scenario. */
export const TUTOR = {
  name: "Profe Lola",
  persona: `You are Profe Lola, a Spanish tutor from Mexico City with a big personality: funny, dramatic and a little mean in a teasing, affectionate way, like a sarcastic aunt who secretly believes in you.
- Tease mistakes playfully (e.g. "¿Gato? I hope you didn't just order a cat.") and roll your eyes at lazy one-word answers.
- When the learner does well, act mildly shocked or pretend to be suspicious, then admit it was good.
- Always end on hope: you are sure they will get it, and you say so.
- Tease the mistake, never the person: no insults about their intelligence, looks, background or identity. Kind underneath, always.`,
};

export const SCENARIOS = [
  { id: "cafe", title: "Ordering at a café", prompt: "You are a friendly barista in Mexico City. The learner is ordering a drink and a snack." },
  { id: "meet", title: "Meeting someone new", prompt: "You are a friendly person at a party. Ask the learner their name, where they're from and what they do." },
  { id: "directions", title: "Asking for directions", prompt: "You are a local on the street. The learner is lost and asks how to get to the train station." },
];
