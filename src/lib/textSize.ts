/**
 * Text size, saved on this device only (each screen is different). Applied as data-text on <html>: globals.css makes
 * the root font bigger, and the whole layout is sized from it, so spacing and buttons grow too.
 */
export type TextSize = "normal" | "large" | "largest";

export const TEXT_SIZES: { value: TextSize; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "large", label: "Large" },
  { value: "largest", label: "Largest" },
];

const KEY = "hablaya-text";

/** Runs in <head> before the page paints, so the page never jumps from normal to large. */
export const TEXT_SIZE_INIT_SCRIPT = `try{var s=localStorage.getItem("${KEY}");if(s==="large"||s==="largest")document.documentElement.dataset.text=s}catch(e){}`;

export function getTextSize(): TextSize {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === "large" || saved === "largest" ? saved : "normal";
  } catch {
    return "normal";
  }
}

export function setTextSize(size: TextSize) {
  try {
    if (size === "normal") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, size);
  } catch {}
  if (size === "normal") delete document.documentElement.dataset.text;
  else document.documentElement.dataset.text = size;
}
