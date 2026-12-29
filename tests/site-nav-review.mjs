import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const entry = "virtual:site-navigation";
const embed = (path, type) => "data:" + type + ";base64," + readFileSync(path).toString("base64");
const icons = Object.fromEntries(["wordmark", "feather-nav", "feather", "logo-ink", "menu-01"].map(name => [
  name + ".svg", embed("public/pluma-hero/assets/" + name + ".svg", "image/svg+xml"),
]));
const fonts = ["Parkinsans", "Instrument Sans"].map(family => {
  const name = family.toLowerCase().replace(" ", "-");
  const url = embed("voucher-staging/app/public/" + name + ".woff2", "font/woff2");
  return '@font-face{font-family:"' + family + '";font-weight:300 800;src:url(' + url + ')}';
}).join("\n");

const review = `
import {createElement as h} from "react";
import {createRoot} from "react-dom/client";
import {MemoryRouter, useLocation} from "react-router-dom";
import {LanguageProvider, useLanguage} from "./src/context/LanguageContext";
import {BookingModalProvider} from "./src/components/BookingModal";
import {SiteNav} from "./src/components/SiteNav";
import {DurationChoice} from "./src/components/DurationChoice";
import "tailwindcss/preflight.css";
import "./src/styles/tokens.css";
import "./src/styles/pluma-studio.css";
import "./src/styles/pluma-studio-overrides.css";
import "./src/pluma-hero/hero.css";

const routes = {"/":"home","/about":"about","/reviews":"reviews","/retreats":"events","/pricing":"pricing","/member-card":"bonos"};
function Preview() {
  const {t, language} = useLanguage();
  const {pathname} = useLocation();
  const es = language === "es";
  const sessions = pathname === "/" || pathname === "/pricing";
  return h(BookingModalProvider, null, h(SiteNav), h("main", {className:"psl psl--bottom-nav"},
    h("section", {className:"psl-container review"},
      h("p", null, es ? "Prueba local de navegación" : "Local navigation review"),
      h("h1", null, t("nav." + routes[pathname])),
      h("p", null, es ? "Cambia de idioma y abre el menú. Las citas son simuladas." : "Switch languages and open the menu. Appointments are simulated.")
    ),
    sessions ? h(DurationChoice) : null
  ));
}
createRoot(document.querySelector("#app")).render(h(MemoryRouter, null, h(LanguageProvider, null, h(Preview))));
`;

const {output} = await build({
  configFile: false,
  publicDir: false,
  define: {
    "import.meta.env.VITE_PLUMA_NATIVE_BOOKING": JSON.stringify("true"),
    "import.meta.env.VITE_READY_RETREATS": JSON.stringify("true"),
  },
  plugins: [react(), {
    name: "navigation-review",
    resolveId(id) { if (id === entry) return "\0" + entry; },
    load(id) { if (id === "\0" + entry) return review; },
    transform(source, id) {
      if (!id.endsWith("/SiteNav.tsx")) return;
      const code = source.replace("return `${ASSET_BASE}${file}`;", "return " + JSON.stringify(icons) + "[file];");
      assert.notEqual(code, source);
      return code;
    },
  }],
  build: {
    write: false,
    cssCodeSplit: false,
    rollupOptions: {input:entry, output:{format:"iife", inlineDynamicImports:true}},
  },
});
const script = output.find(asset => asset.type === "chunk");
const css = output.find(asset => asset.fileName.endsWith(".css"));
assert.ok(script.modules[resolve("src/components/SiteNav.tsx")]);
assert.ok(script.modules[resolve("src/components/SessionCards.tsx")]);
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
<title>pluma · Navigation and session cards</title>
<style>
${fonts}
${css.source}
body {background:var(--psl-canvas);color:var(--psl-ink);font:400 16px/1.5 var(--psl-font-body)}
.review {padding-block:80px 24px}
.review h1 {font:400 clamp(32px,5vw,56px)/1.15 var(--psl-font-display);margin:12px 0}
</style></head><body><div id="app"></div>
<script>
window.fetch = async (input, options) => {
  const action = new URL(input).pathname.split("/").pop();
  const data = JSON.parse(options.body);
  if (action === "slots") {
    const times = [];
    for(let i=1;i<=30;i++) {
      const day=new Date();
      day.setUTCDate(day.getUTCDate()+i);
      day.setUTCHours(12,0,0,0);
      if(day.toISOString().slice(0,7)===data.month) times.push(day.toISOString());
    }
    return Response.json({times});
  }
  if (action === "book" || action === "status") return Response.json({...data,state:"confirmed"});
  if (action === "manage-link") return Response.json({mailEnabled:false});
  throw new Error("Offline review");
};
${script.code.replace(/<\/script/gi,"<\\/script")}
</script></body></html>`;
writeFileSync(resolve("../../../outputs/pluma-design-system-phase3/navigation.html"),html);
