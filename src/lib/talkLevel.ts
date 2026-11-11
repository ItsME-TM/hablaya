/**
 * How hard Profe Lola talks. Level 1 is for a total beginner; level 5 is close to natural speech.
 * The base level comes from overall progress; the current conversation nudges it one step up or down.
 */

export type TalkLevel = 1 | 2 | 3 | 4 | 5;

export const TALK_LEVEL_NAMES: Record<TalkLevel, string> = {
  1: "Starter",
  2: "Basic",
  3: "Getting there",
  4: "Confident",
  5: "Fluent-ish",
};

const WORD_STEPS = [60, 200, 400, 650]; // phrases learned to reach levels 2..5 (the path has ~870)

/** Base level from words the learner has got right at least once and conversations they've had. */
export function baseTalkLevel(wordsLearned: number, conversations: number): TalkLevel {
  let level = 1 + WORD_STEPS.filter((n) => wordsLearned >= n).length;
  if (conversations >= 10 && wordsLearned >= 10) level++; // lots of talking practice counts too
  return clamp(level);
}

type TurnLike = { role: "user" | "assistant"; content: string; correction?: string | null };

/**
 * Looks at the learner's last 3 answers in this conversation:
 * `mistakes` = answers Lola had to correct, `clean` = answers of 4+ words with no correction.
 */
export function recentPerformance(turns: TurnLike[]): { mistakes: number; clean: number } {
  const answers: { words: number; fixed: boolean }[] = [];
  turns.forEach((t, i) => {
    if (t.role !== "user") return;
    const reply = turns[i + 1];
    if (!reply || reply.role !== "assistant") return; // not answered yet
    answers.push({ words: t.content.trim().split(/\s+/).filter(Boolean).length, fixed: !!reply.correction });
  });
  const last = answers.slice(-3);
  return {
    mistakes: last.filter((a) => a.fixed).length,
    clean: last.filter((a) => !a.fixed && a.words >= 4).length,
  };
}

/** One step easier when struggling, one step harder when the last 3 answers were long and clean. */
export function adjustLevel(base: TalkLevel, recent: { mistakes: number; clean: number }): TalkLevel {
  if (recent.mistakes >= 2) return clamp(base - 1);
  if (recent.clean >= 3) return clamp(base + 1);
  return base;
}

/** Instructions for the AI at each level. */
export function levelRules(level: TalkLevel): string {
  switch (level) {
    case 1:
      return `The learner is a total beginner (CEFR pre-A1). Speak VERY simply:
- ONE short sentence of at most 8 words, then one very easy question. Present tense only. Only the most common words.
- Make questions easy to answer by offering two choices (e.g. "¿Café o té?").
- If the learner answers in English or seems stuck, give them the exact short Spanish phrase to say back to you.
- Be warm and encouraging; any attempt in Spanish is a win.`;
    case 2:
      return `The learner is a beginner (CEFR A1). Speak simply:
- At most 2 short sentences, then one easy question. Present tense, everyday words.
- Sometimes offer choices, sometimes ask a simple open question (¿Qué…? ¿Dónde…?).`;
    case 3:
      return `The learner is an advanced beginner (CEFR A2).
- Up to 2 sentences, then one question. Use present tense plus "ir a + infinitive" for plans and simple past for common verbs.
- Ask open questions that need a full sentence to answer.`;
    case 4:
      return `The learner is intermediate (CEFR B1).
- Up to 3 sentences, then a follow-up question. Mix present, past (pretérito and imperfecto) and future.
- Ask for reasons and opinions (¿Por qué…? ¿Qué te parece…?). Introduce a new useful word now and then.`;
    case 5:
      return `The learner is upper-intermediate (CEFR B2).
- Talk naturally, at a normal pace, up to 3-4 sentences. Use any tense, common idioms and natural connectors.
- Push them a little: unexpected twists in the scene, follow-up questions that need longer answers.`;
  }
}

function clamp(n: number): TalkLevel {
  return Math.min(5, Math.max(1, Math.round(n))) as TalkLevel;
}
