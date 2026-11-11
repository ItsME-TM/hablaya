/** Profe Lola's canned lines: instant, free (no AI call). */

export type Mood = "happy" | "proud" | "shocked" | "smug" | "annoyed" | "sad" | "thinking";
export type Sass = "mild" | "spicy";

const LINES: Record<"correct" | "close" | "wrong" | "done" | "perfect" | "noHearts", Record<Sass, string[]>> = {
  correct: {
    mild: ["¡Muy bien! Nice one.", "Look at you go!", "¡Eso es! Perfect.", "Beautiful. I'm proud."],
    spicy: [
      "Okay… who helped you?",
      "Wow. I had a speech ready for when you failed.",
      "Correct. Don't let it go to your head.",
      "Fine, that was good. I'll allow it.",
      "Suspiciously good. I'm watching you.",
    ],
  },
  close: {
    mild: ["So close! One more go.", "Almost there!", "Nearly — listen again."],
    spicy: [
      "Close. Like, 'parking a car on the curb' close.",
      "Almost! My abuela would say 'casi' with a look.",
      "You were THIS close. I'm holding my fingers very close together.",
    ],
  },
  wrong: {
    mild: ["Not quite, but you'll get it.", "Oops! Try it again.", "Mistakes are how we learn."],
    spicy: [
      "That was… a choice. Again!",
      "I felt that in my soul. Try again, you've got this.",
      "No. But I believe in you. Annoyingly.",
      "Bold answer. Wrong, but bold. Again!",
    ],
  },
  done: {
    mild: ["Lesson done! Great work today.", "¡Excelente! See you tomorrow."],
    spicy: ["Done! I barely cried at all.", "You finished. I'm telling everyone.", "Not bad. Same time tomorrow — no excuses."],
  },
  perfect: {
    mild: ["Perfect lesson! ¡Increíble!", "Not a single mistake. Wow!"],
    spicy: ["Zero mistakes?! Who ARE you?", "Perfect. I have nothing mean to say. I hate it."],
  },
  noHearts: {
    mild: ["Out of hearts. Take a breather or do a quick review.", "Hearts are empty. Review earns one back!"],
    spicy: ["Out of hearts. Go review, and think about what you did.", "No hearts left. Even I need a break from your mistakes."],
  },
};

export function quip(kind: keyof typeof LINES, sass: Sass = "spicy"): string {
  const list = LINES[kind][sass];
  return list[Math.floor(Math.random() * list.length)];
}

export function moodFor(score: number, pass: number): Mood {
  if (score >= 95) return "shocked";
  if (score >= pass) return "proud";
  if (score >= 50) return "annoyed";
  return "sad";
}
