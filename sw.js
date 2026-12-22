/* sw.js — офлайн режим: сайт қабығы мен барлық статикалық файлдарды кэштеу.
   Тізім мен нұсқа build_site.py арқылы жинау кезінде енгізіледі. */
const CACHE_NAME = "sea4-a78309334c";
const PRECACHE_URLS = ["./index.html", "./404.html", "./manifest.webmanifest", "./assets/icons/apple-touch-icon.png", "./assets/vendor/katex/katex.min.css", "./assets/fonts/fonts.css", "./assets/css/style.css?v=4b3ba354", "./assets/css/site.css?v=488c9706", "./assets/js/data.js?v=7a6139a6", "./assets/vendor/katex/katex.min.js", "./assets/js/util.js?v=220eeca5", "./assets/js/account.js?v=f877546c", "./assets/js/results.js?v=6ad680a6", "./assets/js/teacher.js?v=7b10e1d8", "./assets/js/generator.js?v=39eceedc", "./assets/js/plot.js?v=056f1ced", "./assets/js/expr.js?v=3e0478d7", "./assets/js/quiz.js?v=2b0589f2", "./assets/js/content.js?v=82184d7a", "./assets/js/search.js?v=f36a86bc", "./assets/js/calc-nonlinear.js?v=1caab6fc", "./assets/js/calc-systems.js?v=1eacaf03", "./assets/js/typing.js?v=7e821af9", "./assets/js/progress.js?v=9b809b76", "./assets/js/figures.js?v=9edaa9a0", "./assets/js/pwa.js?v=60ebf611", "./assets/js/app.js?v=3ad38616", "./assets/img/qr_web.png", "./assets/img/qr_web.svg", "./assets/figures/f1_1_interval.png", "./assets/figures/f1_2_relative.png", "./assets/figures/f1_3_digits.png", "./assets/figures/f1_4_cancel.png", "./assets/figures/f1_5_sum.png", "./assets/figures/f2_1_isolate.png", "./assets/figures/f2_2_bisect_geom.png", "./assets/figures/f2_3_bisect_conv.png", "./assets/figures/f2_4_flow.png", "./assets/figures/f2_5_bisect_example.png", "./assets/figures/f3_1_chord_geom.png", "./assets/figures/f3_2_chord_iter.png", "./assets/figures/f3_3_chord_cases.png", "./assets/figures/f3_4_chord_vs_bisect.png", "./assets/figures/f4_1_newton_geom.png", "./assets/figures/f4_3_newton_conv.png", "./assets/figures/f4_4_newton_bad.png", "./assets/figures/f5_1_combined.png", "./assets/figures/f5_2_combined_iter.png", "./assets/figures/f5_3_methods_compare.png", "./assets/figures/f6_1_slae_geom.png", "./assets/figures/f6_2_slae_conv.png", "./assets/figures/f6_3_matrix.png", "./assets/figures/f6_4_seidel_flow.png", "./assets/figures/f6_5_spectral.png", "./assets/icons/icon-192.png", "./assets/icons/icon-512.png", "./assets/fonts/Lora-400-normal-cyrillic-ext.woff2", "./assets/fonts/Lora-400-normal-cyrillic.woff2", "./assets/fonts/Lora-400-normal-latin.woff2", "./assets/fonts/Lora-400-italic-cyrillic-ext.woff2", "./assets/fonts/Lora-400-italic-cyrillic.woff2", "./assets/fonts/Lora-400-italic-latin.woff2", "./assets/fonts/Lora-700-normal-cyrillic-ext.woff2", "./assets/fonts/Lora-700-normal-cyrillic.woff2", "./assets/fonts/Lora-700-normal-latin.woff2", "./assets/fonts/Lora-700-italic-cyrillic-ext.woff2", "./assets/fonts/Lora-700-italic-cyrillic.woff2", "./assets/fonts/Lora-700-italic-latin.woff2", "./assets/fonts/Montserrat-800-normal-cyrillic-ext.woff2", "./assets/fonts/Montserrat-800-normal-cyrillic.woff2", "./assets/fonts/Montserrat-800-normal-latin.woff2", "./assets/fonts/Montserrat-700-normal-cyrillic-ext.woff2", "./assets/fonts/Montserrat-700-normal-cyrillic.woff2", "./assets/fonts/Montserrat-700-normal-latin.woff2", "./assets/fonts/PTSans-400-italic-cyrillic-ext.woff2", "./assets/fonts/PTSans-400-italic-cyrillic.woff2", "./assets/fonts/PTSans-400-italic-latin.woff2", "./assets/fonts/PTSans-400-normal-cyrillic-ext.woff2", "./assets/fonts/PTSans-400-normal-cyrillic.woff2", "./assets/fonts/PTSans-400-normal-latin.woff2", "./assets/fonts/PTSans-700-italic-cyrillic-ext.woff2", "./assets/fonts/PTSans-700-italic-cyrillic.woff2", "./assets/fonts/PTSans-700-italic-latin.woff2", "./assets/fonts/PTSans-700-normal-cyrillic-ext.woff2", "./assets/fonts/PTSans-700-normal-cyrillic.woff2", "./assets/fonts/PTSans-700-normal-latin.woff2", "./assets/fonts/PTSerif-400-italic-cyrillic-ext.woff2", "./assets/fonts/PTSerif-400-italic-cyrillic.woff2", "./assets/fonts/PTSerif-400-italic-latin.woff2", "./assets/fonts/PTSerif-400-normal-cyrillic-ext.woff2", "./assets/fonts/PTSerif-400-normal-cyrillic.woff2", "./assets/fonts/PTSerif-400-normal-latin.woff2", "./assets/fonts/PTSerif-700-italic-cyrillic-ext.woff2", "./assets/fonts/PTSerif-700-italic-cyrillic.woff2", "./assets/fonts/PTSerif-700-italic-latin.woff2", "./assets/fonts/PTSerif-700-normal-cyrillic-ext.woff2", "./assets/fonts/PTSerif-700-normal-cyrillic.woff2", "./assets/fonts/PTSerif-700-normal-latin.woff2", "./assets/vendor/katex/fonts/KaTeX_AMS-Regular.woff2", "./assets/vendor/katex/fonts/KaTeX_Caligraphic-Bold.woff2", "./assets/vendor/katex/fonts/KaTeX_Caligraphic-Regular.woff2", "./assets/vendor/katex/fonts/KaTeX_Fraktur-Bold.woff2", "./assets/vendor/katex/fonts/KaTeX_Fraktur-Regular.woff2", "./assets/vendor/katex/fonts/KaTeX_Main-Bold.woff2", "./assets/vendor/katex/fonts/KaTeX_Main-BoldItalic.woff2", "./assets/vendor/katex/fonts/KaTeX_Main-Italic.woff2", "./assets/vendor/katex/fonts/KaTeX_Main-Regular.woff2", "./assets/vendor/katex/fonts/KaTeX_Math-BoldItalic.woff2", "./assets/vendor/katex/fonts/KaTeX_Math-Italic.woff2", "./assets/vendor/katex/fonts/KaTeX_SansSerif-Bold.woff2", "./assets/vendor/katex/fonts/KaTeX_SansSerif-Italic.woff2", "./assets/vendor/katex/fonts/KaTeX_SansSerif-Regular.woff2", "./assets/vendor/katex/fonts/KaTeX_Script-Regular.woff2", "./assets/vendor/katex/fonts/KaTeX_Size1-Regular.woff2", "./assets/vendor/katex/fonts/KaTeX_Size2-Regular.woff2", "./assets/vendor/katex/fonts/KaTeX_Size3-Regular.woff2", "./assets/vendor/katex/fonts/KaTeX_Size4-Regular.woff2", "./assets/vendor/katex/fonts/KaTeX_Typewriter-Regular.woff2", "./assets/js/account.js", "./assets/js/app.js", "./assets/js/calc-nonlinear.js", "./assets/js/calc-systems.js", "./assets/js/content.js", "./assets/js/data.js", "./assets/js/expr.js", "./assets/js/figures.js", "./assets/js/generator.js", "./assets/js/plot.js", "./assets/js/progress.js", "./assets/js/pwa.js", "./assets/js/quiz.js", "./assets/js/results.js", "./assets/js/search.js", "./assets/js/teacher.js", "./assets/js/typing.js", "./assets/js/util.js", "./assets/css/site.css", "./assets/css/style.css"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("sea4-") && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* Бетке өту сұраныстары (SPA маршруттары): желі барда жаңа index.html,
     интернет жоқта кэштегі index.html (сондықтан жаңартулар бірден көрінеді) */
  if (req.mode === "navigate") {
    const indexUrl = new URL("index.html", self.registration.scope).href;
    event.respondWith(
      fetch(req).then((resp) => {
        if (resp && resp.ok) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(indexUrl, copy)).catch(() => {});
        }
        return resp;
      }).catch(() => caches.match(indexUrl).then((cached) => cached || caches.match(req)))
    );
    return;
  }

  /* Қалғаны: алдымен кэш, болмаса желі — әрі кэшке жазу */
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((resp) => {
        if (resp && resp.ok && (resp.type === "basic" || resp.type === "default")) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return resp;
      }).catch(() => caches.match(req, { ignoreSearch: true }));
    })
  );
});
