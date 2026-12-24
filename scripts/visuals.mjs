// Fetch only the website component, never part of the SDK package.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const base =
  "https://raw.githubusercontent.com/DavidHDev/react-bits/ba04f87985fe712174c33dc01c783c718828203b/";
const hashes = {
  "GlareHover.tsx":
    "0d9acea382c7a56cebcea377749e2a2fd902088b1a1147e79d87859f225acd51",
  "GlareHover.css":
    "556debf36792dd1a774b27f96c120494b7d2a1ed19c188f2b30faf5df31f2b35",
  "LICENSE.md":
    "4bdd1fa59a6b7d5954bc3b213dbc34e455c635a94bbcecf9293553797d0fad02",
};

const dir = "web/src/.generated";
await mkdir(dir, { recursive: true });
for (const [file, expected] of Object.entries(hashes)) {
  const digest = (b) => createHash("sha256").update(b).digest("hex");
  const dest =
    file === "LICENSE.md"
      ? "web/public/react-bits-license.txt"
      : dir + "/" + file;
  const existing = await readFile(dest).catch(() => null);
  if (existing && digest(existing) === expected && !file.endsWith(".tsx"))
    continue;
  const res = await fetch(
    base +
      (file === "LICENSE.md" ? "" : "src/ts-default/Animations/GlareHover/") +
      file,
    { signal: AbortSignal.timeout(15000) },
  );
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (!res.ok || digest(bytes) !== expected)
    throw Error("Component integrity mismatch");
  // Keep the upstream digest pinned, adapt the React component only for the site.
  await writeFile(
    dest,
    file.endsWith(".tsx")
      ? Buffer.from(bytes)
          .toString()
          .replace("'use client';", "")
          .replace("([entry]) => {", "([entry]) => { if (!entry) return;")
      : bytes,
  );
}
