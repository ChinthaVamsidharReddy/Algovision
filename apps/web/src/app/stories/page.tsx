import type { Metadata } from "next";
import { StoriesBrowser } from "@/components/stories/stories-browser";
import { storyCards } from "@/lib/story-cards";

export const metadata: Metadata = {
  title: "Stories",
  description:
    "Every algorithm retold as an everyday 3D story: a queue at a ticket counter, a tortoise and a hare, a town of roads. Pick one and press play.",
};

export default function StoriesPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Stories</h1>
        <p className="max-w-3xl text-muted">
          Every algorithm is retold as an everyday story you can watch in 3D.
          Watch one to the end and it is ticked off here and counts towards your
          badges.
        </p>
      </div>
      <StoriesBrowser cards={storyCards()} />
    </div>
  );
}
