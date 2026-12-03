// Günlük kullanım: derlenmiş (production) sunucu. Geliştirme modundan çok daha hızlı ve az bellek kullanır.
// Kaynak kod derlemeden yeniyse önce derler. Kullanım: npm run hizli  (port: PORT, varsayılan 3000)
import { spawnSync, spawn } from "node:child_process";
import { cpSync, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dist = ".next-prod";
const standalone = join(root, dist, "standalone");
const server = join(standalone, "server.js");

function newestMtime(dir) {
  let t = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    t = Math.max(t, e.isDirectory() ? newestMtime(p) : statSync(p).mtimeMs);
  }
  return t;
}

const srcTime = Math.max(newestMtime(join(root, "src")), statSync(join(root, "package.json")).mtimeMs, statSync(join(root, "next.config.ts")).mtimeMs);
const buildTime = existsSync(server) ? statSync(server).mtimeMs : 0;

if (srcTime > buildTime || process.argv.includes("--build")) {
  console.log("Derleniyor (kod değişti, 1-2 dk)...");
  const r = spawnSync("npx next build", { cwd: root, stdio: "inherit", shell: true, env: { ...process.env, NEXT_DIST_DIR: dist } });
  if (r.status !== 0) process.exit(r.status ?? 1);
  cpSync(join(root, dist, "static"), join(standalone, dist, "static"), { recursive: true });
  if (existsSync(join(root, "public"))) cpSync(join(root, "public"), join(standalone, "public"), { recursive: true });
}

// .env değerleri; yollar mutlak yapılır (sunucu kendi klasöründe çalışır)
const env = { ...process.env };
if (existsSync(join(root, ".env"))) {
  for (const line of readFileSync(join(root, ".env"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m && env[m[1]] === undefined) env[m[1]] = m[2];
  }
}
const db = env.DATABASE_URL ?? "file:../data/app.db";
if (db.startsWith("file:") && !/^file:([a-zA-Z]:|\/)/.test(db)) {
  env.DATABASE_URL = "file:" + resolve(root, "prisma", db.slice(5)).split("\\").join("/");
}
env.UPLOAD_DIR ??= join(root, "uploads");
env.PORT ??= "3000";
env.HOSTNAME ??= "0.0.0.0";

console.log(`Hazır: http://localhost:${env.PORT}`);
const child = spawn(process.execPath, [server], { cwd: standalone, stdio: "inherit", env });
child.on("exit", (code) => process.exit(code ?? 0));
