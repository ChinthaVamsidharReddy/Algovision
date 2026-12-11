import { render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ContinueCard } from "@/components/home/continue-card";
import { LastVisitRecorder } from "@/components/learning/last-visit-recorder";
import { ago, LAST_VISIT_KEY, readLastVisit, rememberVisit } from "@/lib/last-visit";
import { markWatched } from "@/lib/story-progress";

const algorithms = [
  { id: "linear-search", title: "Linear Search", category: "Searching" },
  { id: "bubble-sort", title: "Bubble Sort", category: "Sorting" },
];
const stories = [
  { id: "linear-search", title: "Find the key", emoji: "🔑", hook: "h", algorithm: "Linear Search", topic: "Searching Basics", level: "beginner" },
  { id: "bubble-sort", title: "Bubbles", emoji: "🫧", hook: "h", algorithm: "Bubble Sort", topic: "Array Basics", level: "beginner" },
];

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

describe("last visit", () => {
  it("remembers the last algorithm and ignores damaged data", () => {
    expect(readLastVisit()).toBeNull();
    rememberVisit("bubble-sort", new Date("2026-12-09T10:00:00Z"));
    expect(readLastVisit()).toEqual({ id: "bubble-sort", at: "2026-12-09T10:00:00.000Z" });
    localStorage.setItem(LAST_VISIT_KEY, "{oops");
    expect(readLastVisit()).toBeNull();
    localStorage.setItem(LAST_VISIT_KEY, JSON.stringify({ id: 5, at: "x" }));
    expect(readLastVisit()).toBeNull();
  });

  it("says how long ago in whole local days", () => {
    const now = new Date(2026, 11, 9, 18, 0);
    expect(ago(new Date(2026, 11, 9, 1, 0).toISOString(), now)).toBe("today");
    expect(ago(new Date(2026, 11, 8, 23, 0).toISOString(), now)).toBe("yesterday");
    expect(ago(new Date(2026, 11, 6, 9, 0).toISOString(), now)).toBe("3 days ago");
    expect(ago("not a date", now)).toBe("");
  });

  it("is recorded by the recorder component", () => {
    render(<LastVisitRecorder id="linear-search" />);
    expect(readLastVisit()?.id).toBe("linear-search");
  });
});

describe("ContinueCard", () => {
  it("shows nothing to a brand-new learner", async () => {
    const { container } = render(<ContinueCard algorithms={algorithms} stories={stories} />);
    await waitFor(() => expect(container.querySelector("[data-testid=continue-card]")).toBeNull());
  });

  it("offers the last algorithm and the next journey story", async () => {
    rememberVisit("bubble-sort");
    const { container } = render(<ContinueCard algorithms={algorithms} stories={stories} />);
    expect(await screen.findByTestId("continue-last")).toHaveAttribute("href", "/algorithms/bubble-sort");
    expect(screen.getByText(/opened today/)).toBeInTheDocument();
    // Array Basics comes first in the journey, so the unwatched story that is not the last one opened is the search story
    markWatched("bubble-sort");
    window.dispatchEvent(new Event("av-last-visit-changed"));
    expect(await screen.findByTestId("continue-next-story")).toHaveAttribute("href", "/algorithms/linear-search");
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it("does not repeat the same algorithm twice and ignores an unknown id", async () => {
    rememberVisit("linear-search");
    const { rerender } = render(<ContinueCard algorithms={algorithms} stories={stories} />);
    await screen.findByTestId("continue-last");
    markWatched("bubble-sort");
    window.dispatchEvent(new Event("av-last-visit-changed"));
    await waitFor(() => expect(screen.queryByTestId("continue-next-story")).toBeNull());
    rememberVisit("gone-away");
    rerender(<ContinueCard algorithms={algorithms} stories={stories} />);
    await waitFor(() => expect(screen.queryByTestId("continue-last")).toBeNull());
  });
});
