// Plays one full game in a headless browser and saves stills and a film of it.
// Usage: node tests/browser_check.mjs <url> <outdir>   (needs Google Chrome and npm install)
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const [url = "http://localhost:8765/", out = "captures"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu", "--mute-audio"] });
const errors = [];

async function play(name, viewport, film) {
  const context = await browser.newContext({ viewport, ...(film && { recordVideo: { dir: out, size: viewport } }) });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${url}?game=0`);
  await page.waitForSelector("#start:not([disabled])", { timeout: 30000 });
  const pause = (ms) => page.waitForTimeout(film ? ms : 100);
  await pause(3000);
  await page.screenshot({ path: `${out}/${name}-intro.png` });
  await page.click("#start");
  for (let round = 1; round <= 3; round++) {
    await pause(2000);
    const answer = await page.evaluate(() => window.smokeline.level.answer);
    const box = await page.locator("#board").boundingBox();
    // Round 2 leaves one smoke out, so the film shows a failed run and the reveal.
    const used = round === 2 ? answer.slice(1) : answer;
    for (const [x, y] of used) {
      await page.mouse.click(box.x + (x / 100) * box.width, box.y + (y / 100) * box.height);
      await pause(1200);
    }
    await page.screenshot({ path: `${out}/${name}-r${round}-place.png` });
    await page.click("#go");
    await page.waitForFunction(() => window.smokeline.phase === "result", null, { timeout: 20000 });
    await pause(1800);
    await page.screenshot({ path: `${out}/${name}-r${round}-result.png` });
    const { open, kept } = await page.evaluate(() => ({ open: window.smokeline.angles.length, kept: window.smokeline.survivors }));
    if (round !== 2 && (open !== 0 || kept !== 5)) errors.push(`round ${round}: solver answer left ${open} open`);
    if (round === 2) {
      if (open === 0) errors.push("round 2: one smoke short should leave an angle");
      await page.click("#reveal");
      await pause(3500);
      await page.screenshot({ path: `${out}/${name}-reveal.png` });
    }
    await page.click("#go");
  }
  await page.fill("#initials", "abc");
  await page.click("#sign button");
  await pause(3000);
  await page.screenshot({ path: `${out}/${name}-end.png` });
  const top = await page.textContent("#top-end");
  if (!top.includes("ABC")) errors.push("score not saved");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  if (wide) errors.push(`${name}: horizontal scroll`);
  await context.close();
}

await play("phone", { width: 390, height: 780 }, false);
await play("booth", { width: 1280, height: 720 }, true);
await browser.close();
console.log(errors.length ? errors.join("\n") : "ok");
process.exit(errors.length ? 1 : 0);
