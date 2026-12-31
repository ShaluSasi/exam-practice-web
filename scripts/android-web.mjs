// Copies the Android build of the pages (dist/client, built with --mode android) to
// dist/android for Capacitor, leaving out what the app loads from the live site
// instead: question images (img/) and link-preview pictures (og/).
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { sep } from "node:path";

const SKIP = ["img", "og"].map((d) => `dist${sep}client${sep}${d}`);

rmSync("dist/android", { recursive: true, force: true });
cpSync("dist/client", "dist/android", {
  recursive: true,
  filter: (src) => !SKIP.some((d) => src === d || src.startsWith(d + sep)),
});

// Without viewport-fit=cover, Capacitor keeps every screen between the phone's status and navigation bars
// (its SystemBars plugin); with it, the page would run underneath them.
const page = readFileSync("dist/android/index.html", "utf8");
const fitted = page.replace(", viewport-fit=cover", "");
if (fitted === page) throw new Error("index.html: viewport-fit=cover not found; check that the app's pages stay clear of the status bar");
writeFileSync("dist/android/index.html", fitted);

console.log("dist/android ready (without img/ and og/)");
