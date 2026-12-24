import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const base = process.env.SITE_URL;
const server = base
  ? null
  : await preview({
      root: "web",
      build: { outDir: "../dist/site" },
      preview: { host: "127.0.0.1", port: 4862, strictPort: true },
    });
const b = await chromium.launch(process.env.EDGE ? { channel: "msedge" } : {});
try {
  const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    }),
    failures = [];
  let posts = 0,
    offlineCalls = 0,
    signing = false;
  p.on("pageerror", (e) => {
    failures.push(e.message);
    console.log(e.message.slice(0, 120));
  });
  p.on("request", (r) => {
    if (
      r.method() === "POST" &&
      r.url() === "https://horizon-testnet.stellar.org/transactions"
    )
      posts++;
    if (signing) offlineCalls++;
  });
  await p.goto(base || "http://127.0.0.1:4862/");
  p.setDefaultTimeout(7500);
  const button = (name) => p.getByRole("button", { name, exact: true });
  await p.locator('nav a[href="#try"]').click();
  await button("Start checkout").waitFor();
  if (process.env.LIVE === "1") {
    await button("Start checkout").click();
    await button("Sign offline").waitFor({ timeout: 80000 });
    assert.ok(await p.locator("#demo img").evaluate((i) => i.naturalWidth > 0));
    await p.context().setOffline(true);
    signing = true;
    await button("Sign offline").click();
    await button("Send and drop reply").waitFor();
    signing = false;
    assert.equal(offlineCalls, 0);
    await p.context().setOffline(false);
    await button("Send and drop reply").click();
    await button("Recover receipt").waitFor({ timeout: 45000 });
    assert.equal(posts, 1);
    const hash = await p.locator("#demo [data-hash]").getAttribute("data-hash");
    assert.match(hash, /^[0-9a-f]{64}$/);
    console.log("pending", hash);
    await p.reload();
    await button("Recover receipt").click();
    await p
      .getByText("Payment confirmed", { exact: true })
      .waitFor({ timeout: 32000 });
    assert.equal(
      await p.locator("#demo [data-hash]").getAttribute("data-hash"),
      hash,
    );
    assert.equal(posts, 1);
    const url = await p.locator("#demo a").first().getAttribute("href");
    assert.ok(url.includes(hash));
    const result = await (await fetch(url)).json();
    assert.equal(result._embedded.records.length, 1);
    const op = result._embedded.records[0];
    assert.equal(op.amount, "5.0000000");
    assert.equal(op.transaction_successful, true);
    assert.equal(op.asset_type, "native");
    console.log(
      "recovered",
      op.amount,
      "XLM",
      hash,
      "POSTs",
      posts,
      "offline requests",
      offlineCalls,
    );
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
  }
  assert.deepEqual(failures, []);
} finally {
  await b.close();
  await server?.close();
}
