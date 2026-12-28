import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const fixture = resolve("src/design-system/booking-fixture.ts");
const { output } = await build({
  configFile: false,
  publicDir: false,
  plugins: [react()],
  resolve: { alias: { "../lib/nativeBookingApi": fixture } },
  build: {
    write: false,
    cssCodeSplit: false,
    rollupOptions: {
      input: resolve("src/design-system/catalogue.tsx"),
      output: { format: "iife", inlineDynamicImports: true },
    },
  },
});

const script = output.find(asset => asset.type === "chunk");
const css = output.find(asset => asset.fileName.endsWith(".css"));
assert.ok(script.modules[fixture], "Missing synthetic booking adapter");
assert.ok(!Object.keys(script.modules).some(path => path.endsWith("/nativeBookingApi.ts")));
assert.doesNotMatch(script.code, /public-booking\/v1/);
const fonts = ["Parkinsans", "Instrument Sans"].map(family => {
  const name = family.toLowerCase().replace(" ", "-");
  const data = readFileSync("voucher-staging/app/public/" + name + ".woff2").toString("base64");
  return '@font-face{font-family:"' + family + '";font-weight:300 800;src:url(data:font/woff2;base64,' + data + ')}';
}).join("\n");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
<title>pluma · Booking design review</title>
<style>${fonts}\n${css.source}</style>
</head>
<body>
<div id="root"></div>
<script>${script.code.replace(/<\/script/gi, "<\\/script")}</script>
</body>
</html>`;
const directory = resolve("../../../outputs/pluma-design-system-phase3");
mkdirSync(directory, { recursive: true });
writeFileSync(resolve(directory, "index.html"), html);
console.log(directory + "/index.html");
