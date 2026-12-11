import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthClient } from "../src/lib/auth-client";
import {
  EMPTY_DRAFT, completeness, educationLabel, initials, isToken, latestBirthDate, scoreLabel, shareUrl, toBody, toDraft, validateDraft,
} from "../src/lib/profile";
import { applyTheme, clearLearningData, readLanguage, readStoryView, readTheme, resetSettings, writeLanguage, writeStoryView } from "../src/lib/settings";

let pathname = "/algorithms/bubble-sort";
let search = "";
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { AuthProvider } from "../src/components/auth/auth-provider";
import { NavLinks } from "../src/components/nav-links";
import { ProfilePage } from "../src/components/profile/profile-page";
import { SettingsPage } from "../src/components/settings/settings-page";
import { ShareLink } from "../src/components/share-link";
import { SharedCertificate } from "../src/components/shared-certificate";

const NOW = new Date("2026-12-02T12:00:00");
const USER = { id: "u1", email: "ada@example.com", fullName: "Ada Lovelace", roles: ["ROLE_STUDENT"] };
const json = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status });
const session = () => json(200, { user: USER, accessToken: "t", accessTokenExpiresAt: new Date(Date.now() + 900_000).toISOString() });
const TOKEN = "AbCdEfGhIjKlMnOpQrStUv";

/** A client that is signed in; every other call goes to `handler(path, init)`. */
function signedIn(handler: (path: string, init: RequestInit) => Response | Promise<Response>) {
  const f = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const path = String(input).replace(/^https?:\/\/[^/]+/, "");
    if (path === "/api/v1/auth/refresh") return session();
    return handler(path, init);
  });
  const store = { getItem: () => "1", setItem: () => {}, removeItem: () => {} };
  return { f, client: new AuthClient({ fetchImpl: f as never, storage: store, locks: null, wake: null as never }) };
}
const mount = (client: AuthClient, ui: React.ReactNode) => render(<AuthProvider client={client}>{ui}</AuthProvider>);

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  replace.mockClear();
  pathname = "/algorithms/bubble-sort";
  search = "";
});
afterEach(() => vi.restoreAllMocks());

describe("profile helpers", () => {
  it("accepts an empty profile and checks each rule like the server does", () => {
    expect(validateDraft(EMPTY_DRAFT, NOW)).toEqual({});
    expect(validateDraft({ ...EMPTY_DRAFT, dateOfBirth: "2013-12-02" }, NOW)).toEqual({});
    expect(validateDraft({ ...EMPTY_DRAFT, dateOfBirth: "2013-12-03" }, NOW).dateOfBirth).toMatch(/at least 13/);
    expect(validateDraft({ ...EMPTY_DRAFT, dateOfBirth: "1939-12-31" }, NOW).dateOfBirth).toMatch(/at least 13/);
    expect(validateDraft({ ...EMPTY_DRAFT, dateOfBirth: "yesterday" }, NOW).dateOfBirth).toMatch(/date like/);
    expect(validateDraft({ ...EMPTY_DRAFT, graduationYear: "2034" }, NOW)).toEqual({});
    expect(validateDraft({ ...EMPTY_DRAFT, graduationYear: "2035" }, NOW).graduationYear).toBeDefined();
    expect(validateDraft({ ...EMPTY_DRAFT, graduationYear: "1979" }, NOW).graduationYear).toBeDefined();
    expect(validateDraft({ ...EMPTY_DRAFT, scoreKind: "CGPA" }, NOW).score).toMatch(/both/);
    expect(validateDraft({ ...EMPTY_DRAFT, score: "8" }, NOW).score).toMatch(/both/);
    expect(validateDraft({ ...EMPTY_DRAFT, scoreKind: "CGPA", score: "10" }, NOW)).toEqual({});
    expect(validateDraft({ ...EMPTY_DRAFT, scoreKind: "CGPA", score: "10.5" }, NOW).score).toMatch(/0 and 10/);
    expect(validateDraft({ ...EMPTY_DRAFT, scoreKind: "PERCENTAGE", score: "100" }, NOW)).toEqual({});
    expect(validateDraft({ ...EMPTY_DRAFT, scoreKind: "PERCENTAGE", score: "-1" }, NOW).score).toMatch(/0 and 100/);
    expect(validateDraft({ ...EMPTY_DRAFT, college: "x".repeat(121) }, NOW).college).toBeDefined();
    expect(latestBirthDate(NOW)).toBe("2013-12-02");
  });

  it("builds the request body with blanks left out and numbers as numbers", () => {
    const body = toBody({ ...EMPTY_DRAFT, fullName: " Ada ", college: "KARE", graduationYear: "2026", scoreKind: "CGPA", score: "8.3" }, true);
    expect(body).toEqual({ fullName: "Ada", college: "KARE", graduationYear: 2026, scoreKind: "CGPA", score: 8.3, acceptedTerms: true });
    expect(JSON.parse(JSON.stringify(toBody(EMPTY_DRAFT)))).toEqual({});
  });

  it("turns the API view into a draft and describes it", () => {
    const view = { email: "a@b.co", fullName: "Ada", educationLevel: "BACHELORS", college: "KARE", graduationYear: 2026, scoreKind: "CGPA" as const, score: 8.3 };
    expect(toDraft(view)).toMatchObject({ educationLevel: "BACHELORS", graduationYear: "2026", score: "8.3", branch: "" });
    expect(educationLabel("BACHELORS")).toBe("Bachelor's degree");
    expect(educationLabel(undefined)).toBe("");
    expect(scoreLabel(view)).toBe("8.30 CGPA");
    expect(scoreLabel({ scoreKind: "PERCENTAGE", score: 91.5 })).toBe("91.50%");
    expect(scoreLabel({})).toBe("");
    expect(completeness(view)).toBe(67);
    expect(completeness({ email: "a", fullName: "b" })).toBe(0);
  });

  it("makes avatar initials, share links and token checks", () => {
    expect(initials("Grace Brewster Hopper")).toBe("GH");
    expect(initials("  ada ")).toBe("A");
    expect(initials("")).toBe("?");
    expect(shareUrl("https://x.test", TOKEN)).toBe(`https://x.test/shared-certificate?c=${TOKEN}`);
    expect(isToken(TOKEN)).toBe(true);
    for (const bad of [null, "", "short", `${TOKEN}x`, "has space has space aa", "../../etc/passwd-aaaaaa"]) expect(isToken(bad)).toBe(false);
  });
});

