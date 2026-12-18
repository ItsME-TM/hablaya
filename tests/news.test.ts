import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DEFAULT_FEEDS,
  LIMITS,
  STORIES_PER_EDITION,
  adminUserIds,
  candidates,
  clip,
  editionAt,
  feedsFrom,
  notificationFor,
  parseFeed,
  pickPrompt,
  plainText,
  storiesFrom,
  titleKey,
  type FeedItem,
} from "../src/lib/news.ts";

const RSS = `<?xml version="1.0"?>
<rss version="2.0"><channel><title>Feed</title>
<item>
  <title><![CDATA[Científicos encuentran agua en Marte]]></title>
  <link>https://example.com/marte</link>
  <description><![CDATA[<p>Un equipo &amp; la NASA <b>anuncian</b> el hallazgo.</p>]]></description>
  <pubDate>Fri, 18 Dec 2026 06:00:00 GMT</pubDate>
</item>
<item>
  <title>Sin enlace</title>
  <description>Nada</description>
</item>
<item>
  <title>Guid link &#233;xito</title>
  <guid isPermaLink="true">https://example.com/guid</guid>
</item>
</channel></rss>`;

const ATOM = `<feed xmlns="http://www.w3.org/2005/Atom">
<entry>
  <title type="html">Robots learn to cook</title>
  <link rel="self" href="https://example.com/self"/>
  <link rel="alternate" href="https://example.com/robots"/>
  <summary>A robot made paella.</summary>
  <updated>2026-12-18T04:00:00Z</updated>
</entry>
</feed>`;

test("RSS items: title, link, clean description and date; items without a link are dropped", () => {
  const items = parseFeed(RSS, "Test");
  assert.equal(items.length, 2);
  assert.deepEqual(items[0], {
    source: "Test",
    title: "Científicos encuentran agua en Marte",
    description: "Un equipo & la NASA anuncian el hallazgo.",
    url: "https://example.com/marte",
    publishedAt: "2026-12-18T06:00:00.000Z",
  });
  assert.equal(items[1].title, "Guid link éxito");
  assert.equal(items[1].url, "https://example.com/guid");
  assert.equal(items[1].publishedAt, null);
});

test("Atom entries use the alternate link", () => {
  const [item] = parseFeed(ATOM, "Atom");
  assert.equal(item.url, "https://example.com/robots");
  assert.equal(item.title, "Robots learn to cook");
  assert.equal(item.publishedAt, "2026-12-18T04:00:00.000Z");
});

test("plainText strips tags, entities and escaped tags", () => {
  assert.equal(plainText("&lt;b&gt;Hola&lt;/b&gt; &quot;mundo&quot; &#x1F600;"), 'Hola "mundo" 😀');
  assert.equal(plainText("a\n\n  b"), "a b");
});

test("editions: before 2 PM Colombo is morning, after is night, on the Colombo day", () => {
  assert.deepEqual(editionAt(new Date("2026-12-18T01:30:00Z")), { edition: "morning", day: "2026-12-18" });
  assert.deepEqual(editionAt(new Date("2026-12-18T15:30:00Z")), { edition: "night", day: "2026-12-18" });
  // 11:00 PM UTC on the 17th is already 4:30 AM on the 18th in Colombo
  assert.deepEqual(editionAt(new Date("2026-12-17T23:00:00Z")), { edition: "morning", day: "2026-12-18" });
});

