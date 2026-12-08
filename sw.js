/* FK Hair Studio – offline service worker */
var VERSION = "fkhair-v1.0.6";
var CORE = [
  "./",
  "index.html",
  "hark.css",
  "hark-hero.css",
  "hark.js",
  "manifest.webmanifest",
  "logo-raw.jpg",
  "storefront-night.jpg",
  "storefront-day.jpg",
  "fade-side.jpg",
  "g1.jpg", "g2.jpg", "g3.jpg", "g4.jpg", "g5.jpg", "g6.jpg",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png",
  "apple-touch-icon.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf("fkhair-") === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  var url = new URL(req.url);
  if (/(^|\.)supabase\.co$/i.test(url.hostname)) return; // booking API: never cached, always live
  if (req.method !== "GET") return;
  if (/\.apk$/i.test(url.pathname)) return; // never cache the APK download
  if (/yonetim(\.html)?$/i.test(url.pathname)) return; // admin page: always live, never cached

  // Pages: network first, fall back to cached copy when offline.
  if (req.mode === "navigate") { // only the main page reaches here (yonetim.html returned above)
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(VERSION).then(function (c) { c.put("index.html", copy); });
        return res;
      }).catch(function () {
        return caches.match("index.html").then(function (r) { return r || caches.match("./"); });
      })
    );
    return;
  }

  var sameOrigin = url.origin === self.location.origin;
  var isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !isFont) return; // maps, WhatsApp etc. go straight to network

  // Assets and Google Fonts: cache first, refresh in background.
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && (res.ok || res.type === "opaque")) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
