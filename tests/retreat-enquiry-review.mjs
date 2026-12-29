import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const entry = "virtual:retreat-review";
const page = resolve("src/pages/EventsPage.tsx");
const image = resolve("src/components/BlurUpImage.tsx");
const embed = (file, type) => "data:" + type + ";base64," + readFileSync(file).toString("base64");
const photos = Object.fromEntries(["/assets/images/events/poolside.jpg", "/testimonials/organiser.jpg"]
  .flatMap(file => [file, file.replace(".jpg", ".lqip.jpg")])
  .map(file => [file, embed("public" + file, "image/jpeg")]));
const fonts = ["Parkinsans", "Instrument Sans"].map(family => {
  const name = family.toLowerCase().replace(" ", "-");
  const url = embed("voucher-staging/app/public/" + name + ".woff2", "font/woff2");
  return '@font-face{font-family:"' + family + '";font-weight:300 800;src:url(' + url + ')}';
}).join("\n");

const review = `
import {createElement, useEffect} from "react";
import {createRoot} from "react-dom/client";
import {MemoryRouter} from "react-router-dom";
import {LanguageProvider, useLanguage} from "./src/context/LanguageContext";
import {EventsPage} from "./src/pages/EventsPage";
import {openRetreatEnquiry} from "./src/lib/retreatEnquiryOpen";
import "tailwindcss/preflight.css";
import "./src/styles/tokens.css";
import "./src/styles/pluma-studio.css";
import "./src/styles/pluma-studio-overrides.css";
import "./src/styles/events.css";

function Preview() {
  const {language, setLanguage} = useLanguage();
  const es = language === "es";
  const draft = document.querySelector("#draft");
  const open = event => openRetreatEnquiry(event.currentTarget);
  const fill = () => {
    const sample = {
      name: "Alex Example", email: "alex@example.test", location: "Jávea",
      when: es ? "Por decidir" : "Undecided", guests: "6",
    };
    for (const [field, value] of Object.entries(sample)) {
      const input = document.getElementById("events-" + field);
      if (input.value) continue;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
      input.dispatchEvent(new Event("input", {bubbles:true}));
    }
  };

  useEffect(() => {
    document.querySelectorAll("[data-language]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.language === language));
      button.onclick = () => {
        draft.hidden = true;
        setLanguage(button.dataset.language);
      };
    });
    document.querySelector("#open").onclick = open;
    document.querySelector("#sample").onclick = fill;
  }, [language, setLanguage]);
  return createElement(EventsPage, {key:language});
}

const app = document.querySelector("#app");
createRoot(app).render(createElement(MemoryRouter, {initialEntries:["/retreats/"]},
  createElement(LanguageProvider, null, createElement(Preview))
));
const draft = document.querySelector("#draft");
new MutationObserver(() => {
  const form = app.querySelector(".psl-events__form");
  document.querySelector("#sample").disabled = !form || form.hidden;
  if (!form || form.hidden || !form.querySelector('[role="status"]')) draft.hidden = true;
}).observe(app, {subtree:true, childList:true, attributes:true, attributeFilter:["hidden"]});
app.addEventListener("click", event => {
  if (event.target.closest("a")) event.preventDefault();
}, true);
window.addEventListener("retreat-draft", event => {
  const link = new URL(event.detail);
  draft.querySelector("h2").textContent = document.documentElement.lang.startsWith("es")
    ? "Borrador de ejemplo" : "Sample draft";
  draft.querySelector("pre").textContent = [link.pathname, link.searchParams.get("subject"), link.searchParams.get("body")].join("\\n\\n");
  draft.hidden = false;
  draft.focus();
});
`;

const { output } = await build({
  configFile: false,
  publicDir: false,
  plugins: [react(), {
    name: "offline-retreat-review",
    resolveId(id) {
      if (id === entry) return "\0" + entry;
    },
    load(id) {
      if (id === "\0" + entry) return review;
    },
    transform(source, id) {
      if (id === page) {
        const code = source.replace("window.location.href = result.mailto;",
          'window.dispatchEvent(new CustomEvent("retreat-draft", { detail: result.mailto }));');
        assert.notEqual(code, source, "The review must intercept the mail client handoff");
        assert.doesNotMatch(code, /window\.location\.href\s*=/);
        return code;
      }
      if (id === image) {
        const code = source.replace("const placeholder = lqipSrc(src);",
          "const photos = " + JSON.stringify(photos) + "; const placeholder = photos[lqipSrc(src)]; src = photos[src];");
        assert.notEqual(code, source, "The review must embed local photographs");
        return code;
      }
    },
  }],
  build: {
    write: false,
    cssCodeSplit: false,
    rollupOptions: { input: entry, output: { format: "iife", inlineDynamicImports: true } },
  },
});

const script = output.find(asset => asset.type === "chunk");
const css = output.find(asset => asset.fileName.endsWith(".css"));
assert.ok(script.modules[page] && script.modules[image]);
assert.match(script.code, /retreat-draft/);
assert.doesNotMatch(script.code, /window\.location\.href\s*=\s*\w+\.mailto/);

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
<title>pluma · Retreat enquiry review</title>
<style>
${fonts}
${css.source}
body { background:var(--psl-canvas); color:var(--psl-ink); font:400 16px/1.5 var(--psl-font-body); }
header, #draft { width:var(--psl-container-width); margin:auto; padding-block:24px; }
header { border-bottom:1px solid var(--psl-line); }
header strong { font:600 28px var(--psl-font-display); letter-spacing:-.07em; }
header p { color:var(--psl-muted); margin:8px 0 16px; }
nav { display:flex; flex-wrap:wrap; gap:8px; }
nav button { min-height:44px; padding:8px 16px; border:1px solid #8b8074; border-radius:999px; cursor:pointer; }
nav button[aria-pressed=true] { color:var(--psl-canvas); background:var(--psl-ink); }
nav button:disabled { opacity:.55; cursor:default; }
nav button:focus-visible, #draft:focus { outline:2px solid var(--psl-ink); outline-offset:3px; }
.psl-events__form .psl-events__preview[role="status"] { display:none; }
#draft { padding:24px; background:var(--psl-surface); border:1px solid var(--psl-line); border-radius:16px; margin-bottom:40px; }
#draft h2 { font:400 24px var(--psl-font-display); margin-bottom:16px; }
#draft pre { font:inherit; white-space:pre-wrap; overflow-wrap:anywhere; }
</style>
</head>
<body>
<header lang="en">
<strong>pluma</strong>
<p>Offline retreat enquiry. Try fewer than three guests, then correct the count. The draft appears on this page. No email app opens.</p>
<nav aria-label="Review controls">
<button data-language="en">English</button>
<button data-language="es" lang="es">Español</button>
<button id="open">Open enquiry</button>
<button id="sample" disabled>Fill sample details</button>
</nav>
</header>
<main id="app" class="psl"></main>
<section id="draft" tabindex="-1" aria-labelledby="draft-title" hidden>
<h2 id="draft-title">Sample draft</h2>
<pre></pre>
</section>
<script>${script.code.replace(/<\/script/gi, "<\\/script")}</script>
</body></html>`;
writeFileSync(resolve("../../../outputs/pluma-design-system-phase3/retreat-enquiry.html"), html);
