"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type ReactNode } from "react";
import { LANGUAGES } from "@algovision/algorithms";
import { ApiError } from "@/lib/api";
import { clearStoryProgress } from "@/lib/story-progress";
import {
  applyTheme, clearLearningData, readLanguage, readStoryView, readTheme, resetSettings, writeLanguage, writeStoryView,
  type StoryViewChoice, type ThemeChoice,
} from "@/lib/settings";
import { useAuth, useAuthClient } from "../auth/auth-provider";

const THEMES: ReadonlyArray<{ id: ThemeChoice; label: string; hint: string }> = [
  { id: "system", label: "Match my device", hint: "Follows your phone or computer" },
  { id: "light", label: "Light", hint: "Bright background" },
  { id: "dark", label: "Dark", hint: "Easier on the eyes at night" },
];

const VIEWS: ReadonlyArray<{ id: StoryViewChoice; label: string; hint: string }> = [
  { id: "auto", label: "Automatic", hint: "3D, or Classic on slow devices" },
  { id: "3d", label: "3D", hint: "Real-world scenes" },
  { id: "classic", label: "Classic", hint: "Light 2D pictures" },
];

export function SettingsPage() {
  const auth = useAuth();
  const [theme, setTheme] = useState<ThemeChoice>("system");
  const [view, setView] = useState<StoryViewChoice>("auto");
  const [language, setLanguage] = useState("");
  const [note, setNote] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const languageId = useId();

  useEffect(() => {
    setTheme(readTheme());
    setView(readStoryView());
    setLanguage(readLanguage(LANGUAGES.map((l) => l.id)));
  }, []);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted">These choices are saved on this device only.</p>
      </header>

      <Group title="Appearance" id="appearance">
        <Choice legend="Theme" name="theme" value={theme} options={THEMES} onChange={(v) => (setTheme(v), applyTheme(v), setNote("Theme updated."))} />
      </Group>

      <Group title="Stories" id="stories">
        <Choice legend="Story pictures" name="story-view" value={view} options={VIEWS} onChange={(v) => (setView(v), writeStoryView(v), setNote("Story view updated."))} />
      </Group>

      <Group title="Code" id="code">
        <div className="space-y-1">
          <label htmlFor={languageId} className="block text-sm font-semibold">
            Language shown first
          </label>
          <select
            id={languageId}
            value={language}
            onChange={(e) => (setLanguage(e.target.value), writeLanguage(e.target.value), setNote("Language updated."))}
            className="min-h-11 w-full rounded-lg border border-border bg-bg px-3 sm:w-64"
          >
            <option value="">Java (default)</option>
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted">Used when you open an algorithm without choosing a language.</p>
        </div>
      </Group>

      <Group title="Account" id="account">
        {auth.status === "authenticated" ? (
          <ul className="space-y-2">
            <li>
              <Link href="/profile" className="font-medium text-accent underline">
                My profile
              </Link>{" "}
              <span className="text-muted">— name, college, graduation year and more</span>
            </li>
            <li>
              <Link href="/stories/certificate" className="font-medium text-accent underline">
                Story journey certificate
              </Link>{" "}
              <span className="text-muted">— where you can create or stop a public link</span>
            </li>
          </ul>
        ) : (
          <p>
            <Link href="/login?next=/settings" className="font-medium text-accent underline">
              Sign in
            </Link>{" "}
            to keep your progress on every device and to edit a profile.
          </p>
        )}
        <p className="text-sm">
          <Link href="/terms" className="font-medium text-accent underline">
            Terms and privacy
          </Link>
        </p>
      </Group>

      <Group title="Data on this device" id="data">
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => (resetSettings(), setTheme("system"), setView("auto"), setLanguage(""), setNote("Settings reset to their defaults."))}
            className="min-h-11 rounded-lg border border-border px-5 font-semibold hover:bg-surface-2"
          >
            Reset settings
          </button>
          {confirmClear ? (
            <>
              <button
                type="button"
                onClick={() => (clearLearningData(), clearStoryProgress(), setConfirmClear(false), setNote("Story progress cleared on this device."))}
                className="min-h-11 rounded-lg border border-danger px-5 font-semibold text-danger hover:bg-surface-2"
              >
                Yes, clear it
              </button>
              <button type="button" onClick={() => setConfirmClear(false)} className="min-h-11 rounded-lg border border-border px-5 font-semibold hover:bg-surface-2">
                Keep it
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmClear(true)} className="min-h-11 rounded-lg border border-border px-5 font-semibold hover:bg-surface-2">
              Clear story progress here
            </button>
          )}
        </div>
        <p className="text-xs text-muted">
          Clearing removes stories watched, quizzes passed and the journey finish day from this browser.
          {auth.status === "authenticated" ? " Your account keeps its copy and it returns the next time you sign in." : " Without an account there is no other copy."}
        </p>
      </Group>

      {auth.status === "authenticated" ? <DeleteAccount /> : null}

      <p role="status" aria-live="polite" className="min-h-6 text-sm font-medium text-success" data-testid="settings-note">
        {note}
      </p>
    </div>
  );
}