describe("device settings", () => {
  it("stores the theme, story view and language, and 'system' means no saved choice", () => {
    expect(readTheme()).toBe("system");
    applyTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("av-theme")).toBe("dark");
    expect(readTheme()).toBe("dark");
    applyTheme("system");
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(localStorage.getItem("av-theme")).toBeNull();
    writeStoryView("classic");
    expect(readStoryView()).toBe("classic");
    writeStoryView("auto");
    expect(localStorage.getItem("av-story-view")).toBeNull();
    writeLanguage("python");
    expect(readLanguage(["java", "python"])).toBe("python");
    expect(readLanguage(["java"])).toBe("");
  });

  it("resets settings and clears only learning data", () => {
    applyTheme("light");
    writeStoryView("3d");
    writeLanguage("c");
    localStorage.setItem("av-stories-watched", '["a"]');
    localStorage.setItem("av-session", "1");
    clearLearningData();
    expect(localStorage.getItem("av-stories-watched")).toBeNull();
    expect(localStorage.getItem("av-session")).toBe("1");
    expect(localStorage.getItem("av-theme")).toBe("light");
    resetSettings();
    expect(localStorage.getItem("av-theme")).toBeNull();
    expect(localStorage.getItem("av-story-view")).toBeNull();
    expect(localStorage.getItem("av-language")).toBeNull();
    expect(localStorage.getItem("av-session")).toBe("1");
  });
});

