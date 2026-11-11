import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";

/**
 * Speech-to-text fallback for the iPhone home-screen app, where the browser's
 * built-in recognizer isn't available. Uses Groq's hosted Whisper.
 */
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const key = process.env.GROQ_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "Voice input in the home-screen app needs GROQ_API_KEY. Type your answer for now." },
      { status: 501 },
    );
  }

  const form = await req.formData();
  const audio = form.get("audio");
  if (!(audio instanceof Blob)) return NextResponse.json({ error: "No audio" }, { status: 400 });

  const out = new FormData();
  out.append("file", audio, (audio as File).name || "speech.m4a");
  out.append("model", "whisper-large-v3-turbo");
  out.append("language", "es");
  out.append("response_format", "json");

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: out,
  });
  if (!res.ok) return NextResponse.json({ error: `Transcription failed (${res.status})` }, { status: 502 });
  const data = await res.json();
  return NextResponse.json({ text: (data.text || "").trim() });
}
