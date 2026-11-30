/**
 * Real-browser check of the Stories page (production build; stub API running).
 *   node e2e/stories-page.mjs http://localhost:3100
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
const browser = await chromium.launch();
for (const [device, viewport] of [["desktop", { width: 1280, height: 900 }], ["phone", { width: 390, height: 800 }]]) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource|\/api\//.test(m.text()) && errors.push(m.text()));
  await page.goto(`${base}/stories`, { waitUntil: "load" });
  await page.getByTestId("journey").waitFor();
  check(`${device}: the guided journey comes first, with chapters`, (await page.getByTestId("journey-chapter").count()) >= 8);
  check(`${device}: it offers to start`, (await page.getByTestId("journey-next").innerText()) === "Start the journey");
  const firstNext = await page.getByTestId("journey-next").getAttribute("href");
  await page.getByRole("tab", { name: "All stories" }).click();
  await page.getByTestId("stories-list").waitFor();
  const total = await page.getByTestId("stories-list").locator("li").count();
  check(`${device}: every story is listed`, total >= 130, String(total));
  check(`${device}: nothing watched at first`, (await page.getByTestId("stories-progress").innerText()).startsWith("0 of"));
  await page.getByLabel("Find a story").fill("tortoise");
  const found = await page.getByTestId("stories-list").locator("li").count();
  check(`${device}: searching narrows the list`, found >= 1 && found < total, String(found));
  await page.getByLabel("Find a story").fill("zzzzqq");
  check(`${device}: no match says so`, (await page.getByText("No story matches").count()) === 1);
  await page.getByLabel("Find a story").fill("");
  await page.getByLabel("Topic").selectOption({ index: 1 });
  const some = await page.getByTestId("stories-list").locator("li").count();
  check(`${device}: the topic filter works`, some > 0 && some < total, String(some));
  await page.getByLabel("Topic").selectOption("all");
  // watch one story to the end, come back: it is ticked
  await page.goto(`${base}/algorithms/linear-search`, { waitUntil: "load" });
  await page.getByTestId("story").waitFor();
  for (let i = 0; i < 60 && (await page.getByTestId("story-moral").count()) === 0; i++) await page.keyboard.press("ArrowRight");
  await page.goto(`${base}/stories`, { waitUntil: "load" });
  await page.getByRole("tab", { name: "All stories" }).click();
  await page.getByTestId("stories-list").waitFor();
  await page.waitForTimeout(300);
  check(`${device}: a watched story is counted and ticked`, (await page.getByTestId("stories-progress").innerText()).startsWith("1 of") && (await page.getByText("✓ Watched").count()) === 1);
  await page.getByLabel("Only stories I have not watched").check();
  check(`${device}: the unwatched filter hides it`, (await page.getByTestId("stories-list").locator("li").count()) === total - 1);
  await page.getByRole("tab", { name: "Guided journey" }).click();
  const link = await page.getByTestId("journey-next").getAttribute("href");
  check(`${device}: the journey continues with a story you have not watched`, (await page.getByTestId("journey-next").innerText()) === "Continue the journey" && link !== "/algorithms/linear-search", `${firstNext} -> ${link}`);
  check(`${device}: no sideways scrolling`, !(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)));
  check(`${device}: the menu links here`, (await page.getByRole("link", { name: "Stories" }).count()) >= 1);
  check(`${device}: no page errors`, errors.length === 0, errors.join(" | "));
  await ctx.close();
}
await browser.close();
console.log(failed === 0 ? "\nALL PASSED" : `\n${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
