// Produce a single document that works directly from disk, including fonts.
import { build } from "esbuild";
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
const read = (path) => readFileSync("public/" + path, "utf8");
const data = (path, type) =>
  "data:" +
  type +
  ";base64," +
  readFileSync("public/" + path).toString("base64");
const art = Object.fromEntries(
  readdirSync("public/art").map((file) => [
    file.split(".")[0],
    data("art/" + file, "image/webp"),
  ]),
);
const css = read("style.css")
  .replace(
    /url\(["']?\/(fonts\/[^"')]+)["']?\)/g,
    (_, path) => "url(" + data(path, "font/ttf") + ")",
  )
  .replace(
    /url\(["']?\/art\/(\w+)\.webp["']?\)/g,
    (_, name) => "var(--art-" + name + ")",
  );
const script = (
  await build({
    entryPoints: ["public/rush.js"],
    bundle: true,
    format: "iife",
    minify: true,
    write: false,
  })
).outputFiles[0].text;
const html = read("index.html")
  .replace(/<link\b[^>]*>/g, "")
  .replace(
    "</head>",
    () => `<!--\n${read("fonts/OFL.txt")}\n--><style>${css}</style></head>`,
  )
  .replaceAll('src="/art/logo.webp"', "data-logo")
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () => `<script>
 globalThis.crumbArt=${JSON.stringify(art)};
 for(const [id,src] of Object.entries(crumbArt))document.documentElement.style.setProperty('--art-'+id,'url('+src+')');
 for(const img of document.querySelectorAll('[data-logo]'))img.src=crumbArt.logo;
 ${script}
 </script>`,
  );
mkdirSync("dist", { recursive: true });
writeFileSync("dist/Crumb-Rush.html", html);
