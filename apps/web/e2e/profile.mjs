/**
 * Real-browser check of the sign-up study details, the profile page, the avatar menu, Settings and the nav bar
 * (production build; stub API with STUB_ALL_SLUGS=1).
 *   node e2e/profile.mjs http://localhost:3100 [screenshot-dir]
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
  const email = `profile-${label}-${Date.now()}@example.com`;
  const openAccount = async () => {
    if (label === "phone") await page.getByRole("button", { name: /Menu/ }).click();
    else await page.getByTestId("account-menu-button").click();
  };

  // ---- sign-up with study details and the terms ----
  await page.goto(`${base}/register`);
  await page.getByLabel("Name").fill("Grace Hopper");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("tr1cky-Passphrase!");
  await page.getByLabel("Education level").selectOption("BACHELORS");
  await page.getByLabel("College or school").fill("KARE");
  await page.getByLabel("Branch or course").fill("Computer Science");
  await page.getByLabel("Date of birth").fill("2003-05-21");
  await page.getByLabel("Graduation year").fill("2026");
  await page.getByLabel("Kind of result").selectOption("CGPA");
  await page.getByLabel("CGPA", { exact: true }).fill("8.3");
  check(`${label}: the sign-up form has no sideways scroll`, (await overflow()) <= 0, `${await overflow()}px`);
  await page.screenshot({ path: `${out}/${label}-register.png`, fullPage: true });
  await axeCheck(page, `${label}: sign-up form`);
  await page.getByLabel("Graduation year").fill("1900");
  await page.getByRole("checkbox", { name: /accept the terms/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  check(`${label}: a bad graduation year is rejected before sending`, await page.getByText(/Enter a year between 1980 and/).isVisible());
  await page.getByLabel("Graduation year").fill("2026");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/dashboard");

  // ---- the profile page shows what was entered ----
  await openAccount();
  await page.screenshot({ path: `${out}/${label}-account-menu.png` });
  if (label === "desktop") {
    check(`${label}: the avatar shows the initials`, (await page.getByTestId("account-menu-button").innerText()) === "GH");
    check(`${label}: the account menu shows name and email`, (await page.getByText(email).isVisible()) && (await page.getByRole("link", { name: "My profile" }).isVisible()));
    await page.keyboard.press("Escape");
    check(`${label}: Escape closes the account menu`, (await page.getByTestId("account-menu-button").getAttribute("aria-expanded")) === "false");
    await page.getByTestId("account-menu-button").click();
  }
  await page.getByRole("link", { name: "My profile" }).click();
  await page.getByTestId("profile-name").waitFor();
  const body = await page.locator("main").innerText();
  check(`${label}: the profile shows the study details`, /Bachelor's degree/.test(body) && /KARE/.test(body) && /Computer Science/.test(body) && /2003-05-21/.test(body) && /2026/.test(body) && /8\.30 CGPA/.test(body), body.slice(0, 200));
  check(`${label}: the profile shows the name and email`, (await page.getByTestId("profile-name").innerText()) === "Grace Hopper" && (await page.getByTestId("profile-email").innerText()) === email);
  check(`${label}: the profile is 100% complete`, /100% complete/.test(await page.getByTestId("profile-complete").innerText()));
  check(`${label}: the terms are recorded`, /Terms accepted on/.test(await page.locator("main").innerText()));
  check(`${label}: the profile has no sideways scroll`, (await overflow()) <= 0, `${await overflow()}px`);
  await page.screenshot({ path: `${out}/${label}-profile.png`, fullPage: true });
  await axeCheck(page, `${label}: profile`);

  // ---- editing the profile updates the page and the header ----
  await page.getByTestId("profile-edit").click();
  await page.getByLabel("Name").fill("Grace B. Hopper");
  await page.getByLabel("College or school").fill("KARE University");
  await page.getByLabel("Kind of result").selectOption("PERCENTAGE");
  await page.getByLabel("Percentage", { exact: true }).fill("91.5");
  await page.screenshot({ path: `${out}/${label}-profile-edit.png`, fullPage: true });
  await axeCheck(page, `${label}: profile edit form`);
  await page.getByLabel("Percentage", { exact: true }).fill("101");
  await page.getByRole("button", { name: "Save profile" }).click();
  check(`${label}: an impossible percentage is rejected`, await page.getByText("Percentage must be between 0 and 100.").isVisible());
  await page.getByLabel("Percentage", { exact: true }).fill("91.5");
  await page.getByRole("button", { name: "Save profile" }).click();
  await page.getByText("Profile saved.").waitFor();
  check(`${label}: the saved changes show on the profile`, (await page.getByTestId("profile-name").innerText()) === "Grace B. Hopper" && /KARE University/.test(await page.locator("main").innerText()) && /91\.50%/.test(await page.locator("main").innerText()));
  await page.reload();
  await page.getByTestId("profile-name").waitFor();
  check(`${label}: the changes are still there after a reload`, (await page.getByTestId("profile-name").innerText()) === "Grace B. Hopper" && /91\.50%/.test(await page.locator("main").innerText()));
  if (label === "desktop") check(`${label}: the avatar menu follows the new name`, (await page.getByTestId("account-menu-button").getAttribute("aria-label")) === "Account menu for Grace B. Hopper");

  // ---- settings: theme, story view, language ----
  await page.goto(`${base}/settings`);
  await page.getByRole("heading", { name: "Settings" }).waitFor();
  await page.getByRole("radio", { name: /^Dark/ }).check();
  check(`${label}: choosing Dark sets the theme`, (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark");
  await page.screenshot({ path: `${out}/${label}-settings-dark.png`, fullPage: true });
  await page.reload();
  check(`${label}: the theme is remembered after a reload`, (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark");
  await page.getByRole("radio", { name: /^Classic/ }).check();
  await page.getByLabel("Language shown first").selectOption("python");
  check(`${label}: story view and language are saved on this device`, (await page.evaluate(() => [localStorage.getItem("av-story-view"), localStorage.getItem("av-language")].join())) === "classic,python");
  await page.getByRole("radio", { name: /Match my device/ }).check();
  check(`${label}: "Match my device" clears the saved theme`, (await page.evaluate(() => localStorage.getItem("av-theme"))) === null);
  check(`${label}: settings has no sideways scroll`, (await overflow()) <= 0, `${await overflow()}px`);
  await page.screenshot({ path: `${out}/${label}-settings-light.png`, fullPage: true });
  await axeCheck(page, `${label}: settings`);

  // ---- the nav bar ----
  await page.goto(`${base}/algorithms`);
  if (label === "desktop") {
    const nav = page.getByRole("navigation", { name: "Main", exact: true });
    check(`${label}: the nav marks the current page`, (await nav.getByRole("link", { name: "Algorithms" }).getAttribute("aria-current")) === "page");
    check(`${label}: the nav has a Settings link`, await page.getByRole("banner").getByRole("link", { name: "Settings" }).isVisible());
    check(`${label}: there is no theme button in the nav`, (await page.getByRole("banner").getByRole("button", { name: /theme/i }).count()) === 0);
    await nav.getByRole("button", { name: /More/ }).click();
    check(`${label}: More lists Review, Compare and Cheat sheet`, (await page.getByRole("banner").getByRole("link", { name: "Review" }).isVisible()) && (await page.getByRole("banner").getByRole("link", { name: "Compare" }).isVisible()) && (await page.getByRole("banner").getByRole("link", { name: "Cheat sheet" }).isVisible()));
    await page.screenshot({ path: `${out}/${label}-nav-more.png`, clip: { x: 0, y: 0, width: 1280, height: 320 } });
    await page.keyboard.press("Escape");
    const header = await page.getByRole("banner").boundingBox();
    check(`${label}: the header is one tidy row`, header.height < 90, `${header.height}px`);
  } else {
    await page.getByRole("button", { name: /Menu/ }).click();
    const panel = page.getByRole("navigation", { name: "Main menu" });
    check(`${label}: the menu lists Settings and My profile`, (await panel.getByRole("link", { name: "Settings" }).isVisible()) && (await panel.getByRole("link", { name: "My profile" }).isVisible()));
    await page.screenshot({ path: `${out}/${label}-nav-menu.png` });
  }
  await axeCheck(page, `${label}: header and nav`);

  // ---- terms page ----
  await page.goto(`${base}/terms`);
  await page.getByRole("heading", { name: "Terms and privacy" }).waitFor();
  check(`${label}: the terms page explains what other people can see`, /never shows your email, date of birth/.test(await page.locator("main").innerText()));
  await axeCheck(page, `${label}: terms`);

  // ---- sign out from the menu ----
  await page.goto(`${base}/dashboard`);
  await openAccount();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(`${base}/`);
  check(`${label}: signing out returns to the guest header`, (await page.getByRole("link", { name: "Sign in" }).count()) >= 1);
  await page.goto(`${base}/profile`);
  check(`${label}: a guest is asked to sign in for the profile`, await page.getByRole("heading", { name: /Sign in to see your profile/ }).waitFor({ timeout: 8000 }).then(() => true, () => false));

  // ---- delete my account ----
  await page.goto(`${base}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("tr1cky-Passphrase!");
  await page.locator("form").getByRole("button", { name: /^Sign in$/ }).click();
  await page.waitForURL("**/dashboard");
  await page.goto(`${base}/settings`);
  await page.getByRole("button", { name: /Delete my account/ }).click();
  await page.screenshot({ path: `${out}/${label}-delete-confirm.png`, fullPage: true });
  await axeCheck(page, `${label}: delete confirmation`);
  await page.getByLabel("Confirm with your password").fill("not-my-password");
  await page.getByRole("button", { name: "Delete my account for good" }).click();
  check(`${label}: a wrong password deletes nothing and keeps the session`, await page.getByText(/That password is not correct. Nothing was deleted./).waitFor({ timeout: 8000 }).then(() => true, () => false));
  await page.goto(`${base}/profile`);
  check(`${label}: the account still exists after a wrong password`, await page.getByTestId("profile-name").waitFor({ timeout: 8000 }).then(() => true, () => false));
  await page.goto(`${base}/settings`);
  await page.getByRole("button", { name: /Delete my account/ }).click();
  await page.getByLabel("Confirm with your password").fill("tr1cky-Passphrase!");
  await page.getByRole("button", { name: "Delete my account for good" }).click();
  await page.waitForURL("**/account-deleted", { timeout: 10000 });
  check(`${label}: after deleting, the confirmation page is shown`, await page.getByRole("heading", { name: "Your account has been deleted" }).isVisible());
  check(`${label}: after deleting, the header is the guest header`, (await page.getByRole("link", { name: "Sign in" }).count()) >= 1);
  await axeCheck(page, `${label}: account deleted page`);
  await page.goto(`${base}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("tr1cky-Passphrase!");
  await page.locator("form").getByRole("button", { name: /^Sign in$/ }).click();
  check(`${label}: the deleted account can no longer sign in`, await page.getByText(/email or password is not correct/i).waitFor({ timeout: 8000 }).then(() => true, () => false));
  check(`${label}: no page or console errors`, problems.length === 0, problems.join(" | "));
  await ctx.close();
}
await browser.close();
console.log(failed === 0 ? "all profile checks passed" : `${failed} profile check(s) FAILED`);
process.exit(failed === 0 ? 0 : 1);
