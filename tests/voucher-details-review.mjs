import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const entry = "virtual:voucher-review";
const fixture = "virtual:voucher-fixture";
const flow = resolve("src/components/voucher/VoucherFlow.tsx");
const media = ["water", "trees"].flatMap(scene => ["-poster.jpg", ".mp4"].map(suffix =>
  "/pluma-hero/assets/hero-" + scene + "-mobile" + suffix
));
const cards = Array.from({ length: 5 }, (_, i) =>
  "data:image/webp;base64," + readFileSync("public/vouchers/card" + i + ".webp").toString("base64")
);
const fonts = ["Parkinsans", "Instrument Sans"].map(family => {
  const name = family.toLowerCase().replace(" ", "-");
  const data = readFileSync("voucher-staging/app/public/" + name + ".woff2").toString("base64");
  return '@font-face{font-family:"' + family + '";font-weight:300 800;src:url(data:font/woff2;base64,' + data + ')}';
}).join("\n");

const review = `
import {createElement} from "react";
import {createRoot} from "react-dom/client";
import {flushSync} from "react-dom";
import {MemoryRouter} from "react-router-dom";
import {LanguageProvider, useLanguage} from "./src/context/LanguageContext";
import {VoucherFlow} from "./src/components/voucher/VoucherFlow";
import "tailwindcss/preflight.css";
import "./src/styles/tokens.css";
import "./src/styles/voucher-flow.css";

const app = document.querySelector("#app");
const root = createRoot(app);
let lang = "en";
let revision = 0;
let changeLanguage;

function Screen(){
  const {setLanguage} = useLanguage();
  changeLanguage = setLanguage;
  return createElement(VoucherFlow, {key:revision});
}
flushSync(() => root.render(createElement(MemoryRouter, null,
  createElement(LanguageProvider, null, createElement(Screen))
)));

function start(flow){
  revision++;
  flushSync(() => {
    changeLanguage(lang);
    root.render(createElement(MemoryRouter, null, createElement(LanguageProvider, null, createElement(Screen))));
  });
  document.querySelector("#scenario").dispatchEvent(new Event("change"));
  if (flow === "self") flushSync(() => app.querySelector(".vflow-tabs button:last-child").click());
  window.scrollTo(0,0);
}
document.querySelector("nav").addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button || button.id === "sample") return;
  lang = button.dataset.language || lang;
  start(button.dataset.flow || (app.querySelector(".is-personal") ? "self" : "gift"));
});
document.querySelector("#sample").addEventListener("click", () => {
  const data = {
    "input[autocomplete=given-name]":"Alex",
    "input[autocomplete=family-name]":"Example",
    "input[autocomplete=email]":"alex@example.test",
    "input[autocomplete=tel]":"+34 600 000 000",
    "input[maxlength='40']":"#cf430c",
    "input[type=email]:not([autocomplete])":"morgan@example.test",
    "textarea[maxlength='1800']":"sam@example.test",
    "textarea[maxlength='800']":lang === "en" ? "Enjoy your massage!" : "¡Disfruta de tu masaje!",
  };
  const delivery = app.querySelector("input[maxlength='80']:not([autocomplete])");
  data["input[maxlength='240']"] = delivery ? "Alex" : lang === "en" ? "sea, sun" : "mar, sol";
  if (delivery) data["input[maxlength='80']:not([autocomplete])"] = "Morgan";
  for (const [selector,value] of Object.entries(data)) {
    const field = app.querySelector(selector);
    if (!field || field.value) continue;
    const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value").set.call(field, value);
    flushSync(() => field.dispatchEvent(new Event("input", {bubbles:true})));
  }
});
app.addEventListener("click", event => {
  if (event.target.closest("a")) event.preventDefault();
}, true);
new MutationObserver(() => {
  const self = Boolean(app.querySelector(".is-personal"));
  document.querySelectorAll("[data-flow],[data-language]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.flow === (self ? "self" : "gift") || button.dataset.language === lang));
  });
  document.querySelector("#sample").disabled = !app.querySelector("form input[maxlength]");
}).observe(app, {childList:true,subtree:true});
start("gift");
`;

