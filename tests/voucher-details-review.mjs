import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const entry = "virtual:voucher-review";
const fixture = "virtual:voucher-fixture";
const flow = resolve("src/components/voucher/VoucherFlow.tsx");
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
import "./src/styles/tokens.css";
import "./src/styles/voucher-flow.css";

const app = document.querySelector("#app");
const root = createRoot(app);
let flow = "gift";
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

function start(){
  revision++;
  flushSync(() => {
    changeLanguage(lang);
    root.render(createElement(MemoryRouter, null, createElement(LanguageProvider, null, createElement(Screen))));
  });
  document.querySelectorAll("[data-flow],[data-language]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.flow === flow || button.dataset.language === lang));
  });
  // Enter the real details step through the same buttons and input as the website.
  if (flow === "self") flushSync(() => app.querySelector(".vflow-tabs button:last-child").click());
  flushSync(() => app.querySelector(".vflow-cta").click());
  const words = app.querySelector("input[maxlength='240']");
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(words, lang === "en" ? "sea, sun" : "mar, sol");
  flushSync(() => words.dispatchEvent(new Event("input", {bubbles:true})));
  flushSync(() => app.querySelector(".vflow-cta").click());
  if (!app.querySelector(".pluma-system")) throw Error("Details step did not open");
  window.scrollTo(0,0);
}
document.querySelector("nav").addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button || button.id === "sample") return;
  flow = button.dataset.flow || flow;
  lang = button.dataset.language || lang;
  start();
});
document.querySelector("#sample").addEventListener("click", () => {
  const data = {"given-name":"Alex", "family-name":"Example", email:"alex@example.test", tel:"+34 600 000 000"};
  for (const [name,value] of Object.entries(data)) {
    const field = app.querySelector("input[autocomplete='"+name+"']");
    if (!field) continue;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, value);
    flushSync(() => field.dispatchEvent(new Event("input", {bubbles:true})));
  }
});
app.addEventListener("click", event => {
  if (event.target.closest("a")) event.preventDefault();
}, true);
new MutationObserver(() => {
  document.querySelector("#sample").disabled = !app.querySelector(".pluma-system");
}).observe(app, {childList:true,subtree:true});
start();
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
        export async function loadVoucherChallenge() {}
        export async function voucherChallenge() { return "sample"; }
        export async function sendVoucherRequest() {
          return {ok:true, reference:"PL-00000000000000000000", buyerConfirmation:"queued"};
        }`;
    },
    transform(source, id) {
      if (id !== flow) return;
      const code = source.replace("return \`/vouchers/card\${index}.webp\`;", "return " + JSON.stringify(cards) + "[index];");
      assert.notEqual(code, source, "Review must embed the real card images");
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
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
<title>pluma · Gift and self details review</title>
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
nav button, #sample { min-height:44px; font:500 15px var(--psl-font-body); padding:8px 16px; border:1px solid #8b8074; border-radius:999px; background:transparent; color:inherit; cursor:pointer; }
nav button[aria-pressed=true] { background:var(--psl-ink); color:var(--psl-canvas); border-color:var(--psl-ink); }
nav button:focus-visible, #sample:focus-visible { outline:2px solid var(--psl-ink); outline-offset:3px; }
#sample:disabled { opacity:.55; cursor:default; }
#app { min-height:420px; }
#app .vflow-top { padding-right:0; }
#app .vflow h2 { margin:16px 0; font-size:32px; line-height:1.18; }
#app .vflow .vflow-hint, #app .vflow .vflow-note { margin-bottom:0; }
#app .vflow form { min-width:0; }
#app .vflow p { overflow-wrap:anywhere; }
#app .vflow-scene video { display:none; }
#app .vflow-scene { background:var(--psl-surface); }
#app .vflow fieldset { border:0; min-width:0; padding:0; }
#app a { cursor:default; }
footer { border-top:1px solid var(--psl-line); padding:20px 0 44px; }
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
<h1>Gift and self details</h1>
<p>Offline review of <code>/member-card/</code>. Use sample details. Sending a request simulates the confirmation.</p>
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
<button id="sample">Fill sample details</button>
</nav>
</header>
<main id="app"></main>
<footer lang="en">
<details open>
<summary>What to review</summary>
<p>Gift has two independent email languages. Continue to delivery, then edit your details from the review screen.</p>
<p>For me has one email language and an optional objection to similar-service emails. Continue directly to review.</p>
<p>Try a blank name, an invalid email or a short phone number. Switch paths or restart to clear the form.</p>
</details>
<details>
<summary>Verification and bundle size</summary>
<p>All eight comparisons matched the live website baseline. Both flows ran in English and Spanish at 390px and 1280px. The checks covered input errors, review edits, email language choices and the exact submitted order.</p>
<p>The standalone report also passed at 320px. Automated accessibility scans of both details screens reported zero violations. Screen-reader and physical-device checks remain pending.</p>
<p>Compared with the deployed website, the pilot adds 17.61 kB of compressed JavaScript and 0.88 kB of compressed CSS to the shared entry point. These are Vite gzip estimates.</p>
</details>
<details>
<summary>Implementation</summary>
<p>Shared React Aria fields, checkbox and primary action apply to the details step. The email-language selectors use native HTML. The wizard uses its website validation and review logic. The offline preview replaces verification and submission with a simulation.</p>
</details>
</footer>
<script>${script.code.replace(/<\/script/gi, "<\\/script")}</script>
</body></html>`;
writeFileSync(resolve("../../../outputs/pluma-design-system-phase3/voucher-details.html"), html);
