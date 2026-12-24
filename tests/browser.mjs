import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";
const base = process.env.SITE_URL;
const server = base
  ? null
  : await preview({
      root: "web",
      build: { outDir: "../dist/site" },
      preview: { host: "127.0.0.1", port: 4857, strictPort: true },
    });
const url = base || "http://127.0.0.1:4857/";
const b = await chromium.launch(process.env.EDGE ? { channel: "msedge" } : {});
try {
  const errors = [];
  for (const width of [1440, 390]) {
    const page = await b.newPage({
      viewport: { width, height: width === 390 ? 844 : 900 },
      isMobile: width === 390,
      hasTouch: width === 390,
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 140));
    });
    page.setDefaultTimeout(10000);
    // A cold fragment visit must survive the change from static to pinned story.
    const checkout = new URL("#try", url).href;
    await page.goto(checkout);
    await page.waitForSelector("#story[data-step]");
    const start = page.getByRole("button", { name: "Start checkout" });
    await start.waitFor();
    const checkCheckout = async () => {
      assert.equal(page.url(), checkout);
      await page.waitForFunction(() => {
        const top = document.querySelector("#try").getBoundingClientRect().top;
        return Math.abs(top - 70) < 2;
      });
      const box = await start.boundingBox();
      console.log(width, "checkout button", box.y);
      assert.ok(box.y > 0 && box.y + box.height <= page.viewportSize().height);
    };
    await checkCheckout();
    await page.locator('a[href="#story"]').click();
    await page.waitForFunction(() => scrollY === 0);
    await page.locator('nav a[href="#try"]').press("Enter");
    await checkCheckout();
    await page.goto("about:blank");
    const response = await page.goto(url);
    assert.equal(response.status(), 200);
    const check = async () =>
      assert.deepEqual(
        await page.evaluate(() => [
          innerWidth,
          document.documentElement.scrollWidth,
        ]),
        [width, width],
      );
    await check();
    await page.waitForSelector("canvas[data-painted]");
    await page.evaluate(() => document.fonts.ready);
    const move = async (p) => {
      await page.evaluate(
        (x) =>
          window.scrollTo({
            top:
              (document.querySelector("#story").offsetHeight - innerHeight) * x,
            behavior: "instant",
          }),
        p,
      );
      await page.waitForTimeout(780);
      await check();
    };
    for (const p of [0, 0.28, 0.53, 0.78, 1, 0]) {
      await move(p);
      const stage = await page.locator("#story").getAttribute("data-step");
      console.log(width, p, stage);
      assert.equal(Number(stage), Math.round(4 * p));
      if (process.env.SHOTS)
        await page.screenshot({
          path: `${process.env.SHOTS}/${width}-${p}.png`,
        });
    }
    const watch = page.locator("#watch");
    await watch.focus();
    await page.keyboard.press("Enter");
    await page.locator("dialog[open]").waitFor();
    await page.waitForFunction(() => {
      const v = document.querySelector("video");
      if (innerWidth > 650) v.textTracks[0].mode = "showing";
      return (
        v.currentTime > 0.25 &&
        v.videoWidth === 1280 &&
        v.textTracks[0].cues?.length === 8
      );
    });
    const props = await page.locator("video").evaluate(async (v) => {
      v.pause();
      const wait = new Promise((resolve) =>
        v.addEventListener("seeked", resolve, { once: true }),
      );
      v.currentTime = 32;
      await wait;
      return {
        cue: v.textTracks[0].activeCues[0]?.text,
        duration: v.duration,
        error: v.error?.code,
        width: v.videoWidth,
      };
    });
    console.log(props);
    assert.equal(props.duration, 48);
    assert.match(props.cue, /transaction ID/);
    assert.ok(!props.error);
    if (width < 650) {
      await page.waitForFunction(() =>
        document
          .querySelector("#caption")
          ?.textContent.includes("transaction ID"),
      );
      assert.equal(
        await page.locator("video").evaluate((v) => v.textTracks[0].mode),
        "hidden",
      );
      assert.ok(await page.locator("#caption").isVisible());
    }
    if (process.env.SHOTS)
      await page.screenshot({ path: `${process.env.SHOTS}/${width}-film.png` });
    await page.keyboard.press("Escape");
    assert.ok(
      await page.evaluate(
        () =>
          document.querySelector("video").paused &&
          document.activeElement.id === "watch",
      ),
    );
    await move(0.5);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForTimeout(300);
    assert.ok(await page.locator("#story h2").nth(1).isVisible());
    await check();
    await page.getByRole("link", { name: "Docs", exact: true }).first().click();
    await page.waitForURL("**/docs/");
    await page
      .getByText("Quickstart", { exact: true })
      .first()
      .waitFor({ state: "attached" });
    await check();
    await page
      .locator(".DocSearch-Button, .VPNavBarSearch button")
      .first()
      .click();
    await page.locator("#localsearch-input").fill("receipt");
    const hit = page
      .locator('.VPLocalSearchBox a[href*="recovery"]:visible')
      .filter({ hasText: "Receipt recovery" })
      .first();
    await hit.click();
    await page.waitForURL(/docs\/recovery/);
    await page.locator("h1").filter({ hasText: "Receipt recovery" }).waitFor();
    await check();
    await page.close();
  }
  const fallback = await b.newPage({
    viewport: { width: 320, height: 680 },
    javaScriptEnabled: false,
  });
  await fallback.goto(url);
  assert.ok(
    await fallback.locator(".art img").evaluate((i) => i.naturalWidth > 0),
  );
  assert.equal(await fallback.locator("article:visible").count(), 5);
  assert.equal(
    await fallback.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  await fallback.close();
  const calm = await b.newPage({
    viewport: { width: 375, height: 720 },
    reducedMotion: "reduce",
    colorScheme: "dark",
  });
  await calm.goto(url);
  await calm.getByRole("button", { name: "Start checkout" }).waitFor();
  assert.equal(await calm.locator("article:visible").count(), 5);
  assert.equal(await calm.locator("#chapters").isVisible(), false);
  assert.equal(
    await calm.evaluate(() => document.documentElement.scrollWidth),
    375,
  );
  assert.ok(
    await calm.locator(".brand img").evaluate((i) => i.naturalWidth > 0),
  );
  assert.equal(await calm.locator("#payments a").count(), 2);
  assert.equal(
    await calm
      .locator('nav a[href^="https://github.com"]')
      .getAttribute("href"),
    "https://github.com/SourceSenseiTheRealOne/tillbeam",
  );
  await calm.close();
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await server?.close();
}