const { output } = await build({
  configFile: false,
  publicDir: false,
  resolve: { alias: { "./voucherRequest": fixture } },
  plugins: [react(), {
    name: "offline-voucher-review",
    resolveId(id) {
      if (id === entry || id === fixture) return "\0" + id;
    },
    load(id) {
      if (id === "\0" + entry) return review;
      if (id === "\0" + fixture) return `
        const scenario = document.querySelector("#scenario");
        let failed = false;
        scenario.addEventListener("change", () => { failed = false; });
        export async function loadVoucherChallenge() {}
        export async function voucherChallenge() { return "sample"; }
        export async function sendVoucherRequest() {
          const outcome = scenario.value;
          const reference = "PL-00000000000000000000";
          await new Promise(resolve => setTimeout(resolve, 350));
          if (!failed && (outcome === "editable" || outcome === "uncertain")) {
            failed = true;
            return outcome === "editable"
              ? {ok:false, code:"invalid", certainty:"not-created"}
              : {ok:false, code:"checking", certainty:"unknown", reference};
          }
          failed = false;
          return {ok:true, reference, buyerConfirmation:outcome === "sent" ? "sent" : "queued"};
        }`;
    },
    transform(source, id) {
      if (id !== flow) return;
      let code = source.replace("return \`/vouchers/card\${index}.webp\`;", "return " + JSON.stringify(cards) + "[index];");
      assert.notEqual(code, source, "Review must embed the real card images");
      for (const path of media) {
        assert.ok(code.includes(path), "Missing scene media " + path);
        const type = path.endsWith(".mp4") ? "video/mp4" : "image/jpeg";
        const data = readFileSync("public" + path).toString("base64");
        code = code.replace(path, "data:" + type + ";base64," + data);
      }
      return code;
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
assert.ok(script.modules[flow] && script.modules["\0" + fixture], "Missing offline voucher adapter");
assert.ok(!Object.keys(script.modules).some(id => id.endsWith("/voucherRequest.ts")));
assert.doesNotMatch(script.code, /\/api\/vouchers|challenges\.cloudflare\.com/);
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; media-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
<title>pluma · Gift and session pass review</title>
<style>
${fonts}
${css.source}
* { box-sizing:border-box; }
body { margin:0; color:var(--psl-ink); background:var(--psl-canvas); font:400 16px/1.5 var(--psl-font-body); }
header, footer { width:min(1052px,92%); margin:auto; }
header { padding:24px 0 18px; border-bottom:1px solid var(--psl-line); }
header strong { font:600 28px var(--psl-font-display); letter-spacing:-.07em; }
header h1 { font:400 clamp(1.6rem,3vw,2.4rem)/1.2 var(--psl-font-display); letter-spacing:-.04em; margin:14px 0 8px; }
header p, footer p { margin:8px 0; color:var(--psl-muted); }
nav, nav div { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
nav { margin-top:18px; gap:16px; }
nav button, nav select { min-height:44px; font:500 15px var(--psl-font-body); padding:8px 16px; border:1px solid #8b8074; border-radius:999px; background:transparent; color:inherit; cursor:pointer; }
nav label { font-size:15px; }
nav select { padding-right:8px; }
nav button[aria-pressed=true] { background:var(--psl-ink); color:var(--psl-canvas); border-color:var(--psl-ink); }
nav button:focus-visible, #sample:focus-visible { outline:2px solid var(--psl-ink); outline-offset:3px; }
#sample:disabled { opacity:.55; cursor:default; }
#app { min-height:420px; }
footer { border-top:1px solid var(--psl-line); padding:20px 0 44px; margin-top:32px; }
summary { font-weight:550; cursor:pointer; padding:8px 0; }
@media(max-width:600px) {
  header { padding-top:14px; }
  nav { gap:8px; }
  nav button, #sample { padding:6px 12px; }
  header p { font-size:15px; }
}
</style>
</head>
<body>
<header lang="en">
<strong>pluma</strong>
<h1>Gift and session pass review</h1>
<p>Try both <code>/member-card/</code> flows offline. Use sample details. Requests, emails and payments are simulated.</p>
<nav aria-label="Review controls">
<div role="group" aria-label="Request type">
<button data-flow="gift">Gift</button>
<button data-flow="self">For me</button>
</div>
<div role="group" aria-label="Interface language">
<button data-language="en">English</button>
<button data-language="es">Español</button>
</div>
<button id="restart">Restart</button>
<button id="sample" disabled>Fill sample details</button>
<label>Simulated result
<select id="scenario">
<option value="sent">Email sent</option>
<option value="queued">Email queued</option>
<option value="editable">Correctable error</option>
<option value="uncertain">Unconfirmed request</option>
</select></label>
</nav>
</header>
<main id="app"></main>
<footer lang="en">
<details open>
<summary>What to review</summary>
<p>Choose sessions and duration, then personalize a design. Fill sample details populates empty fields on the current step. Switching paths or language in the toolbar starts over.</p>
<p>Gift supports separate confirmation and delivery languages. Try direct delivery, a group gift and a preferred date. For me offers a single email language and a choice about similar-service emails.</p>
<p>Use Edit on the review screen. For a correctable error, review the details and resubmit. For an unconfirmed request, retry the same order. Both scenarios succeed on the second attempt.</p>
</details>
<details>
<summary>Verification and bundle size</summary>
<p>All 87 website tests passed. Eight offline comparisons matched the deployed order payloads across both paths, English and Spanish, and 390px and 1280px layouts.</p>
<p>Checks covered seven gift prices, four pass prices, five designs, direct delivery, group copies, review edits and duplicate prevention. An uncertain retry reused the original order and key. A corrected request used a new key.</p>
<p>Chrome ran both complete previews at 320px, 390px and 1280px. Automated accessibility scans found zero violations on the tested desktop screens. Screen-reader and physical-device checks remain pending.</p>
<p>Compared with the deployed website, the shared entry point adds 21.21 kB of JavaScript and 0.51 kB of CSS in Vite’s gzip estimates. The embedded media belongs to this offline report.</p>
</details>
<details>
<summary>Implementation</summary>
<p>The website wizard uses shared React Aria fields, choices, checkbox and actions. Native selectors handle colours, email languages and the delivery date. The preview uses the website validation and review logic with simulated verification and submission. External links are inactive.</p>
</details>
</footer>
<script>${script.code.replace(/<\/script/gi, "<\\/script")}</script>
</body></html>`;
writeFileSync(resolve("../../../outputs/pluma-design-system-phase3/voucher-flows.html"), html);
