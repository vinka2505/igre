// Gradi sve igre iz mape games/ u mapu _site/ i slaže početnu stranicu.
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync, cpSync, rmSync } from "node:fs";
import { execSync } from "node:child_process";

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
rmSync("_site", { recursive: true, force: true });
mkdirSync("_site");
const cards = [];
for (const d of readdirSync("games", { withFileTypes: true }).filter(d => d.isDirectory())) {
  const dir = `games/${d.name}`;
  if (existsSync(`${dir}/package.json`)) {
    execSync("npm ci && npm run build", { cwd: dir, stdio: "inherit" });
    cpSync(`${dir}/dist`, `_site/${d.name}`, { recursive: true });
  } else cpSync(dir, `_site/${d.name}`, { recursive: true });
  const info = existsSync(`${dir}/game.json`) ? JSON.parse(readFileSync(`${dir}/game.json`, "utf8")) : {};
  cards.push(`<a href="./${encodeURIComponent(d.name)}/"><h2>${esc(info.naziv ?? d.name)}</h2><p>${esc(info.opis ?? "")}</p></a>`);
}
writeFileSync("_site/index.html", readFileSync("hub/index.html", "utf8").replace("<!--IGRE-->", cards.join("\n")));
