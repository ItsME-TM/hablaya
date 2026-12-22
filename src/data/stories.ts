/** Short listening/reading stories with comprehension questions between lines. */

import { MORE_STORIES } from "./storiesMore.ts";
import { NEW_STORIES } from "./storiesNew.ts";

export type StoryLine = { speaker: string; es: string; en: string };
export type StoryQuestion = { afterLine: number; prompt: string; options: string[]; answer: number };
/** `level` = the path section (1–6) the story fits; stories without one are level 1. */
export type Story = { id: string; title: string; emoji: string; level?: number; lines: StoryLine[]; questions: StoryQuestion[] };

const STARTER_STORIES: Story[] = [
  {
    id: "cafe-lola",
    title: "Lola orders a coffee",
    emoji: "☕",
    lines: [
      { speaker: "Mesero", es: "¡Buenos días! ¿Qué quiere tomar?", en: "Good morning! What would you like to drink?" },
      { speaker: "Lola", es: "Buenos días. Quiero un café, por favor.", en: "Good morning. I want a coffee, please." },
      { speaker: "Mesero", es: "¿Con leche o sin leche?", en: "With milk or without milk?" },
      { speaker: "Lola", es: "Sin leche. Y un pan dulce.", en: "Without milk. And a sweet bread." },
      { speaker: "Mesero", es: "Muy bien. Son cuarenta pesos.", en: "Very good. That's forty pesos." },
      { speaker: "Lola", es: "¿Cuarenta? ¡Qué caro! Bueno, aquí tiene.", en: "Forty? So expensive! Well, here you go." },
    ],
    questions: [
      { afterLine: 1, prompt: "What does Lola order?", options: ["A tea", "A coffee", "Water"], answer: 1 },
      { afterLine: 3, prompt: "How does she want it?", options: ["With milk", "Without milk", "With sugar"], answer: 1 },
      { afterLine: 5, prompt: "What does Lola think of the price?", options: ["Cheap", "Fair", "Expensive"], answer: 2 },
    ],
  },
  {
    id: "nueva-amiga",
    title: "A new friend",
    emoji: "🙋‍♀️",
    lines: [
      { speaker: "Sofía", es: "¡Hola! ¿Cómo te llamas?", en: "Hi! What's your name?" },
      { speaker: "Tomás", es: "Me llamo Tomás. ¿Y tú?", en: "My name is Tomás. And you?" },
      { speaker: "Sofía", es: "Soy Sofía. Mucho gusto. ¿De dónde eres?", en: "I'm Sofía. Nice to meet you. Where are you from?" },
      { speaker: "Tomás", es: "Soy de Sri Lanka, pero vivo en México.", en: "I'm from Sri Lanka, but I live in Mexico." },
      { speaker: "Sofía", es: "¡Qué interesante! ¿Hablas español?", en: "How interesting! Do you speak Spanish?" },
      { speaker: "Tomás", es: "Un poco. Estoy aprendiendo.", en: "A little. I'm learning." },
    ],
    questions: [
      { afterLine: 2, prompt: "What is the girl's name?", options: ["Sofía", "Lola", "Ana"], answer: 0 },
      { afterLine: 3, prompt: "Where does Tomás live?", options: ["Sri Lanka", "Spain", "Mexico"], answer: 2 },
      { afterLine: 5, prompt: "How much Spanish does Tomás speak?", options: ["A lot", "A little", "None"], answer: 1 },
    ],
  },
  {
    id: "museo",
    title: "Lost in the city",
    emoji: "🗺️",
    lines: [
      { speaker: "Turista", es: "Perdón, ¿dónde está el museo?", en: "Excuse me, where is the museum?" },
      { speaker: "Señora", es: "Está cerca. Todo recto y a la derecha.", en: "It's close. Straight ahead and to the right." },
      { speaker: "Turista", es: "¿A la derecha o a la izquierda?", en: "To the right or to the left?" },
      { speaker: "Señora", es: "A la derecha. Cinco minutos a pie.", en: "To the right. Five minutes on foot." },
      { speaker: "Turista", es: "¡Muchas gracias!", en: "Thank you very much!" },
      { speaker: "Señora", es: "De nada. Pero el museo está cerrado hoy.", en: "You're welcome. But the museum is closed today." },
    ],
    questions: [
      { afterLine: 1, prompt: "Is the museum far?", options: ["Yes, very far", "No, it's close", "She doesn't know"], answer: 1 },
      { afterLine: 3, prompt: "Which way should the tourist turn?", options: ["Left", "Right", "Back"], answer: 1 },
      { afterLine: 5, prompt: "What's the surprise at the end?", options: ["It's closed today", "It's free", "It moved"], answer: 0 },
    ],
  },
];

/** Every story, easiest first. Ids are saved in progress ("story:<id>"), so never rename one. */
export const STORIES: Story[] = [...STARTER_STORIES, ...MORE_STORIES, ...NEW_STORIES]
  .map((st) => ({ ...st, level: st.level ?? 1 }))
  .sort((a, b) => a.level - b.level);
