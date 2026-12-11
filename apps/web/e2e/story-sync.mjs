/**
 * Real-browser check of story progress sync across two devices (production build; stub API with STUB_ALL_SLUGS=1).
 *   node e2e/story-sync.mjs http://localhost:3100
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const base = process.argv[2] ?? "http://localhost:3100";
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  - " + detail : ""}`);
};
const email = `sync${Date.now()}@example.com`;
const password = "Correct-Horse-9!";
const browser = await chromium.launch();

async function signIn(page, register) {
  if (register) {
    await page.goto(`${base}/register`);
    await page.getByLabel("Name").fill("Grace Hopper");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("checkbox", { name: /accept the terms/ }).check();
    await page.getByRole("button", { name: /create account|register|sign up/i }).click();
  } else {
    await page.goto(`${base}/login`);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: /sign in|log in/i }).click();
  }
  await page.waitForURL((u) => !/\/(login|register)/.test(u.pathname), { timeout: 15000 });
}
const get = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);

// Device A: watch two stories offline-first, then sign up. The progress goes to the account.
const a = await (await browser.newContext()).newPage();
const errors = [];
a.on("pageerror", (e) => errors.push(e.message));
await a.goto(`${base}/stories`);
await a.evaluate(() => {
  localStorage.setItem("av-stories-watched", JSON.stringify(["binary-search", "bubble-sort"]));
  localStorage.setItem("av-chapters-passed", JSON.stringify(["Sorting"]));
});
await signIn(a, true);
await a.waitForTimeout(2500);

// Device B: a different browser with its own progress; signing in merges both ways.
const b = await (await browser.newContext()).newPage();
b.on("pageerror", (e) => errors.push(e.message));
await b.goto(`${base}/stories`);
await b.evaluate(() => localStorage.setItem("av-stories-watched", JSON.stringify(["linear-search"])));
await signIn(b, false);
await b.goto(`${base}/stories`);
await b.waitForTimeout(2500);
const watchedB = JSON.parse((await get(b, "av-stories-watched")) ?? "[]");
check("device B receives the stories watched on device A", watchedB.includes("binary-search") && watchedB.includes("bubble-sort"), watchedB.join(","));
check("device B keeps its own story", watchedB.includes("linear-search"));
check("device B receives the passed chapter", (await get(b, "av-chapters-passed"))?.includes("Sorting") === true);
await b.getByTestId("stories-progress").waitFor();
check("the Stories page shows the merged count", /^[3-9]\d* of/.test(await b.getByTestId("stories-progress").innerText()) || /^3 of/.test(await b.getByTestId("stories-progress").innerText()), await b.getByTestId("stories-progress").innerText());

// A change made on B while signed in reaches the account and then device A.
await b.evaluate(() => {
  const have = JSON.parse(localStorage.getItem("av-stories-watched") ?? "[]");
  localStorage.setItem("av-stories-watched", JSON.stringify([...have, "merge-sort"]));
  window.dispatchEvent(new window.Event("av-story-progress"));
});
await b.waitForTimeout(3000);
await a.reload();
await a.waitForTimeout(2500);
check("a story watched on device B shows up on device A", (await get(a, "av-stories-watched"))?.includes("merge-sort") === true);

// Sign-out clears the local copy so the next person on a shared device starts clean.
await b.goto(`${base}/`);
await b.getByRole("button", { name: /Account menu for/ }).click();
await b.getByRole("button", { name: "Sign out" }).click();
await b.waitForTimeout(1500);
check("signing out clears the progress kept in that browser", (await get(b, "av-stories-watched")) === null);
check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
console.log(failed === 0 ? "all story-sync checks passed" : `${failed} story-sync check(s) FAILED`);
process.exit(failed === 0 ? 0 : 1);