function Group({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3 rounded-xl border border-border bg-surface p-5">
      <h2 id={id} className="text-lg font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Choice<T extends string>({
  legend, name, value, options, onChange,
}: {
  legend: string;
  name: string;
  value: T;
  options: ReadonlyArray<{ id: T; label: string; hint: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {options.map((o) => (
          <label key={o.id} className={`flex min-h-11 cursor-pointer flex-col rounded-lg border px-3 py-2 ${value === o.id ? "border-accent bg-surface-2" : "border-border"}`}>
            <span className="flex items-center gap-2 font-medium">
              <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} className="size-4" />
              {o.label}
            </span>
            <span className="pl-6 text-xs text-muted">{o.hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function DeleteAccount() {
  const client = useAuthClient();
  const router = useRouter();
  const passwordId = useId();
  const errorId = useId();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!password) {
      setError("Enter your password to confirm.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await client.deleteAccount(password);
      router.replace("/account-deleted");
    } catch (e) {
      setBusy(false);
      if (e instanceof ApiError && e.status === 403) setError("That password is not correct. Nothing was deleted.");
      else if (e instanceof ApiError && e.status === 429) setError("Too many attempts. Wait a few minutes and try again. Nothing was deleted.");
      else if (e instanceof ApiError && e.transient) setError("Could not reach the server. Check your connection and try again. If your account is already gone, you will be signed out when you reload.");
      else if (e instanceof ApiError && e.status === 401) setError("Your session ended. Sign in again, then try again.");
      else setError("Something went wrong and nothing was deleted. Please try again.");
    }
  }

  return (
    <Group title="Delete my account" id="delete-account">
      <p className="text-sm text-muted">
        This permanently removes your account, profile, saved progress, bookmarks and certificate links, and signs you out everywhere. It cannot be undone.
        Anything saved only on this device stays in this browser until you clear it.
      </p>
      {open ? (
        <form onSubmit={submit} noValidate className="space-y-3">
          <div className="space-y-1">
            <label htmlFor={passwordId} className="block text-sm font-semibold">
              Confirm with your password
            </label>
            <input
              id={passwordId}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => (setPassword(e.target.value), setError(""))}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              className="min-h-11 w-full max-w-sm rounded-lg border border-border bg-background px-3"
            />
          </div>
          {error ? (
            <p id={errorId} role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className="min-h-11 rounded-lg border border-danger px-5 font-semibold text-danger hover:bg-surface-2 disabled:opacity-60">
              {busy ? "Deleting…" : "Delete my account for good"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => (setOpen(false), setPassword(""), setError(""))}
              className="min-h-11 rounded-lg border border-border px-5 font-semibold hover:bg-surface-2 disabled:opacity-60"
            >
              Keep my account
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-lg border border-danger px-5 font-semibold text-danger hover:bg-surface-2">
          Delete my account…
        </button>
      )}
    </Group>
  );
}
