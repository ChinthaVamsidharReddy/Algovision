import type { Metadata } from "next";
import { JourneyCertificate } from "@/components/stories/journey-certificate";
import { storyCards } from "@/lib/story-cards";

export const metadata: Metadata = { title: "Story journey certificate", robots: { index: false } };

export default function JourneyCertificatePage() {
  const cards = storyCards();
  return <JourneyCertificate storyIds={cards.map((c) => c.id)} topics={[...new Set(cards.map((c) => c.topic))]} />;
}
