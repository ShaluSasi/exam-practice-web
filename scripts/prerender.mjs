// Puts the landing page into the built index.html, so a first-time visitor sees it as
// soon as the page and its styles arrive, before the app's scripts have loaded.
// Runs after `vite build`. index.html decides when it shows; React then takes its place.
import { readFileSync, writeFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { createServer } from "vite";

const FILE = "dist/client/index.html";
const SLOT = "<!--landing-->";

// The little of a browser that the app's modules touch while loading: a first visit to "/".
const nothing = () => undefined;
const browser = {
  location: { pathname: "/", search: "", origin: "https://localhost" },
  history: { state: null, replaceState: nothing },
  localStorage: { getItem: () => null, setItem: nothing, removeItem: nothing },
  // Reduced motion: the looping animations are left out of the still page.
  matchMedia: (query) => ({ matches: query.includes("reduced-motion"), addEventListener: nothing, removeEventListener: nothing }),
  addEventListener: nothing,
  removeEventListener: nothing,
};

const page = readFileSync(FILE, "utf8");
if (page.split(SLOT).length !== 2) throw new Error(`${FILE} must contain ${SLOT} once; run this right after vite build`);

const server = await createServer({
  configFile: false,
  plugins: [react()],
  define: { __APP_BUILD__: "0" },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: "custom",
  logLevel: "error",
});
try {
  Object.assign(globalThis, { window: Object.assign(Object.create(globalThis), browser), localStorage: browser.localStorage });
  const { renderLanding } = await server.ssrLoadModule("/src/prerender.tsx");
  const html = renderLanding();
  if (!html.includes("<h1")) throw new Error("The landing page came out without its heading");
  writeFileSync(FILE, page.replace(SLOT, () => html));
  console.log(`Landing page added to ${FILE} (${(html.length / 1024).toFixed(1)} kB)`);
} finally {
  await server.close();
}
process.exit(0);
