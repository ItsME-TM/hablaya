"use client";
import { useState } from "react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** True while the form shakes after a failed try; cleared when the shake ends so the next failure shakes again. */
  const [shaking, setShaking] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    // The Supabase client is loaded only when the form is sent, so the sign-in page itself opens faster.
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    // Temporary: password sign-in skips the magic-link email (Supabase's built-in mailer is rate-limited).
    if (password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message);
        setShaking(true);
      } else window.location.assign("/");
      return;
    }
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setError(error.message);
      setShaking(true);
    } else setSent(true);
  }

  return (
    <div className="flex min-h-[80vh] flex-col justify-center">
      <p className="text-5xl">🗣️</p>
      <h1 className="mt-4 text-4xl font-bold">HablaYa</h1>
      <p className="mt-2 text-muted">Speak Spanish out loud, one phrase at a time.</p>

      {sent ? (
        <div className="card anim-text-reveal mt-8 p-5">
          <p className="font-semibold">Check your email ✉️</p>
          <p className="mt-1 text-sm text-muted">Open the sign-in link on this device.</p>
        </div>
      ) : (
        <form
          onSubmit={send}
          onAnimationEnd={(e) => e.target === e.currentTarget && setShaking(false)}
          className={`mt-8 flex flex-col gap-3 ${shaking ? "anim-error-shake" : ""}`}
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={`rounded-2xl border bg-card px-4 py-3.5 outline-none transition-colors focus:border-terra ${error ? "border-terra" : "border-line"}`}
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (optional)"
            autoComplete="current-password"
            className={`rounded-2xl border bg-card px-4 py-3.5 outline-none transition-colors focus:border-terra ${error ? "border-terra" : "border-line"}`}
          />
          <button className="rounded-2xl bg-terra py-3.5 font-semibold text-white">
            {password ? "Sign in" : "Email me a sign-in link"}
          </button>
          {error && <p className="anim-swap-in text-sm text-terra">{error}</p>}
        </form>
      )}
    </div>
  );
}