describe("NavLinks", () => {
  it("marks the current page and keeps the less used links under More", async () => {
    pathname = "/algorithms/bubble-sort";
    render(<NavLinks />);
    expect(screen.getByRole("link", { name: "Algorithms" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Stories" })).not.toHaveAttribute("aria-current");
    expect(screen.queryByRole("link", { name: "Compare" })).toBeNull();
    const more = screen.getByRole("button", { name: /More/ });
    expect(more).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(more);
    expect(screen.getByRole("link", { name: "Compare" })).toHaveAttribute("href", "/compare");
    expect(screen.getByRole("link", { name: "Cheat sheet" })).toHaveAttribute("href", "/cheatsheet");
    await userEvent.keyboard("{Escape}");
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(more).toHaveFocus();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<NavLinks />);
    expect((await axe.run(container, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });
});

describe("SettingsPage", () => {
  it("changes the theme and remembers it, then resets", async () => {
    const { client } = signedIn(() => json(404));
    mount(client, <SettingsPage />);
    expect(screen.getByRole("radio", { name: /Match my device/ })).toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: /^Dark/ }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("av-theme")).toBe("dark");
    expect(screen.getByTestId("settings-note")).toHaveTextContent("Theme updated.");
    await userEvent.click(screen.getByRole("radio", { name: /^Classic/ }));
    expect(localStorage.getItem("av-story-view")).toBe("classic");
    await userEvent.selectOptions(screen.getByLabelText("Language shown first"), "python");
    expect(localStorage.getItem("av-language")).toBe("python");
    await userEvent.click(screen.getByRole("button", { name: "Reset settings" }));
    expect(localStorage.getItem("av-theme")).toBeNull();
    expect(screen.getByRole("radio", { name: /Match my device/ })).toBeChecked();
  });

  it("asks before clearing story progress", async () => {
    localStorage.setItem("av-stories-watched", '["a"]');
    const { client } = signedIn(() => json(404));
    mount(client, <SettingsPage />);
    await userEvent.click(screen.getByRole("button", { name: "Clear story progress here" }));
    expect(localStorage.getItem("av-stories-watched")).toBe('["a"]');
    await userEvent.click(screen.getByRole("button", { name: "Keep it" }));
    expect(localStorage.getItem("av-stories-watched")).toBe('["a"]');
    await userEvent.click(screen.getByRole("button", { name: "Clear story progress here" }));
    await userEvent.click(screen.getByRole("button", { name: "Yes, clear it" }));
    expect(localStorage.getItem("av-stories-watched")).toBeNull();
  });

  it("hides account deletion from guests", () => {
    const f = vi.fn(async () => json(401));
    const client = new AuthClient({ fetchImpl: f as never, storage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, locks: null, wake: null as never });
    mount(client, <SettingsPage />);
    expect(screen.queryByRole("button", { name: /Delete my account/ })).toBeNull();
  });

  it("deletes the account only after the password is confirmed, then signs out and leaves", async () => {
    let attempts = 0;
    const { client, f } = signedIn((path, init) => {
      if (path === "/api/v1/auth/delete-account") {
        attempts += 1;
        return JSON.parse(String(init.body)).password === "right-password-1" ? json(204) : json(403, { status: 403, code: "WRONG_PASSWORD", detail: "no" });
      }
      return json(404);
    });
    mount(client, <SettingsPage />);
    await screen.findByRole("button", { name: /Delete my account/ });
    await userEvent.click(screen.getByRole("button", { name: /Delete my account/ }));
    await userEvent.click(screen.getByRole("button", { name: "Delete my account for good" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter your password");
    expect(attempts).toBe(0);
    await userEvent.type(screen.getByLabelText("Confirm with your password"), "wrong-password-1");
    await userEvent.click(screen.getByRole("button", { name: "Delete my account for good" }));
    expect(await screen.findByText(/That password is not correct. Nothing was deleted./)).toBeInTheDocument();
    expect(client.getState().status).toBe("authenticated");
    expect(replace).not.toHaveBeenCalled();
    const input = screen.getByLabelText("Confirm with your password");
    await userEvent.clear(input);
    await userEvent.type(input, "right-password-1");
    await userEvent.click(screen.getByRole("button", { name: "Delete my account for good" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/account-deleted"));
    expect(client.getState().status).toBe("anonymous");
    expect(attempts).toBe(2); // one wrong, one right: never retried on its own
    expect(f.mock.calls.filter(([u]) => String(u).includes("delete-account"))).toHaveLength(2);
  });

  it("can be cancelled and says so when the server cannot be reached", async () => {
    const { client } = signedIn((path) => (path === "/api/v1/auth/delete-account" ? json(503, { status: 503, code: "DOWN", detail: "down" }) : json(404)));
    mount(client, <SettingsPage />);
    await userEvent.click(await screen.findByRole("button", { name: /Delete my account/ }));
    await userEvent.click(screen.getByRole("button", { name: "Keep my account" }));
    expect(screen.queryByLabelText("Confirm with your password")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Delete my account/ }));
    await userEvent.type(screen.getByLabelText("Confirm with your password"), "right-password-1");
    await userEvent.click(screen.getByRole("button", { name: "Delete my account for good" }));
    expect(await screen.findByText(/Could not reach the server/)).toBeInTheDocument();
    expect(client.getState().status).toBe("authenticated");
    expect(replace).not.toHaveBeenCalled();
  });

  it("has no accessibility violations", async () => {
    const { client } = signedIn(() => json(404));
    const { container } = mount(client, <SettingsPage />);
    expect((await axe.run(container, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });
});

describe("ProfilePage", () => {
  const profile = { email: "ada@example.com", fullName: "Ada Lovelace", educationLevel: "BACHELORS", college: "KARE", graduationYear: 2026, scoreKind: "CGPA", score: 8.3, termsAcceptedAt: "2026-12-01T10:00:00Z" };

  it("shows the details, saves an edit and updates the signed-in name", async () => {
    let saved: Record<string, unknown> | null = null;
    const { client, f } = signedIn((path, init) => {
      if (path === "/api/v1/me/profile" && init.method === "PUT") {
        saved = JSON.parse(String(init.body));
        return json(200, { ...profile, fullName: saved!.fullName, college: saved!.college });
      }
      return json(200, profile);
    });
    mount(client, <ProfilePage />);
    expect(await screen.findByTestId("profile-name")).toHaveTextContent("Ada Lovelace");
    expect(screen.getByText("KARE")).toBeInTheDocument();
    expect(screen.getByText("8.30 CGPA")).toBeInTheDocument();
    expect(screen.getAllByText("Not added")).toHaveLength(2);
    await userEvent.click(screen.getByTestId("profile-edit"));
    const name = screen.getByLabelText("Name");
    await userEvent.clear(name);
    await userEvent.type(name, "Ada King");
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText("Profile saved.")).toBeInTheDocument();
    expect(saved).toMatchObject({ fullName: "Ada King", college: "KARE", graduationYear: 2026, scoreKind: "CGPA", score: 8.3 });
    expect(saved).not.toHaveProperty("acceptedTerms");
    expect(client.getState()).toMatchObject({ status: "authenticated", user: { fullName: "Ada King" } });
    expect(f).toHaveBeenCalled();
  });

  it("asks for the terms when they were never accepted, and shows server errors on the field", async () => {
    const { client } = signedIn((_path, init) => {
      if (init.method === "PUT") return json(400, { code: "INVALID_INPUT", detail: "Please fix the highlighted fields.", errors: [{ field: "college", message: "College name can be up to 120 characters." }] });
      return json(200, { ...profile, termsAcceptedAt: undefined });
    });
    mount(client, <ProfilePage />);
    await userEvent.click(await screen.findByTestId("profile-edit"));
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(screen.getByText("Please accept the terms to continue.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: /accept the terms/ }));
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText("College name can be up to 120 characters.")).toBeInTheDocument();
  });

  it("offers a retry when the profile cannot be loaded", async () => {
    let ok = false;
    const { client } = signedIn(() => (ok ? json(200, profile) : json(403, { code: "FORBIDDEN", detail: "Not allowed right now." })));
    mount(client, <ProfilePage />);
    const retry = await screen.findByRole("button", { name: "Try again" });
    ok = true;
    await userEvent.click(retry);
    expect(await screen.findByTestId("profile-email")).toHaveTextContent("ada@example.com");
  });

  it("opens straight in edit mode after sign-up", async () => {
    search = "finish=1&next=%2Falgorithms";
    const { client } = signedIn(() => json(200, profile));
    mount(client, <ProfilePage />);
    expect(await screen.findByRole("form", { name: "Edit profile" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/algorithms"));
  });
});

describe("ShareLink", () => {
  const subject = { kind: "JOURNEY" as const, ref: "story-journey", title: "I finished", details: ["135 stories"], completedOn: "2026-12-01" };

  it("creates a link, shows it, updates the name choice and stops sharing", async () => {
    let share: Record<string, unknown> | null = null;
    const bodies: Array<Record<string, unknown>> = [];
    const { client } = signedIn((path, init) => {
      if (path === "/api/v1/me/certificates" && init.method === "PUT") {
        const b = JSON.parse(String(init.body));
        bodies.push(b);
        share = { token: TOKEN, ...b };
        return json(200, share);
      }
      if (path === `/api/v1/me/certificates/${TOKEN}` && init.method === "DELETE") {
        share = null;
        return json(204);
      }
      return json(200, { shares: share ? [share] : [] });
    });
    const prepare = vi.fn().mockResolvedValue(true);
    mount(client, <ShareLink subject={subject} prepare={prepare} />);
    await userEvent.click(await screen.findByTestId("share-link-create"));
    const url = (await screen.findByTestId("share-link-url")) as HTMLInputElement;
    expect(url.value).toBe(`${window.location.origin}/shared-certificate?c=${TOKEN}`);
    expect(prepare).toHaveBeenCalledOnce();
    expect(bodies[0]).toMatchObject({ kind: "JOURNEY", showName: false });
    expect(screen.queryByTestId("share-link-create")).toBeNull();
    await userEvent.click(screen.getByTestId("share-link-name"));
    await userEvent.click(screen.getByTestId("share-link-create"));
    await waitFor(() => expect(bodies[1]).toMatchObject({ showName: true }));
    expect(await screen.findByText("Link updated.")).toBeInTheDocument();
    await userEvent.click(screen.getByTestId("share-link-stop"));
    expect(await screen.findByText(/The old link no longer works/)).toBeInTheDocument();
    expect(screen.queryByTestId("share-link-url")).toBeNull();
  });

  it("explains when the certificate is not earned on the account yet", async () => {
    const { client } = signedIn((_path, init) =>
      init.method === "PUT" ? json(422, { code: "NOT_EARNED", detail: "This certificate has not been earned on your account yet." }) : json(200, { shares: [] }),
    );
    mount(client, <ShareLink subject={subject} />);
    await userEvent.click(await screen.findByTestId("share-link-create"));
    expect(await screen.findByRole("alert")).toHaveTextContent(/does not show this certificate as earned/);
  });

  it("copies the link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const { client } = signedIn(() => json(200, { shares: [{ token: TOKEN, ...subject, showName: false }] }));
    mount(client, <ShareLink subject={subject} />);
    await userEvent.click(await screen.findByTestId("share-link-copy"));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/shared-certificate?c=${TOKEN}`);
  });

  it("has no accessibility violations", async () => {
    const { client } = signedIn(() => json(200, { shares: [] }));
    const { container } = mount(client, <ShareLink subject={subject} />);
    await screen.findByTestId("share-link-create");
    expect((await axe.run(container, { rules: { "color-contrast": { enabled: false } } })).violations).toEqual([]);
  });
});

describe("SharedCertificate", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows only what was published, with the name only when given", async () => {
    search = `c=${TOKEN}`;
    vi.stubGlobal("fetch", vi.fn(async () => json(200, { kind: "JOURNEY", title: "I finished the Story Journey", details: ["135 stories"], completedOn: "2026-12-01", name: "Grace Hopper" })));
    const { unmount } = render(<SharedCertificate />);
    expect(await screen.findByTestId("shared-title")).toHaveTextContent("I finished the Story Journey");
    expect(screen.getByTestId("shared-name")).toHaveTextContent("Grace Hopper");
    expect(screen.getByText(/not an official qualification/)).toBeInTheDocument();
    unmount();
    vi.stubGlobal("fetch", vi.fn(async () => json(200, { kind: "PATH", title: "Arrays path", details: [], completedOn: "2026-12-01" })));
    render(<SharedCertificate />);
    expect(await screen.findByTestId("shared-name")).toHaveTextContent("An AlgoMigo learner");
  });

  it("says the link is unavailable for a missing, removed or malformed link without calling the server for the last", async () => {
    const f = vi.fn(async () => json(404, { code: "NOT_FOUND", detail: "That certificate link does not exist." }));
    vi.stubGlobal("fetch", f);
    search = `c=${TOKEN}`;
    const { unmount } = render(<SharedCertificate />);
    expect(await screen.findByRole("heading", { name: "This link is not available" })).toBeInTheDocument();
    unmount();
    f.mockClear();
    search = "c=nope";
    render(<SharedCertificate />);
    expect(await screen.findByRole("heading", { name: "This link is not available" })).toBeInTheDocument();
    expect(f).not.toHaveBeenCalled();
  });

  it("offers a retry when the server cannot be reached", async () => {
    search = `c=${TOKEN}`;
    let up = false;
    vi.stubGlobal("fetch", vi.fn(async () => (up ? json(200, { kind: "PATH", title: "T", details: [], completedOn: "2026-12-01" }) : json(503, { code: "UNAVAILABLE", detail: "Down." }))));
    render(<SharedCertificate />);
    const retry = await screen.findByRole("button", { name: "Try again" }, { timeout: 15000 });
    up = true;
    await act(async () => retry.click());
    expect(await screen.findByTestId("shared-title")).toBeInTheDocument();
  }, 20000);
});
