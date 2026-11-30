import type { Metadata } from "next";
import { StoriesBrowser, type StoryCard } from "@/components/stories/stories-browser";
import { catalogCards } from "@/lib/catalog-cards";
import { CHAIN_STORIES, GRAPH_STORIES, GRID_STORIES, PILE_STORIES, STORIES, TREE_STORIES, TRIE_STORIES } from "@/lib/stories";

export const metadata: Metadata = {
  title: "Stories",
  description: "Every algorithm retold as an everyday 3D story: a queue at a ticket counter, a tortoise and a hare, a town of roads. Pick one and press play.",
};

export default function StoriesPage() {
  const byId = new Map(catalogCards().map((c) => [c.id, c]));
  const cards: StoryCard[] = [...STORIES, ...CHAIN_STORIES, ...TREE_STORIES, ...GRAPH_STORIES, ...GRID_STORIES, ...PILE_STORIES, ...TRIE_STORIES]
    .map((s): StoryCard | null => {
      const c = byId.get(s.id);
      return c ? { id: s.id, title: s.title, emoji: s.emoji, hook: s.hook, algorithm: c.title, topic: c.topicName, level: c.difficulty } : null;
    })
    .filter((c): c is StoryCard => c !== null)
    .sort((a, b) => a.topic.localeCompare(b.topic) || a.algorithm.localeCompare(b.algorithm));
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Stories</h1>
        <p className="max-w-3xl text-muted">Every algorithm is retold as an everyday story you can watch in 3D. Watch one to the end and it is ticked off here and counts towards your badges.</p>
      </div>
      <StoriesBrowser cards={cards} />
    </div>
  );
}
