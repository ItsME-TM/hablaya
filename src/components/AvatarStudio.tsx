"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import {
  RARITY_INFO,
  SLOT_GROUPS,
  canWear,
  itemsForSlot,
  lockedPieces,
  randomLook,
  sameLook,
  sortForShelf,
  wearableLook,
  type AvatarLook,
  type AvatarSlot,
  type CosmeticItem,
} from "@/lib/avatar";
import { badgeById } from "@/lib/badges";
import { callRewardRpc } from "@/lib/rewardRpc";
import { sfx } from "@/lib/sfx";
import { haptic } from "@/lib/haptics";
import { Avatar, type AvatarHighlight } from "@/components/Avatar";
import { AvatarEffect } from "@/components/AvatarEffect";
import { HeroStage } from "@/components/HeroStage";
import { HeroThumb } from "@/components/HeroThumb";
import type { HeroCapabilities } from "@/components/heroDressing";
import { availableHeroes } from "@/lib/heroFiles";
import { GEAR, HEROES_WITHOUT_GEAR, TINTS, heroModel, prefetchHero } from "@/data/heroes";
import { heroShowcase } from "@/data/heroShowcase";
import { Sheet } from "@/components/Sheet";

type Status = { ok: boolean; text: string } | null;

/** "Surprise me" flicks through this many random looks (one every SPIN_STEP_MS) before it settles. */
const SPIN_STEPS = 9;
const SPIN_STEP_MS = 85;
/** Sparkles that fly out of the preview when a piece goes on. */
const SPARKLE_COUNT = 10;
const SPARKLE_COLORS = ["var(--color-saffron)", "var(--color-terra)", "var(--color-sky)", "var(--color-lavender)", "var(--color-olive)"];
const CONFETTI_COUNT = 36;
/** How long the gem counter takes to roll to a new balance. */
const GEM_ROLL_MS = 600;
/** The stage's effect box: h-60 / w-60 = 240 px. */
const STAGE_SIZE = 240;
/** Card pictures for the hat / cape on-off pieces. */
const PART_EMOJI: Record<string, string> = { headgear_on: "🎩", headgear_off: "🙂", cape_on: "🧣", cape_off: "🙂" };
/** Slots that only apply to KayKit humanoid rigs with hand/chest/hat/cape parts. */
const GEAR_SLOTS = new Set<AvatarSlot>(["gearRight", "gearLeft", "back", "headgear", "cape"]);

