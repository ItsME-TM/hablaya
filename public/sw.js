// HablaYa service worker: caches the app shell so it opens offline.
// v3: page-data requests (RSC) are left to the browser, and page loads give up on a slow network after
// a few seconds, so a hung request can never freeze in-app navigation.
// v5: updated 3D dragon, new creatures, gear, and Draco WASM decoder cached for fast loads.
const CACHE = "hablaya-v9"; // Review and game pages kept for offline use
/** At most this many pages are kept per request (Learn asks for the next lessons, Games for every game and Review). */
const MAX_PRECACHE_PAGES = 40;
/** Only pages that are the same for every learner may be kept ahead of a visit. */
const PRECACHE_PAGES = /^\/(learn\/[^/]+|games(\/[a-z]+)?|review(\/mistakes)?)$/;
const SHELL = ["/", "/learn", "/review", "/manifest.webmanifest", "/icons/icon-192.png"];
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

/** Next.js client navigation / prefetch data, not a page: the router must get a real answer or an error. */
function isPageData(req, url) {
  return req.headers.get("RSC") === "1" || req.headers.has("Next-Router-Prefetch") || url.searchParams.has("_rsc");
}

/** fetch() that gives up after `ms` (a phone waking up can leave requests hanging for minutes). */
function fetchWithTimeout(req, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    fetch(req).then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // Never handle API calls, auth, other sites or page data (the browser and Next.js handle those).
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api") || url.pathname.startsWith("/auth") || isPageData(req, url)) return;

  // Cache first for files that never change (hashed build files, icons): instant repeat loads.
  const immutable =
    url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || /\.(png|svg|woff2?|glb|wasm)$/.test(url.pathname);
  if (immutable) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Pages: network first (with a timeout), then the cached copy, then the cached home page.
  const isPage = req.mode === "navigate";
  event.respondWith(
    fetchWithTimeout(req, NETWORK_TIMEOUT_MS)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        if (isPage) {
          const home = await caches.match("/");
          if (home) return home;
        }
        return fetch(req); // nothing cached: wait for the network after all
      }),
  );
});

/* ---------- Offline lessons, Review and games (OfflineLessons.tsx) ---------- */

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data && data.type === "precache-pages" && Array.isArray(data.urls)) event.waitUntil(precachePages(data.urls));
  if (data && data.type === "clear-pages") event.waitUntil(clearPages());
});

/** Signing out: drop every kept page (Home and others show the learner's own numbers), keep scripts and pictures. */
async function clearPages() {
  const cache = await caches.open(CACHE);
  const requests = await cache.keys();
  const pages = requests.filter((req) => !/\.[a-z0-9]+$/i.test(new URL(req.url).pathname));
  await Promise.all(pages.map((req) => cache.delete(req)));
}

/** Keeps pages and the scripts / styles they load, so they open with no signal. */
async function precachePages(urls) {
  const cache = await caches.open(CACHE);
  const pages = urls.filter((url) => typeof url === "string" && PRECACHE_PAGES.test(url)).slice(0, MAX_PRECACHE_PAGES);
  for (const url of pages) {
    try {
      if (await cache.match(url)) continue; // already kept; visiting it online refreshes it (network first)
      const res = await fetch(url, { credentials: "same-origin" });
      if (!res.ok || res.redirected) continue; // redirected = signed out: that would be the login page
      const html = await res.clone().text();
      await cache.put(url, res);
      const assets = [...new Set(html.match(/\/_next\/static\/[^"'\s)]+\.(?:js|css)/g) || [])];
      await Promise.all(
        assets.map(async (asset) => {
          if (await cache.match(asset)) return;
          const assetRes = await fetch(asset);
          if (assetRes.ok) await cache.put(asset, assetRes);
        }),
      );
    } catch {
      // Offline or a bad response: try again next time the Learn page opens.
    }
  }
}

/* ---------- Practice reminders (api/reminders/send) and Spanish news (api/news/run) ---------- */

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "HablaYa", {
      body: data.body || "Time for a quick lesson!",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || "practice-reminder", // a new reminder replaces an unread one; news has its own tag
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => "focus" in w);
      if (open) {
        if ("navigate" in open) open.navigate(url).catch(() => {});
        return open.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
