/**
 * Real-browser check of level, streak, badges and certificates (needs the stub API started with STUB_ALL_SLUGS=1).
 *   node e2e/engagement.mjs http://localhost:3100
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

const axePath = require.resolve("axe-core/axe.min.js");
const browser = await chromium.launch();
/** Runs axe (including colour contrast) on the current page in the light and the dark theme. */
async function axeCheck(page, name) {
  if (!(await page.evaluate(() => typeof window.axe)).startsWith("object")) await page.addScriptTag({ path: axePath });
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa"] })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" ; ")}`));
    check(`${name} (${theme} theme) has no accessibility or contrast violations`, r.length === 0, r.join(" | "));
  }
}

/** Creates a public link for the certificate on the current page, checks what a visitor sees, then stops sharing. */
async function shareLinkFlow(page, label, titleRe) {
  await page.getByTestId("share-link-create").click();
  await page.getByTestId("share-link-url").waitFor();
  const url = await page.getByTestId("share-link-url").inputValue();
  check(`${label}: a public link is created`, /\/shared-certificate\?c=[A-Za-z0-9_-]{22}$/.test(url), url);
  const visitor = await browser.newContext({ viewport: { width: 375, height: 800 } });
  const v = await visitor.newPage();
  const vProblems = [];
  v.on("pageerror", (e) => vProblems.push(String(e)));
  await v.goto(url);
  await v.getByTestId("shared-title").waitFor();
  check(`${label}: a visitor without an account sees the certificate`, titleRe.test(await v.getByTestId("shared-title").innerText()));
  check(`${label}: the name is hidden unless chosen`, (await v.getByTestId("shared-name").innerText()) === "An AlgoMigo learner");
  const text = await v.locator("body").innerText();
  check(`${label}: the public page shows no email or private details`, !/example\.com|Hopper/.test(text));
  check(`${label}: the public page is kept out of search and referrers`, (await v.locator('meta[name="robots"]').getAttribute("content"))?.includes("noindex") && (await v.locator('meta[name="referrer"]').getAttribute("content")) === "no-referrer");
  check(`${label}: the public page has no sideways scroll`, (await v.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0);
  await axeCheck(v, `${label}: public certificate page`);
  await page.getByTestId("share-link-name").check();
  await page.getByTestId("share-link-create").click();
  await page.getByText("Link updated.").waitFor();
  await v.reload();
  await v.getByTestId("shared-title").waitFor();
  check(`${label}: choosing to show the name shows it`, (await v.getByTestId("shared-name").innerText()) === "Grace Hopper");
  await page.getByTestId("share-link-stop").click();
  await page.getByText(/no longer works/).waitFor();
  await v.reload();
  await v.getByRole("heading", { name: "This link is not available" }).waitFor();
  check(`${label}: stopping sharing ends the link`, true);
  check(`${label}: no visitor page errors`, vProblems.length === 0, vProblems.join(" | "));
  await visitor.close();
}

for (const [label, viewport] of [["desktop", { width: 1200, height: 900 }], ["phone", { width: 375, height: 800 }]]) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problems.push(m.text()); });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const email = `grace-${label}-${Date.now()}@example.com`;

  await page.goto(`${base}/register`);
  await page.getByLabel("Name").fill("Grace Hopper");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("tr1cky-Passphrase!");
  await page.getByRole("checkbox", { name: /accept the terms/ }).check();
  await page.getByRole("button", { name: /create account|register|sign up/i }).click();
  await page.getByRole("heading", { name: "My learning" }).waitFor();

  check(`${label}: a new learner starts at level 1 with no streak`, /Level 1/.test(await page.getByTestId("level").innerText()) && /^0 days/.test(await page.getByTestId("streak").innerText()));
  check(`${label}: dashboard has no sideways scroll`, (await overflow()) <= 0, `${await overflow()}px`);

  // Locked certificate before the path is done.
  await page.goto(`${base}/paths/strings/certificate`);
  await page.getByTestId("certificate-locked").waitFor();
  check(`${label}: certificate is locked until the path is complete`, await page.getByRole("heading", { name: "Certificate not earned yet" }).isVisible());

  // Complete the first step through the real button, then the rest of the path through the API the button uses.
  await page.goto(`${base}/paths/strings`);
  const steps = await page.locator("ol > li a.font-semibold").evaluateAll((as) => as.map((a) => a.getAttribute("href").split("/").pop()));
  await page.goto(`${base}/algorithms/${steps[0]}`);
  await page.getByRole("button", { name: "Mark as complete" }).waitFor({ timeout: 15000 }).catch(async () => console.log("buttons:", await page.getByRole("button").allInnerTexts(), page.url()));
  await page.getByRole("button", { name: "Mark as complete" }).click();
  await page.getByRole("status").filter({ hasText: "Completed" }).waitFor({ timeout: 15000 });
  const token = await page.evaluate(async () => (await (await fetch("/api/v1/auth/refresh", { method: "POST", credentials: "include", headers: { "X-AlgoVision-Client": "web" } })).json()).accessToken);
  for (const slug of steps.slice(1)) {
    const status = await page.evaluate(async ([s, t]) => (await fetch(`/api/v1/algorithms/${s}/complete`, { method: "POST", headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json", "X-AlgoVision-Client": "web" }, body: "{}" })).status, [slug, token]);
    if (status !== 204) check(`${label}: completing ${slug}`, false, String(status));
  }

  await page.goto(`${base}/dashboard`);
  await page.getByTestId("engagement").waitFor();
  const xp = await page.getByTestId("xp").innerText();
  const expected = steps.length * 5 + steps.length * 20 + 100;
  check(`${label}: XP adds up (${expected})`, xp.startsWith(`${expected} XP`), xp);
  check(`${label}: no stories watched yet`, (await page.getByTestId("stories-watched").innerText()).endsWith("0"));
  await page.goto(`${base}/algorithms/linear-search`);
  await page.getByTestId("story").waitFor();
  for (let i = 0; i < 60 && (await page.getByTestId("story-moral").count()) === 0; i++) await page.keyboard.press("ArrowRight");
  check(`${label}: the story's last step shows its moral`, (await page.getByTestId("story-moral").count()) === 1);
  await page.goto(`${base}/dashboard`);
  await page.getByTestId("engagement").waitFor();
  check(`${label}: a story watched to the end is counted (5 XP for opening the algorithm and 5 for the story)`, (await page.getByTestId("stories-watched").innerText()).endsWith("1") && (await page.getByTestId("xp").innerText()).startsWith(`${expected + 10} XP`), (await page.getByTestId("xp").innerText()) + " | " + (await page.getByTestId("stories-watched").innerText()) + " | expected " + (expected + 10));
  check(`${label}: today counts as a one-day streak`, /^1 day/.test(await page.getByTestId("streak").innerText()));
  check(`${label}: badges are earned`, (await page.getByTestId("badges-earned").locator("li").count()) >= 3);
  check(`${label}: the certificate is listed`, await page.getByRole("link", { name: /Strings/ }).first().isVisible());
  check(`${label}: dashboard still has no sideways scroll`, (await overflow()) <= 0, `${await overflow()}px`);
  await page.getByText("Badges still to earn").click();
  await axeCheck(page, `${label}: dashboard`);

  await page.goto(`${base}/paths/strings/certificate`);
  await page.getByTestId("certificate").waitFor();
  check(`${label}: certificate shows the learner's name`, (await page.getByTestId("certificate-name").innerText()) === "Grace Hopper");
  check(`${label}: certificate shows a date`, /20\d\d/.test(await page.getByTestId("certificate-date").innerText()));
  check(`${label}: certificate has no sideways scroll`, (await overflow()) <= 0, `${await overflow()}px`);
  await axeCheck(page, `${label}: certificate`);
  await shareLinkFlow(page, `${label}: path certificate`, /Strings/);
  await page.emulateMedia({ media: "print" });
  check(`${label}: print view hides the buttons`, !(await page.getByRole("button", { name: /Print/ }).isVisible()));
  await page.emulateMedia({ media: "screen" });
  // The story journey certificate: locked first, earned once every story is watched and every chapter quiz passed.
  await page.goto(`${base}/stories/certificate`);
  await page.getByTestId("journey-certificate-locked").waitFor();
  check(`${label}: the journey certificate is locked at first`, /Stories watched: \d+ of 135/.test(await page.getByTestId("journey-certificate-locked").innerText()));
  await page.goto(`${base}/stories`);
  await page.getByTestId("journey").waitFor();
  const topics = await page.getByTestId("journey-chapter").locator("summary > span:first-child").allInnerTexts();
  await page.getByRole("tab", { name: "All stories" }).click();
  const ids = await page.getByTestId("stories-list").locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href").split("/").pop()));
  await page.evaluate(([i, t]) => { localStorage.setItem("av-stories-watched", JSON.stringify(i)); localStorage.setItem("av-chapters-passed", JSON.stringify(t)); }, [ids, topics.map((t) => t.replace(/^Chapter \d+: /, ""))]);
  await page.getByRole("tab", { name: "Guided journey" }).click();
  await page.reload();
  await page.getByTestId("journey-certificate-link").waitFor();
  check(`${label}: finishing the journey offers the certificate`, /finished the whole journey/.test(await page.getByTestId("journey-certificate-card").innerText()));
  await page.getByTestId("journey-certificate-link").click();
  await page.getByTestId("journey-certificate").waitFor();
  check(`${label}: the journey certificate shows the name, 135 stories and a date`, (await page.getByTestId("journey-certificate-name").innerText()) === "Grace Hopper" && /all 135 algorithm stories/.test(await page.getByTestId("journey-certificate").innerText()) && /20\d\d/.test(await page.getByTestId("journey-certificate-date").innerText()));
  check(`${label}: the journey certificate has no sideways scroll`, (await overflow()) <= 0, `${await overflow()}px`);
  await axeCheck(page, `${label}: journey certificate`);
  const card = page.getByTestId("share-card-canvas");
  await card.waitFor();
  const ink = () => card.evaluate((c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4 * 97) if (d[i] > 200 && d[i + 1] > 200) n++; return n; });
  const before = await ink();
  check(`${label}: the share card is drawn`, before > 50, String(before));
  await page.getByTestId("share-card-name").check();
  check(`${label}: ticking the name box changes the picture`, (await ink()) !== before);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("share-card-download").click()]);
  const png = await (await import("node:fs/promises")).readFile(await dl.path());
  check(`${label}: the download is a real PNG`, png.subarray(0, 4).toString("hex") === "89504e47" && png.length > 5000, `${png.length} bytes`);
  check(`${label}: the share card has no sideways scroll`, (await overflow()) <= 0, `${await overflow()}px`);
  await shareLinkFlow(page, `${label}: journey certificate`, /Story Journey/);
  check(`${label}: the public-link panel has no sideways scroll`, (await overflow()) <= 0, `${await overflow()}px`);
  check(`${label}: no page or console errors`, problems.length === 0, problems.join(" | "));
  await ctx.close();
}
await browser.close();
console.log(failed === 0 ? "all engagement checks passed" : `${failed} engagement check(s) FAILED`);
process.exit(failed === 0 ? 0 : 1);