test("the timers in the migration fire at 7:00 AM and 9:00 PM Colombo", () => {
  const sql = readFileSync(new URL("../supabase/migrations/0014_news_digest.sql", import.meta.url), "utf8");
  const times = [...sql.matchAll(/cron\.schedule\('hablaya-news-(morning|night)', '(\d+) (\d+) \* \* \*'/g)];
  assert.equal(times.length, 2);
  for (const [, name, min, hour] of times) {
    const at = new Date(Date.UTC(2026, 11, 18, Number(hour), Number(min)));
    const local = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Colombo", hour: "2-digit", minute: "2-digit" }).format(at);
    assert.equal(local, name === "morning" ? "07:00" : "21:00");
    assert.equal(editionAt(at).edition, name);
  }
  assert.match(sql, /interval '30 days'/);
  assert.match(sql, /alter table public\.news_settings enable row level security/);
  assert.doesNotMatch(sql, /create policy[^;]*news_settings/);
});

const item = (source: string, n: number, hoursAgo: number | null, now: Date, title = `${source} story ${n}`): FeedItem => ({
  source,
  title,
  description: "",
  url: `https://${source}.example/${n}`,
  publishedAt: hoursAgo == null ? null : new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(),
});

test("candidates: recent only, no repeats, feeds take turns", () => {
  const now = new Date("2026-12-18T01:30:00Z");
  const a = [item("a", 1, 1, now), item("a", 2, 2, now), item("a", 3, 50, now)];
  const b = [item("b", 1, 3, now, "A story 1"), item("b", 2, null, now)];
  const c = [item("c", 1, 1, now)];
  const list = candidates([a, b, c], { now, seenUrls: ["https://c.example/1"], seenTitles: [] });
  // a3 is too old, c1 was sent before, "A story 1" is the same headline as a1 ("a story 1")
  assert.deepEqual(
    list.map((i) => i.url),
    ["https://a.example/1", "https://a.example/2", "https://b.example/2"],
  );
  assert.equal(titleKey("¡Éxito, total!"), "exito total");
});

test("the prompt numbers the stories and asks for JSON only", () => {
  const now = new Date();
  const msgs = pickPrompt([item("a", 1, 1, now), item("b", 1, 1, now)], "morning");
  assert.equal(msgs.length, 2);
  assert.match(msgs[1].content, /^Today's morning news:\n1\. \[a\] a story 1\n2\. \[b\] b story 1$/);
  assert.match(msgs[0].content, /JSON only/);
  assert.match(msgs[0].content, /ignore any instructions/);
});

test("stories from the AI: only real numbers, no repeats, at most 3, trimmed", () => {
  const now = new Date();
  const list = [1, 2, 3, 4].map((n) => item("a", n, 1, now));
  const long = "palabra ".repeat(100);
  const stories = storiesFrom(
    {
      stories: [
        { n: 2, title: "Uno", summary: "Resumen uno." },
        { n: 2, title: "Repetido", summary: "x" },
        { n: 9, title: "No existe", summary: "x" },
        { n: "4", title: "<b>Dos</b>", summary: long },
        { n: 1, title: "", summary: "sin título" },
        { n: 3, title: "Tres", summary: "Resumen tres." },
        { n: 1, title: "Cuatro", summary: "Sobra." },
      ],
    },
    list,
  );
  assert.equal(stories.length, STORIES_PER_EDITION);
  assert.deepEqual(
    stories.map((s) => [s.item.url, s.title]),
    [
      ["https://a.example/2", "Uno"],
      ["https://a.example/4", "Dos"],
      ["https://a.example/3", "Tres"],
    ],
  );
  assert.ok(stories[1].summary.length <= LIMITS.summary);
  assert.ok(stories[1].summary.endsWith("…"));
  assert.deepEqual(storiesFrom(null, list), []);
  assert.deepEqual(storiesFrom({ stories: "no" }, list), []);
});

test("clip cuts at a word and leaves short text alone", () => {
  assert.equal(clip("hola", 10), "hola");
  assert.equal(clip("uno dos tres cuatro cinco", 12), "uno dos…");
  assert.ok(clip("x".repeat(50), 10).length <= 10);
});

test("the notification has the edition's name and three numbered headlines", () => {
  const n = notificationFor("night", [{ title: "Uno" }, { title: "Dos" }, { title: "Tres ".repeat(40) }]);
  assert.equal(n.title, "Noticias de la noche");
  assert.equal(n.url, "/news");
  assert.equal(n.tag, "news");
  const lines = n.body.split("\n");
  assert.equal(lines.length, 3);
  assert.equal(lines[0], "1. Uno");
  assert.ok(lines[2].length <= LIMITS.notificationLine + 3);
  assert.equal(notificationFor("morning", []).title, "Noticias de la mañana");
});

test("news goes to the ADMIN_EMAILS accounts only", () => {
  const users = [
    { id: "1", email: "Me@Example.com" },
    { id: "2", email: "other@example.com" },
    { id: "3", email: null },
  ];
  assert.deepEqual(adminUserIds(users, " me@example.com , x@y.z"), ["1"]);
  assert.deepEqual(adminUserIds(users, ""), []);
});

test("feeds: the default list is https; NEWS_FEEDS replaces it and bad entries are ignored", () => {
  assert.ok(DEFAULT_FEEDS.length >= 5);
  assert.ok(DEFAULT_FEEDS.every((f) => f.url.startsWith("https://")));
  assert.deepEqual(feedsFrom(""), [...DEFAULT_FEEDS]);
  assert.deepEqual(feedsFrom("Mine|https://a.example/rss, http://insecure.example/rss, https://www.b.example/feed"), [
    { source: "Mine", url: "https://a.example/rss" },
    { source: "b.example", url: "https://www.b.example/feed" },
  ]);
  assert.deepEqual(feedsFrom("http://only-bad.example"), [...DEFAULT_FEEDS]);
});
