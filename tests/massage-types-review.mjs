import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const entry = "virtual:massage-types-review";
const fonts = ["Parkinsans", "Instrument Sans"].map(family => {
  const name = family.toLowerCase().replace(" ", "-");
  const data = readFileSync("voucher-staging/app/public/" + name + ".woff2").toString("base64");
  return '@font-face{font-family:"' + family + '";font-weight:300 800;src:url(data:font/woff2;base64,' + data + ')}';
}).join("\n");

const review = `
import {createElement} from "react";
import {createRoot} from "react-dom/client";
import {LanguageProvider, useLanguage} from "./src/context/LanguageContext";
import {MassageTypes} from "./src/components/MassageTypes";
import "tailwindcss/preflight.css";
import "./src/styles/tokens.css";
import "./src/styles/pluma-studio.css";
import "./src/styles/pluma-studio-overrides.css";
import "./src/styles/pluma-illustrations.css";

function Preview() {
  const {language, setLanguage} = useLanguage();
  return createElement("header", {lang:"en"},
    createElement("strong", null, "pluma"),
    createElement("p", null, "Hover over a technique to preview it. Click, tap or press Enter to keep it open. Activate it again to close it."),
    createElement("nav", {"aria-label":"Review language"},
      ["en", "es"].map(code => createElement("button", {
        key:code, lang:code, "data-language":code, "aria-pressed":language === code,
        onClick:() => setLanguage(code),
      }, code === "en" ? "English" : "Español"))
    )
  );
}

createRoot(document.querySelector("#app")).render(
  createElement(LanguageProvider, null,
    createElement(Preview),
    createElement("main", {className:"psl"}, createElement(MassageTypes)),
  )
);
`;

const { output } = await build({
  configFile: false,
  publicDir: false,
  plugins: [react(), {
    name: "offline-massage-types-review",
    resolveId(id) {
      if (id === entry) return "\0" + entry;
    },
    load(id) {
      if (id === "\0" + entry) return review;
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
assert.ok(script.modules[resolve("src/components/MassageTypes.tsx")]);
assert.ok(script.modules[resolve("src/components/illustrations/MassageIllustrations.tsx")]);
assert.equal(output.length, 2, "All assets must be inlined");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
<title>pluma · Massage techniques review</title>
<style>
${fonts}
${css.source}
body { background:var(--psl-canvas); color:var(--psl-ink); font:400 16px/1.5 var(--psl-font-body); }
header { width:var(--psl-container-width); margin:auto; padding-block:24px; border-bottom:1px solid var(--psl-line); }
header strong { font:600 28px var(--psl-font-display); letter-spacing:-.07em; }
header p { color:var(--psl-muted); margin:8px 0 16px; }
nav { display:flex; flex-wrap:wrap; gap:8px; }
nav button { min-height:44px; padding:8px 16px; border:1px solid #8b8074; border-radius:999px; cursor:pointer; }
nav button[aria-pressed=true] { color:var(--psl-canvas); background:var(--psl-ink); }
nav button:focus-visible { outline:2px solid var(--psl-ink); outline-offset:3px; }
</style>
</head>
<body>
<div id="app"></div>
<script>${script.code.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>`;
writeFileSync(resolve("../../../outputs/pluma-design-system-phase3/massage-types.html"), html);
