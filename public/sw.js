// HablaYa service worker: caches the app shell so it opens offline.
// v3: page-data requests (RSC) are left to the browser, and page loads give up on a slow network after
// a few seconds, so a hung request can never freeze in-app navigation.
const CACHE = "hablaya-v3";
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
    url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || /\.(png|svg|woff2?)$/.test(url.pathname);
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
