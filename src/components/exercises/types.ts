export type AnswerMode = "speak" | "type" | "choose" | "tiles" | "listen";

/** Every exercise reports an answer the same way; the Drill scores, saves and shows feedback. */
export type AnswerFn = (transcript: string, how: AnswerMode, opts?: { exact?: boolean }) => void;
