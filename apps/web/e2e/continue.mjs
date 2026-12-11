/**
 * Real-browser check of the "Continue where you left off" card on Home
 * (production build; stub API with STUB_ALL_SLUGS=1).
 *   node e2e/continue.mjs http://localhost:3100 [screenshot-dir]
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const base = process.argv[2] ?? "http://localhost:3100";
const out = process.argv[3] ?? "/tmp";
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  - " + detail : ""}`);
};
const axePath = require.resolve("axe-core/axe.min.js");
async function axeCheck(page, name) {
  if (!(await page.evaluate(() => typeof window.axe)).startsWith("object")) await page.addScriptTag({ path: axePath });
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa"] })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" ; ")}`));
    check(`${name} (${theme} theme) has no accessibility or contrast violations`, r.length === 0, r.join(" | "));
  }
  await page.evaluate(() => { delete document.documentElement.dataset.theme; });
}
const browser = await chromium.launch();
for (const [label, viewport] of [["desktop", { width: 1280, height: 900 }], ["phone", { width: 375, height: 800 }]]) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(m.text()); });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.goto(`${base}/home`);
  await page.getByRole("heading", { name: /Welcome/ }).waitFor();
  await page.waitForTimeout(600);
  check(`${label}: a brand-new learner sees no Continue card`, (await page.getByTestId("continue-card").count()) === 0);
  await page.goto(`${base}/algorithms/bubble-sort`);
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  await page.waitForTimeout(500);
  await page.goto(`${base}/home`);
  const card = page.getByTestId("continue-card");
  await card.waitFor({ timeout: 8000 });
  check(`${label}: after opening Bubble Sort the card offers to resume it`, (await card.getByTestId("continue-last").textContent())?.includes("Bubble Sort") === true);
  check(`${label}: the card says when it was opened`, /opened today/.test((await card.textContent()) ?? ""));
  check(`${label}: the card also offers the next journey story`, (await card.getByTestId("continue-next-story").count()) === 1);
  check(`${label}: no sideways scrolling on Home`, (await overflow()) <= 0, String(await overflow()));
  await page.screenshot({ path: `${out}/continue-${label}.png` });
  await axeCheck(page, `${label}: Home with the Continue card`);
  await card.getByTestId("continue-last").click();
  await page.waitForURL("**/algorithms/bubble-sort");
  check(`${label}: Resume goes back to the algorithm`, true);
  // clearing learning data on this device forgets where the learner was, too
  await page.goto(`${base}/settings`);
  await page.getByRole("button", { name: /^Clear/ }).first().click();
  await page.getByRole("button", { name: "Yes, clear it" }).click();
  await page.goto(`${base}/home`);
  await page.getByRole("heading", { name: /Welcome/ }).waitFor();
  await page.waitForTimeout(600);
  check(`${label}: clearing learning data on the device removes the Continue card`, (await page.getByTestId("continue-card").count()) === 0);
  check(`${label}: no page or console errors`, problems.length === 0, problems.slice(0, 2).join(" | "));
  await ctx.close();
}
await browser.close();
console.log(failed === 0 ? "all continue-card checks passed" : `${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
