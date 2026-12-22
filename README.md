# HablaYa

Learn to **speak** Spanish out loud. HablaYa is a Next.js web app with Duolingo-style lessons, spaced-repetition review, short stories and conversations with **Profe Lola**, an AI tutor who's funny, a little mean, and sure you'll get there. You can install it on your iPhone home screen.

- 📘 **What it can do (for learners):** [docs/user-guide.md](docs/user-guide.md)
- 🛠️ **How it's built (for developers):** [docs/developer-guide.md](docs/developer-guide.md)

---

## What you need

### On your computer
| Tool | Version | Notes |
|---|---|---|
| **Node.js** | **22.18 or newer** | Next.js 15 needs 18.18+, and the tests need 22.18+. On Windows with nvm-windows: `nvm install 22` then `nvm use 22`. |
| npm | comes with Node (10+) | |
| Git | any | Only to push to GitHub. |

### Accounts (all have free tiers)
| Service | Needed for | Required? |
|---|---|---|
| [Supabase](https://supabase.com) | Database, sign-in (email link), saving progress | **Yes** |
| [OpenRouter](https://openrouter.ai/keys) | Profe Lola: Talk, AI lessons, her daily line | **Yes** (the rest of the app works without it) |
| [Groq](https://console.groq.com/keys) | Voice input inside the iPhone home-screen app | Optional |
| [Vercel](https://vercel.com) | Hosting, so you can use it on your phone | Optional |
| GitHub | Code hosting + automatic checks (CI) | Optional |

### Environment variables
Create a file called **`.env.local`** in the project folder (you can start from `.env.example`). It is never committed to Git.

| Variable | Required | Where to get it |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Supabase → Project Settings → API → `anon` public key |
| `OPENROUTER_API_KEY` | ✅ for AI features | https://openrouter.ai/keys |
| `OPENROUTER_MODEL` | optional | Model to use. Default: `openrouter/free` |
| `GROQ_API_KEY` | optional | https://console.groq.com/keys (voice in the home-screen app) |
| `GEMINI_API_KEY` | optional | https://aistudio.google.com/apikey (Talk → Live call, test; free tier) |
| `GEMINI_LIVE_MODEL` | optional | Live call model. Default: `gemini-3.1-flash-live-preview` |
| `GEMINI_LIVE_VOICE` | optional | Lola's voice on live calls. Default: `Aoede` |
| `GEMINI_CHAT_MODEL` | optional | Talk's typed chat with Lola, asked before OpenRouter when `GEMINI_API_KEY` is set. Default: `gemini-3.1-flash-lite`, then `gemini-3.5-flash`, then `gemini-2.5-flash-lite` (a model Google no longer offers to the key is skipped) |
| `GEMINI_HELP_MODEL` | optional | Live call translations and reply hints. Default: same model list as Talk, starting with `gemini-3.1-flash-lite` (falls back to Groq `llama-3.1-8b-instant` with `GROQ_API_KEY`; `GROQ_HELP_MODEL` overrides) |
| `NEXT_PUBLIC_SITE_URL` | for deploys | Your public URL, e.g. `https://your-app.vercel.app` (defaults to `http://localhost:3000`) |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | optional (reminders) | See **Practice reminders** below |
| `VAPID_PRIVATE_KEY` | optional (reminders) | See **Practice reminders** below. Secret: never share it |
| `VAPID_SUBJECT` | optional (reminders) | `mailto:` + an email address push services can contact |
| `SUPABASE_SERVICE_ROLE_KEY` | optional (reminders, daily job) | Supabase → Project Settings → API → `service_role` key. Secret: server only |
| `REMINDER_CRON_SECRET` | optional (reminders) | Any long random string; the same value goes into the GitHub secret |
| `ADAPTIVE_CRON_SECRET` | optional (daily job) | Any long random string for the daily learning job; the same value goes into the GitHub secret. Falls back to `REMINDER_CRON_SECRET` |
| `ADMIN_EMAILS` | optional (run log) | Your sign-in email (comma separated for more). These accounts can open **Automation runs** at `/admin/runs` |

---

## Setup (first time)

### 1. Get the code and install
```bash
cd hablaya
node -v          # must be v22.18 or newer
npm install
```

### 2. Set up Supabase
1. Create a free project at https://supabase.com.
2. Open **SQL Editor** and run these thirteen files **in order** (paste each file's contents, then click **Run**):
   | File | What it adds |
   |---|---|
   | `supabase/migrations/0001_init.sql` | Tables for words, attempts, lessons, conversations; security rules; auto-created profiles |
   | `supabase/migrations/0002_progress.sql` | XP, streaks, hearts, badges, lesson path progress, settings |
   | `supabase/migrations/0003_atomic.sql` | Safe saving functions. **The app can't save answers without this.** |
   | `supabase/migrations/0004_gems_leagues.sql` | Gems + shop, weekly leagues, legendary lessons, double-XP boost. Without it those features stay hidden. |
   | `supabase/migrations/0005_engagement.sql` | Quest chests, streak repair and goals, monthly challenge, friends, reminders, onboarding, faster Home. Needs 0004 first. |
   | `supabase/migrations/0006_avatars.sql` | Learner avatars and the Wardrobe (costumes bought with gems), avatars in Leagues and Friends. Needs 0004 and 0005 first. |
   | `supabase/migrations/0007_avatar_more.sql` | Face builder (face shape, eyes, eyebrows, nose, mouth, cheeks, facial hair), more hairstyles and 26 pets incl. the Phoenix. Needs 0006 first. |
   | `supabase/migrations/0008_avatar_effects.sql` | Avatar effects: light rays, sparkles, hearts, snow, fire, thunder, orbiting stars, rainbow, cosmic swirl, gem rain and more. Needs 0007 first. |
   | `supabase/migrations/0009_heroes.sql` | 3D heroes replace pets: refunds every pet bought with gems, removes pets, adds the hero catalog. Needs 0008 first. |
   | `supabase/migrations/0010_hero_gear.sql` | The 3D hero is the avatar: refunds every paid 2D piece (face, hair, outfit, hat...), removes the 2D slots, adds hand gear, colour themes and hat / cape switches. Needs 0009 first. |
   | `supabase/migrations/0011_more_heroes_creatures.sql` | Expands the 3D wardrobe: adds Skeleton Rogue / Squire, Mecha Bot, Phoenix, Griffin, Kitsune, Unicorn, Spirit Stag, Crimson Dragon, Dino Rex, Red Fox, back wings/packs (`back` slot), extra hand gear, and more colour themes. Needs 0010 first. |
   | `supabase/migrations/0015_public_profiles.sql` | Rank board of every learner and a public profile page for each (models, purchases, badges). Shows game details only, never emails. Needs 0011 first (0012 to 0014 are optional, see below). |
   | `supabase/migrations/0016_hide_profile_and_duels.sql` | Lets a learner hide their profile from the rank board and other players, and adds friend duels. Needs 0015 first. |

   All thirteen are safe to run again if you're not sure whether you already did.
3. **Authentication → URL Configuration**
   - **Site URL:** `http://localhost:3000` (change it to your Vercel URL later)
   - **Redirect URLs:** add `http://localhost:3000/auth/callback` (and later `https://YOUR-APP.vercel.app/auth/callback`)
4. *(Optional)* **Authentication → Sign In / Providers:** after you sign in for the first time, turn off **Allow new users to sign up** so only you can use it.

### 3. Add your keys
Create `.env.local` with the variables above.

### 4. Check everything
```bash
npm run check    # typecheck + lint + tests
```
You should see no type errors, no lint problems, and all tests passing.

### 5. Run it
```bash
npm run dev
```
Open http://localhost:3000, enter your email, and click the sign-in link you receive.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the app locally at http://localhost:3000 |
| `npm run build` | Production build (also type-checks) |
| `npm start` | Run the production build |
| `npm run typecheck` | TypeScript check only |
| `npm run lint` | ESLint (React hooks rules, Next.js rules) |
| `npm test` | Unit tests (Node's built-in test runner) |
| `npm run check` | typecheck + lint + tests: run this before pushing |

---

## Deploy to Vercel (to use it on your phone)

1. Push the code to a GitHub repo.
2. Import it at https://vercel.com/new.
3. Add the same environment variables, with `NEXT_PUBLIC_SITE_URL` set to your Vercel URL.
4. In Supabase (Authentication → URL Configuration), set the **Site URL** to your Vercel URL and add `https://YOUR-APP.vercel.app/auth/callback` to **Redirect URLs**.

Every push also runs **GitHub Actions CI** (`.github/workflows/ci.yml`): typecheck, lint, tests and a build.

## Practice reminders (optional)

A daily push notification at the hour each learner picks in Settings, skipped on days they already practised.
On iPhone it works in the **home-screen app** (iOS 16.4 or later), not in a Safari tab.

1. Make the keys once: `npx web-push generate-vapid-keys`. Put the public key in `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and
   the private key in `VAPID_PRIVATE_KEY`. Set `VAPID_SUBJECT` to `mailto:you@example.com`.
2. Add `SUPABASE_SERVICE_ROLE_KEY` (the sender reads every learner's reminder hour) and a long random
   `REMINDER_CRON_SECRET`. Add all five to Vercel's environment variables and redeploy.
3. In GitHub → Settings → Secrets and variables → Actions, add `APP_URL` (your Vercel URL) and
   `REMINDER_CRON_SECRET` (same value). `.github/workflows/reminders.yml` then runs every hour; you can also run
   it by hand from the Actions tab to test.

Without these, Settings just says reminders aren't set up, and everything else works.

## Daily learning job (optional)

Once a day, the app looks back at each learner's day and adapts:

- **Progress record:** one row per learner per day in `learner_daily` (XP, lessons, answers, new words, words
  learned and due, Talk chats, turns and corrections, calls and call minutes).
- **Mistakes into Review:** Talk corrections (saved in `learning_mistakes`) and what the learner said on calls
  (saved in `call_logs` when a call ends) become up to 6 short Review cards a day, due right away. Words they
  already had come up again.
- **Lola adapts:** the last 7 days of Talk set her level (one step easier at 50% or more corrections, one harder
  at 15% or less, once there are 6+ answers), and `learner_focus` keeps the words Talk, calls and AI lessons work
  in, plus words Lola can use freely and recent scenes.
- **Tables stay small:** daily records older than 120 days roll into `learner_monthly`; raw answers and practice
  sessions older than 180 days are removed; used mistakes go after 30 days; call text is trimmed after 30 days
  and call rows after a year; the text of Talk chats untouched for 180 days is cleared (the row stays, it counts
  toward the level). Review words (`user_words`), streak days and lesson stars are never touched. Each run only
  reads that day's rows and the mistakes and calls not used yet.

Setup:

1. Run `supabase/migrations/0012_adaptive_daily.sql` in the Supabase SQL Editor.
2. In Vercel, add `SUPABASE_SERVICE_ROLE_KEY` (if it isn't there yet) and a long random `ADAPTIVE_CRON_SECRET`,
   then redeploy. `GEMINI_API_KEY` (or `OPENROUTER_API_KEY`) makes the Review cards.
3. In GitHub → Settings → Secrets and variables → Actions, add `APP_URL` (your Vercel URL) and
   `ADAPTIVE_CRON_SECRET` (same value). `.github/workflows/adaptive-daily.yml` runs every day at 00:20 UTC
   (05:50 in Sri Lanka). If GitHub skips a day, the next run catches up on up to 7 days. You can also run it
   by hand from the Actions tab, for every day not done yet or for one day.

Until migration 0012 is run, Talk and calls work exactly as before and just don't save mistakes or calls.

## Spanish news (optional)

Every day at **7:00 AM and 9:00 PM Sri Lanka time**, the app reads free news feeds (BBC Mundo, DW Español,
El País, BBC News, BBC Science and Tech, NPR, The Guardian), has the AI pick 3 interesting, different stories and
retell each one in simple Spanish, saves them in `news_items` and sends the 3 headlines as a phone notification.
Tapping it opens `/news`, which shows each story with its short summary and a link to the original. News older
than 30 days is deleted. Stories sent in the last 3 days aren't picked again.

- **Who gets it:** the devices of the `ADMIN_EMAILS` accounts that turned on notifications in Settings (on
  iPhone, in the home-screen app). Learners can read `/news` but get no news notification.
- **AI:** Gemini's free model first (`GEMINI_API_KEY`), OpenRouter's free models as the backup. If neither gives
  3 usable stories, nothing is sent and the run shows the error.
- **Timer:** Supabase's own timers (pg_cron), not GitHub, because GitHub's scheduled runs can come hours late.
  They call `/api/news/run` with a random token that only the database and the server can read, so there's no
  secret to copy.

Setup: run `supabase/migrations/0014_news_digest.sql` in the Supabase SQL Editor. It uses the keys already needed
for reminders (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `SUPABASE_SERVICE_ROLE_KEY`).
Optional: `NEWS_FEEDS` (comma separated `Name|https://feed-url` pairs) replaces the feed list, and
`NEWS_TIME_ZONE` (default `Asia/Colombo`) sets which day and edition a run belongs to. If the site's address
changes, run `update public.news_settings set app_url = 'https://new-address' where id = 1;`.

**Run now** on `/admin/runs` makes and sends a fresh set straight away; the 7 AM and 9 PM ones still come.

## Automation runs (admin)

`/admin/runs` shows how each automated job went: the daily learning job, the practice reminders and the Spanish news. Every call
of a job's route is logged in `job_runs` (made by migration 0012): when it ran, ok or failed, how long it took,
what it did (learners done, cards added, reminders sent, rows cleaned) and the error message. It also shows:

- **Each job's state:** working, failing (the last call failed or was cut off by the time limit), late (no call
  for longer than its schedule, so GitHub skipped it or its secrets are missing) or never run.
- **Wrong secret:** a call whose secret doesn't match is logged as "rejected" (at most once every 10 minutes).
- **Setup:** which Vercel settings are present (never their values).
- **Days:** the daily learning job's last 14 days, with learners and cards.
- **GitHub log:** each call links to its GitHub Actions run.
- **Run now:** a button on each job runs it straight away from the page, with the server's own secret (it never
  reaches the browser). Each call shows its HTTP status, how long it took and the job's full answer, and is
  logged like a scheduled run (marked "Run now"). The daily job takes an optional day.
- **HTTP status and full answer:** every logged call shows its HTTP status (needs migration
  `0013_job_runs_http_status.sql`) and, under Full answer, everything the job sent back.

To open it, add `ADMIN_EMAILS` (your sign-in email) in Vercel and redeploy. Admins see an **Admin** button at the top of
Home and an **Automation runs** link at the bottom of Settings; for anyone else the page doesn't exist. It needs `SUPABASE_SERVICE_ROLE_KEY`.
Run-log rows older than 90 days are removed by the daily job's cleanup. Times show in Sri Lanka time; set
`ADMIN_TIME_ZONE` (for example `Europe/Madrid`) to change it.

## Install on iPhone

Open your Vercel URL in **Safari** → Share → **Add to Home Screen**.

- In **Safari**, voice input uses the browser's built-in speech recognition.
- In the **home-screen app**, iOS doesn't allow that, so the app records your voice and sends it to Groq Whisper. This needs `GROQ_API_KEY`. Without it you can still type your answers.

## Free AI limits

OpenRouter's free models allow **20 requests per minute and 50 per day** (1,000/day after a one-time 10-credit purchase). Lessons, review, stories and the placement test use **no AI**. These do:

| Feature | AI calls |
|---|---|
| Talk with Profe Lola | 1 per reply |
| Make a lesson with Lola | 1 per lesson |
| Lola's line of the day (Home) | 1 per day (saved) |

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `SyntaxError: Unexpected token '??='` on `npm run dev` | Your Node is too old. Run `node -v`; switch to 22 (`nvm use 22`). |
| Answers show "Couldn't save this one" | Run `supabase/migrations/0003_atomic.sql` (and `0002`) in Supabase. |
| Home shows zeros / XP and hearts don't change | Same: run migrations `0002` and `0003`. |
| The sign-in link opens the wrong site or fails | Check Supabase **Site URL** and **Redirect URLs** (step 2.3). |
| "The free AI quota is used up" | You hit OpenRouter's daily limit. Lessons, review and stories still work. |
| In the home-screen app, the mic says it "needs GROQ_API_KEY" | Add `GROQ_API_KEY`, or use the app in Safari, or type. |
| No microphone button at all | That browser doesn't support voice input. Type instead, or use Chrome/Safari. |
| Changes don't appear on the deployed app | The service worker caches files. Close and reopen the app, or bump `CACHE` in `public/sw.js`. |

## Moving the project to another computer

- **Don't copy** `node_modules/` or `.next/`. Run `npm install` on the new machine (Node 22.18+).
- **Do keep** `package-lock.json`. CI's `npm ci` needs it.
- **`.env.local` is not in Git.** Copy it over by hand, or create it again.
- **`agent/` is not in Git** (it's in `.gitignore`). It holds working notes for the AI assistant. Copy it by hand if you want to keep them.

## Project layout (short)

```
src/app/            Pages (Home, Learn, Review, Talk, Stories, Words, Settings) and API routes
src/components/     Drill (lesson runner), exercises/, Lola avatar, forms, skeletons
src/lib/            Scoring, spaced repetition, XP/streak/hearts rules, exercises, speech, AI, Supabase
src/data/           Starter lessons, units, conversation scenarios, Lola's persona, stories
supabase/migrations Database schema, security rules and functions (run in order)
tests/              Unit tests
docs/               User guide and developer guide
```
The full structure and how everything fits together is in the [developer guide](docs/developer-guide.md).

## 3D heroes

The avatar is a 3D hero or creature (three.js) shown in the wardrobe and on Profile. Free CC0 models (KayKit Adventurers / Skeletons / Dungeon / Halloween, Quaternius Animals / Dinosaurs / Mechs / RPG items, and Grab3D CC0 creatures) live in `public/models/`:

- `heroes/`: the 19 heroes and creatures plus the shared animation files (see [`heroes/README.txt`](public/models/heroes/README.txt)).
- `gear/`: hand-held pieces (swords, shields, staffs, books, potions, lanterns, scythes...) and back pieces (quiver, backpack, halo, angel/dragon/phoenix wings).
- `portraits/`: a pre-rendered picture of each hero for small avatars in lists (header, leagues, friends).

Customization (`src/components/heroDressing.ts`): right-hand and left-hand gear, back wings & packs, colour themes (a small shader that recolours the colourful parts, including an animated rainbow), and hat / cape on or off. Effects, frames and backgrounds stay. Gear files and themes are listed in `src/data/heroes.ts`.