/** Counts smoothly from the last shown value to `value` (gems going down after a buy). */
function useRollingNumber(value: number): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const begin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / GEM_ROLL_MS);
      setShown(Math.round(begin + (value - begin) * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return shown;
}

/**
 * The wardrobe: the 3D hero on a glowing stage (drag to turn, tap to cheer), dressed live in the draft look,
 * tab groups (Hero / Gear / Style / Fun) with one tab per slot, and a shelf of pieces. Tapping a piece tries it on
 * (even ones not owned yet) with sparkles; locked pieces can be bought right there. Saving checks ownership in the database.
 */
export function AvatarStudio({
  gems: startGems,
  savedLook: startLook,
  owned: startOwned,
  badges: badgeList,
}: {
  gems: number;
  savedLook: AvatarLook;
  owned: string[];
  badges: string[];
}) {
  const router = useRouter();
  const badges = useMemo(() => new Set(badgeList), [badgeList]);
  const [gems, setGems] = useState(startGems);
  const shownGems = useRollingNumber(gems);
  const [owned, setOwned] = useState(() => new Set(startOwned));
  const [saved, setSaved] = useState(startLook);
  const [draft, setDraft] = useState(startLook);
  const [groupId, setGroupId] = useState(SLOT_GROUPS[0].id);
  const [slot, setSlot] = useState<AvatarSlot>(SLOT_GROUPS[0].tabs[0].slot);
  const [highlight, setHighlight] = useState<AvatarHighlight | undefined>(undefined);
  const [spinning, setSpinning] = useState(false);
  const [buying, setBuying] = useState<CosmeticItem | null>(null);
  const [justBought, setJustBought] = useState<CosmeticItem | null>(null);
  const [nudge, setNudge] = useState<string | null>(null); // card that wiggles ("you can't wear this yet")
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const changeCount = useRef(0);
  /** Heroes whose model file is on the server (null while checking). */
  const [heroFiles, setHeroFiles] = useState<Set<string> | null>(null);
  const [cheerKey, setCheerKey] = useState(0);
  /** Bumped to (re)play a just-bought hero's showcase in the "It's yours!" sheet. */
  const [showKey, setShowKey] = useState(0);
  /** Plays the tried-on hero's show on the main stage, so it can be watched before buying. */
  const [previewKey, setPreviewKey] = useState(0);
  const [capabilities, setCapabilities] = useState<HeroCapabilities | null>(null);
  const noGear = HEROES_WITHOUT_GEAR.has(draft.hero);

  useEffect(() => {
    setCapabilities(null);
  }, [draft.hero]);

  useEffect(() => {
    let active = true;
    availableHeroes().then((ids) => {
      if (active) setHeroFiles(ids);
    });
    return () => {
      active = false;
    };
  }, []);

  /** A hero is "coming soon" until its model file has been added. */
  const heroMissing = (item: CosmeticItem) => item.slot === "hero" && heroFiles !== null && !heroFiles.has(item.id);
  const spinTimer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  // Leaving the page mid-spin stops the slot machine.
  useEffect(() => () => clearInterval(spinTimer.current), []);

  const locked = lockedPieces(draft, owned, badges);
  const changed = !sameLook(draft, saved);
  const shelf = sortForShelf(itemsForSlot(slot));

  /** Marks a slot as just changed: its layer pops in and sparkles fly. */
  function flash(changedSlot: AvatarSlot) {
    changeCount.current += 1;
    setHighlight({ slot: changedSlot, key: changeCount.current });
  }

  async function save(look: AvatarLook) {
    setBusy(true);
    const result = await callRewardRpc("save_avatar", { p_look: look });
    setBusy(false);
    setStatus({ ok: result.ok, text: result.message });
    if (!result.ok) {
      sfx.wrong();
      return;
    }
    setSaved(look);
    sfx.complete();
    router.refresh(); // Home, Profile and Leagues show the new look
  }

  function tryOn(item: CosmeticItem) {
    if (spinning) return;
    setStatus(null);
    if (draft[item.slot] === item.id) {
      flash(item.slot); // tapping the piece you're wearing gives it a little bounce
      return;
    }
    if (heroMissing(item)) {
      setNudge(item.id);
      setTimeout(() => setNudge(null), 700);
      setStatus({ ok: false, text: `${item.title} is coming soon.` });
      return;
    }
    sfx.tap();
    if (!canWear(item, owned, badges)) {
      setNudge(item.id);
      setTimeout(() => setNudge(null), 700);
    }
    setDraft((look) => ({ ...look, [item.slot]: item.id }));
    flash(item.slot);
    if (item.slot === "gearRight" || item.slot === "gearLeft" || item.slot === "back") setCheerKey((key) => key + 1); // show off the new gear
  }

  async function buy(item: CosmeticItem) {
    setBusy(true);
    const result = await callRewardRpc("buy_cosmetic", { p_item: item.id });
    setBusy(false);
    if (typeof result.gems === "number") setGems(result.gems);
    if (!result.ok) {
      sfx.wrong();
      setStatus({ ok: false, text: result.message });
      setBuying(null);
      return;
    }
    const nowOwned = new Set(owned).add(item.id);
    setOwned(nowOwned);
    setJustBought(item);
    sfx.fanfare();
    haptic("badge");
    // Wear it straight away; save too when nothing else in the look is still locked.
    const look = { ...draft, [item.slot]: item.id };
    setDraft(look);
    flash(item.slot);
    if (item.slot === "hero") setShowKey((key) => key + 1); // its own performance plays in the sheet
    if (lockedPieces(look, nowOwned, badges).length === 0) await save(look);
  }

  /** The showcase to play in the sheet: only for a hero just bought whose 3D model is on the server. */
  const boughtShow = justBought?.slot === "hero" && !heroMissing(justBought) ? heroShowcase(justBought.id) : undefined;

  const closeSheet = useCallback(() => {
    setBuying(null);
    setJustBought(null);
  }, []);

  /** Slot machine: flick through random looks, then land on one (all pieces the learner may wear). */
  function surprise() {
    if (spinning) return;
    setSpinning(true);
    setStatus(null);
    let step = 0;
    spinTimer.current = setInterval(() => {
      step += 1;
      // The hero stays: Surprise me mixes gear, colours and the rest.
      setDraft((look) => ({ ...randomLook(owned, badges), hero: look.hero }));
      sfx.tap();
      if (step < SPIN_STEPS) return;
      clearInterval(spinTimer.current);
      setSpinning(false);
      flash("tint");
      sfx.correct(3);
    }, SPIN_STEP_MS);
  }

  function chooseGroup(id: string) {
    const next = SLOT_GROUPS.find((g) => g.id === id);
    if (!next) return;
    sfx.tap();
    setGroupId(id);
    setSlot(next.tabs[0].slot);
  }

  const sparkles = useMemo(
    () =>
      Array.from({ length: SPARKLE_COUNT }, (_, i) => ({
        angle: (360 / SPARKLE_COUNT) * i + Math.random() * 20,
        distance: 90 + Math.random() * 40,
        color: SPARKLE_COLORS[i % SPARKLE_COLORS.length],
        size: 6 + Math.round(Math.random() * 6),
      })),
    // New sparkles each time a piece goes on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [highlight?.key],
  );

  const confetti = useMemo(
    () =>
      Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.6,
        color: SPARKLE_COLORS[i % SPARKLE_COLORS.length],
      })),
    // New confetti for each purchase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [justBought?.id],
  );

  return (
    <div className="mt-4 min-w-0 md:grid md:grid-cols-[19rem_minmax(0,1fr)] md:items-start md:gap-6">
      {/* Preview + actions: sticky on wide screens so it stays in view while browsing the shelf. */}
      <section className="card anim-pop flex min-w-0 flex-col items-center overflow-hidden p-5 md:sticky md:top-4">
        <div className="flex w-full items-center justify-between gap-2">
          <p key={gems} className="gem-bump rounded-full bg-lavender/15 px-3 py-1 font-bold tabular-nums text-lavender">
            💎 {shownGems}
          </p>
          <button
            onClick={surprise}
            disabled={spinning}
            className="btn-3d rounded-full border border-line bg-card px-3 py-1 text-sm font-semibold disabled:opacity-60"
          >
            <span key={spinning ? "rolling" : "still"} className={spinning ? "dice-roll" : "inline-block"}>
              🎲
            </span>{" "}
            Surprise me
          </button>
        </div>

        {/* The stage: the look's effect (light rays, fire, snow, ...) behind and in front of the avatar, plus sparkles. */}
        <div className="relative mt-3 flex h-60 w-full items-center justify-center">
          <span key={`fx-${draft.effect}`} className="absolute left-1/2 top-0 h-60 w-60 -translate-x-1/2">
            <AvatarEffect effect={draft.effect} size={STAGE_SIZE} layer="back" />
          </span>
          {highlight &&
            sparkles.map((s, i) => (
              <span
                key={`${highlight.key}-${i}`}
                aria-hidden
                className="sparkle-out pointer-events-none absolute left-1/2 top-1/2 rounded-full"
                style={
                  {
                    width: s.size,
                    height: s.size,
                    marginLeft: -s.size / 2,
                    marginTop: -s.size / 2,
                    background: s.color,
                    "--a": `${s.angle}deg`,
                    "--d": `${s.distance}px`,
                  } as CSSProperties
                }
              />
            ))}
          <div key={draft.hero} className="anim-pop relative w-full">
            <HeroStage
              heroId={draft.hero}
              height={STAGE_SIZE}
              cheerKey={cheerKey}
              showKey={previewKey}
              onCapabilities={setCapabilities}
              dress={{ gearRight: draft.gearRight, gearLeft: draft.gearLeft, back: draft.back, tint: draft.tint, headgear: draft.headgear, cape: draft.cape }}
              fallback={
                <div className="flex flex-col items-center gap-2">
                  <Avatar look={draft} size={150} label="Your avatar" alive />
                  <p className="text-xs font-semibold text-muted">3D model not added yet</p>
                </div>
              }
            />
          </div>
          {heroShowcase(draft.hero) && (heroFiles === null || heroFiles.has(draft.hero)) && (
            <button
              type="button"
              onClick={() => setPreviewKey((key) => key + 1)}
              className="absolute bottom-1 right-1 z-10 rounded-full border border-line bg-card/90 px-3 py-1 text-xs font-bold text-lavender shadow-sm"
              aria-label={`Preview the show: ${heroShowcase(draft.hero)?.caption}`}
            >
              ▶ Preview
            </button>
          )}
          <span key={`fx-front-${draft.effect}`} className="pointer-events-none absolute left-1/2 top-0 h-60 w-60 -translate-x-1/2">
            <AvatarEffect effect={draft.effect} size={STAGE_SIZE} layer="front" />
          </span>
        </div>

        {locked.length > 0 ? (
          <div className="anim-rise mt-4 w-full">
            <p className="text-center text-sm font-semibold text-muted">Trying on ✨</p>
            <ul className="mt-2 flex flex-col gap-2">
              {locked.map((item) => (
                <li key={item.id} className="flex min-w-0 items-center justify-between gap-2 rounded-2xl bg-line/50 px-3 py-2">
                  <span className="min-w-0 truncate text-sm font-semibold">{item.title}</span>
                  {item.badge ? (
                    <span className="shrink-0 text-xs text-muted">🔒 {badgeById(item.badge)?.title ?? "Badge"} badge</span>
                  ) : (
                    <button
                      onClick={() => setBuying(item)}
                      className="btn-3d shrink-0 rounded-full bg-lavender px-3 py-1.5 text-sm font-bold text-white"
                    >
                      Buy 💎 {item.price}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <button
              onClick={() => {
                setDraft(wearableLook(draft, owned, badges));
                flash("hero");
              }}
              className="mt-2 w-full text-sm font-semibold text-muted"
            >
              Take off what isn&apos;t mine
            </button>
          </div>
        ) : (
          <div className="mt-4 flex w-full gap-2">
            {changed && (
              <button
                onClick={() => {
                  setDraft(saved);
                  flash("hero");
                }}
                className="flex-1 rounded-full border border-line py-2.5 font-semibold"
              >
                Undo
              </button>
            )}
            <button
              onClick={() => save(draft)}
              disabled={!changed || busy || spinning}
              className="btn-3d flex-1 rounded-full bg-terra py-2.5 font-bold text-white disabled:opacity-40"
            >
              {busy ? "…" : changed ? "Save look" : "Saved ✓"}
            </button>
          </div>
        )}
        {status && (
          <p className={`anim-pop mt-2 text-center text-sm font-semibold ${status.ok ? "text-olive" : "text-terra"}`} role="status">
            {status.text}
          </p>
        )}
      </section>

      <section className="mt-5 min-w-0 md:mt-0">
        {/* Group row: Hero / Gear / Style / Fun */}
        <div className="grid grid-cols-4 gap-1 rounded-2xl bg-line/50 p-1.5">
          {SLOT_GROUPS.map((g) => (
            <button
              key={g.id}
              onClick={() => chooseGroup(g.id)}
              aria-pressed={groupId === g.id}
              className={`min-w-0 truncate rounded-xl py-2 text-xs font-bold transition-colors sm:text-sm ${
                groupId === g.id ? "bg-card text-terra shadow-sm" : "text-muted"
              }`}
            >
              <span className="block text-lg leading-none">{g.emoji}</span>
              {g.label}
            </button>
          ))}
        </div>

        {/* One tab row per group, all rendered once; only the chosen group's row is shown. (Swapping a keyed row
            in and out left stale rows stacked on screen.) Each row scrolls sideways inside itself, never the page. */}
        {SLOT_GROUPS.map((g) => (
          <div
            key={g.id}
            hidden={g.id !== groupId}
            className={`no-scrollbar mt-3 min-w-0 gap-2 overflow-x-auto pb-1 ${g.id === groupId ? "anim-rise flex" : "hidden"}`}
          >
            {g.tabs.map((tab) => (
              <button
                key={tab.slot}
                onClick={() => {
                  sfx.tap();
                  setSlot(tab.slot);
                }}
                aria-pressed={slot === tab.slot}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  slot === tab.slot ? "border-terra bg-terra text-white" : "border-line bg-card text-muted"
                }`}
              >
                {tab.emoji} {tab.label}
              </button>
            ))}
          </div>
        ))}

        {noGear && GEAR_SLOTS.has(slot) && (
          <p className="anim-rise mt-3 rounded-2xl bg-line/50 px-3 py-2 text-sm text-muted">
            {heroModel(draft.hero)?.emoji ?? "🐉"} Creatures and bots don&apos;t hold gear, wings or wear hats — colour themes still work! Pick a knight, mage, rogue or skeleton to equip these.
          </p>
        )}
        {!noGear && capabilities && slot === "headgear" && !capabilities.hasHeadgear && (
          <p className="anim-rise mt-3 rounded-2xl bg-line/50 px-3 py-2 text-sm text-muted">
            🙂 This hero doesn&apos;t wear a removable hat or helmet.
          </p>
        )}
        {!noGear && capabilities && slot === "cape" && !capabilities.hasCape && (
          <p className="anim-rise mt-3 rounded-2xl bg-line/50 px-3 py-2 text-sm text-muted">
            🧣 This hero doesn&apos;t wear a cape.
          </p>
        )}
        <ul key={slot} className="mt-3 grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {shelf.map((item, i) => {
            const wearing = draft[item.slot] === item.id;
            const mine = canWear(item, owned, badges);
            const rarity = RARITY_INFO[item.rarity];
            const shiny = item.rarity === "epic" || item.rarity === "legendary";
            return (
              <li key={item.id} className="anim-rise min-w-0" style={{ animationDelay: `${Math.min(i, 12) * 0.035}s` }}>
                <button
                  onClick={() => tryOn(item)}
                  onPointerEnter={item.slot === "hero" ? () => prefetchHero(item.id) : undefined}
                  onFocus={item.slot === "hero" ? () => prefetchHero(item.id) : undefined}
                  className={`card btn-3d flex w-full min-w-0 flex-col items-center gap-1.5 border-2 p-3 text-center transition-transform hover:-translate-y-0.5 ${
                    shiny ? "card-shine" : ""
                  } ${item.rarity === "legendary" ? "legendary-glow" : ""} ${wearing ? "" : "border-transparent"} ${nudge === item.id ? "wiggle" : ""}`}
                  style={wearing ? { borderColor: rarity.color } : undefined}
                >
                  <span className={`relative ${mine ? "" : "opacity-90"}`}>
                    <PieceThumb item={item} look={draft} size={72} dim={heroMissing(item)} />
                    {!mine && (
                      <span className="absolute -left-1 -top-1 rounded-full bg-card px-1 text-xs shadow-sm" aria-hidden>
                        🔒
                      </span>
                    )}
                  </span>
                  <span className="w-full truncate text-sm font-semibold leading-tight">{item.title}</span>
                  <span
                    className="max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white"
                    style={{ background: rarity.color }}
                  >
                    {rarity.label}
                  </span>
                  <span className="w-full truncate text-xs font-semibold text-muted">
                    {heroMissing(item)
                      ? "Coming soon"
                      : wearing
                      ? "✓ Wearing"
                      : mine
                        ? item.price > 0 || item.badge
                          ? "Owned"
                          : "Free"
                        : item.badge
                          ? `🔒 ${badgeById(item.badge)?.title ?? "Badge"}`
                          : `💎 ${item.price}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-center text-xs text-muted">
          💎 Earn gems with lessons, stories, reviews, games, daily quests and league promotions. 🔒 pieces unlock with badges.
        </p>
      </section>

      <Sheet open={!!buying} onClose={closeSheet} title={justBought ? "It's yours!" : "Buy this piece?"}>
        {buying && (
          <div className="relative flex flex-col items-center overflow-hidden text-center">
            <div className={`relative flex w-full items-center justify-center ${boughtShow ? "h-64" : "h-48"}`}>
              {justBought && (
                <span
                  aria-hidden
                  className="anim-rays absolute h-72 w-72 rounded-full opacity-50"
                  style={{
                    background: `repeating-conic-gradient(from 0deg, ${RARITY_INFO[buying.rarity].color} 0deg 10deg, transparent 10deg 30deg)`,
                    maskImage: "radial-gradient(circle, black 25%, transparent 70%)",
                    WebkitMaskImage: "radial-gradient(circle, black 25%, transparent 70%)",
                  }}
                />
              )}
              {boughtShow ? (
                // A new hero performs its own showcase (a dragon flies and breathes fire, ...).
                <div className="anim-pop relative w-full">
                  <HeroStage heroId={buying.id} height={256} showKey={showKey} fallback={<PieceThumb item={buying} look={draft} size={150} />} />
                </div>
              ) : null}
              <div
                key={justBought ? "owned" : "preview"}
                className={boughtShow ? "pointer-events-none absolute right-8 top-4" : `relative ${justBought ? "anim-flip-in" : "anim-pop"}`}
              >
                {!boughtShow && <PieceThumb item={buying} look={draft} size={150} />}
                {justBought && (
                  <span className="stamp-in absolute -right-4 -top-2 rounded-xl border-2 border-terra bg-card px-2 py-0.5 text-sm font-black text-terra">
                    NEW!
                  </span>
                )}
              </div>
            </div>
            <p className="mt-1 text-xl font-bold">{buying.title}</p>
            {boughtShow && (
              <p className="anim-rise mt-0.5 flex items-center gap-2 text-sm font-semibold text-muted">
                {heroModel(buying.id)?.emoji} {boughtShow.caption}
                <button
                  onClick={() => setShowKey((key) => key + 1)}
                  className="rounded-full border border-line px-2 py-0.5 text-xs font-bold text-lavender"
                  aria-label="Watch the performance again"
                >
                  ↻ Again
                </button>
              </p>
            )}
            <p
              className="mt-1 rounded-full px-3 py-0.5 text-xs font-bold uppercase text-white"
              style={{ background: RARITY_INFO[buying.rarity].color }}
            >
              {RARITY_INFO[buying.rarity].label}
            </p>
            {justBought ? (
              <>
                <p className="anim-rise mt-3 text-muted">🎉 Added to your wardrobe{locked.length === 0 ? " and you're wearing it" : ""}.</p>
                <button onClick={closeSheet} className="btn-3d mt-5 w-full rounded-full bg-terra py-3 font-bold text-white">
                  Awesome!
                </button>
                {confetti.map((c, i) => (
                  <span key={i} className="confetti" style={{ left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s` }} />
                ))}
              </>
            ) : (
              <>
                <p className="mt-3 text-muted">
                  You have 💎 {gems}
                  {gems < buying.price && ` · ${buying.price - gems} more needed`}
                </p>
                <button
                  onClick={() => buy(buying)}
                  disabled={busy || gems < buying.price}
                  className="btn-3d mt-5 w-full rounded-full bg-lavender py-3 text-lg font-bold text-white disabled:opacity-40"
                >
                  {busy ? "…" : `Buy for 💎 ${buying.price}`}
                </button>
                {gems < buying.price && <p className="mt-2 text-sm text-muted">Finish a lesson or two and come back!</p>}
              </>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}

/** A shelf card's picture: hero portrait, gear emoji, colour swatch, or the small avatar wearing the piece. */
function PieceThumb({ item, look, size, dim = false }: { item: CosmeticItem; look: AvatarLook; size: number; dim?: boolean }) {
  if (item.slot === "hero") return <HeroThumb heroId={item.id} size={size} dim={dim} />;
  if (item.slot === "effect" || item.slot === "frame" || item.slot === "bg") {
    return <Avatar look={{ ...look, [item.slot]: item.id }} size={size} label={item.title} effect={item.slot === "effect"} />;
  }
  const tint = item.slot === "tint" ? TINTS[item.id] : undefined;
  const emoji = GEAR[item.id]?.emoji ?? PART_EMOJI[item.id] ?? "";
  return (
    <span
      aria-hidden
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full align-middle ${
        item.id.endsWith("_off") || item.id.endsWith("_none") ? "opacity-70" : ""
      }`}
      style={{ width: size, height: size, background: tint?.swatch ?? "radial-gradient(circle at 35% 30%, #f4efe6, #d8cdb8)" }}
    >
      {emoji && (
        <span className="drop-shadow" style={{ fontSize: Math.round(size * 0.5), lineHeight: 1 }}>
          {emoji}
        </span>
      )}
    </span>
  );
}
