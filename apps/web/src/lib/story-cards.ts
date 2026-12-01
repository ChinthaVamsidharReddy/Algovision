import { catalogCards } from "@/lib/catalog-cards";
import {
  CHAIN_STORIES,
  GRAPH_STORIES,
  GRID_STORIES,
  PILE_STORIES,
  STORIES,
  TREE_STORIES,
  TRIE_STORIES,
} from "@/lib/stories";
import type { StoryCard } from "@/components/stories/stories-browser";

/** Every story with its algorithm, topic and level, in a stable order. Used by the Stories page and the journey certificate. */
export function storyCards(): StoryCard[] {
  const byId = new Map(catalogCards().map((c) => [c.id, c]));
  return [
    ...STORIES,
    ...CHAIN_STORIES,
    ...TREE_STORIES,
    ...GRAPH_STORIES,
    ...GRID_STORIES,
    ...PILE_STORIES,
    ...TRIE_STORIES,
  ]
    .map((s): StoryCard | null => {
      const c = byId.get(s.id);
      return c
        ? {
            id: s.id,
            title: s.title,
            emoji: s.emoji,
            hook: s.hook,
            algorithm: c.title,
            topic: c.topicName,
            level: c.difficulty,
          }
        : null;
    })
    .filter((c): c is StoryCard => c !== null)
    .sort(
      (a, b) =>
        a.topic.localeCompare(b.topic) ||
        a.algorithm.localeCompare(b.algorithm),
    );
}
