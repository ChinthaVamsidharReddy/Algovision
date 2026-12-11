/** Device settings. They live in this browser only (localStorage), so they work without an account. */
export type ThemeChoice = "system" | "light" | "dark";
export type StoryViewChoice = "auto" | "3d" | "classic";

export const THEME_KEY = "av-theme";
export const STORY_VIEW_KEY = "av-story-view";
export const LANGUAGE_KEY = "av-language";

/** Keys that hold learning data on this device (not settings, not the sign-in hint). */
export const LEARNING_KEYS = ["av-stories-watched", "av-chapters-passed", "av-journey-finished", "av-story", "av-last-visit"] as const;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage blocked: the choice lasts for this page view only */
  }
}

export function readTheme(): ThemeChoice {
  const t = read(THEME_KEY);
  return t === "light" || t === "dark" ? t : "system";
}

/** "system" removes the saved choice and the page follows the device's own light or dark setting. */
export function applyTheme(choice: ThemeChoice): void {
  if (choice === "system") {
    delete document.documentElement.dataset.theme;
    write(THEME_KEY, null);
  } else {
    document.documentElement.dataset.theme = choice;
    write(THEME_KEY, choice);
  }
}

export function readStoryView(): StoryViewChoice {
  const v = read(STORY_VIEW_KEY);
  return v === "3d" || v === "classic" ? v : "auto";
}

export function writeStoryView(choice: StoryViewChoice): void {
  write(STORY_VIEW_KEY, choice === "auto" ? null : choice);
}

export function readLanguage(valid: readonly string[]): string {
  const l = read(LANGUAGE_KEY);
  return l !== null && valid.includes(l) ? l : "";
}

export function writeLanguage(id: string): void {
  write(LANGUAGE_KEY, id === "" ? null : id);
}

/** Puts every device setting back to its default. */
export function resetSettings(): void {
  applyTheme("system");
  writeStoryView("auto");
  writeLanguage("");
}

/** Removes story progress kept on this device. The account's copy (if signed in) is untouched and comes back on the next sync. */
export function clearLearningData(): void {
  for (const k of LEARNING_KEYS) write(k, null);
}
